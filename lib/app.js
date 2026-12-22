import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { db, User, Transaction, Wallet, Goal, Subscription } from './db.js';
import { forecast, stats } from './finance.js';
import { sample } from './sample.js';
const models = { transactions: Transaction, wallets: Wallet, goals: Goal, subscriptions: Subscription };
const allowed = { transactions: 'walletId amount category note date clientId', wallets: 'name type opening', goals: 'name target monthly', subscriptions: 'name amount cycle nextDue lastUsed' };
const hits = new Map();
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const pick = (body, keys) => Object.fromEntries(keys.split(' ').filter(k => body[k] !== undefined).map(k => {
  if (!['string', 'number'].includes(typeof body[k])) fail(400, `Invalid ${k}`);
  return [k, body[k]];
}));
const cookie = (res, token, age) => res.setHeader('Set-Cookie', `pv=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}${process.env.VERCEL_ENV === 'development' ? '' : '; Secure'}`);
function login(res, user) {
  cookie(res, jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET, { expiresIn: '7d' }), 604800);
  return { id: user._id, email: user.email };
}
function limit(req, res, key, max) {
  const now = Date.now(); const k = `${key}:${req.headers['x-forwarded-for']}`;
  let h = hits.get(k);
  if (!h || h.reset < now) hits.set(k, h = { n: 0, reset: now + 60000 });
  res.setHeader('X-RateLimit-Limit', max);
  res.setHeader('X-RateLimit-Remaining', Math.max(0, max - ++h.n));
  if (h.n > max) { res.setHeader('Retry-After', 60); fail(429, 'Too many requests. Try again in a minute.'); }
}
const load = async userId => {
  const [wallets, txs, goals, subs] = await Promise.all([Wallet, Transaction, Goal, Subscription].map(M => M.find({ userId }).lean()));
  return { wallets, txs, goals, subs };
};
const today = v => /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) ? v : new Date().toISOString().slice(0, 10);

const BN_CATEGORIES = { Groceries: 'বাজার', Dining: 'খাওয়া', Transport: 'যাতায়াত', Bills: 'বিল', Shopping: 'কেনাকাটা', Health: 'স্বাস্থ্য', Education: 'শিক্ষা', Family: 'পরিবার', Other: 'অন্যান্য' };
function answerInBangla(f, q) {
  const $ = n => (n / 100).toLocaleString('bn-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const name = c => BN_CATEGORIES[c] || c;
  const cat = Object.keys(f.byCategory).find(c => q.includes(c.toLowerCase()) || q.includes(name(c)));
  const top = Object.entries(f.byCategory).sort((a, b) => b[1] - a[1])[0];
  if (cat) return `এই মাসে ${name(cat)} খাতে খরচ ${$(f.byCategory[cat])}।`;
  if (/নিরাপদ|আজ|safe|today/.test(q)) return `আগামী ${f.daysLeft.toLocaleString('bn-BD')} দিন প্রতিদিন ${$(f.safeToSpend)} নিরাপদে খরচ করতে পারেন। বিলের ${$(f.bills)} ও সঞ্চয়ের ${$(f.committed)} আলাদা রাখা হয়েছে।`;
  if (/বেশি|সবচেয়ে|most|top/.test(q) && top) return `এই মাসে সবচেয়ে বেশি খরচ ${name(top[0])} খাতে: ${$(top[1])}।`;
  return `এই মাসে আয় ${$(f.income)}, খরচ ${$(f.expense)}। কোনো খাত, সবচেয়ে বড় খরচ, বা আজ কত খরচ করা নিরাপদ তা জিজ্ঞেস করুন।`;
}

function dbProblem(e) {
  if (e.name === 'MongoParseError' || e.name === 'MongoInvalidArgumentError') return 'MONGODB_URI is not a valid connection string';
  if (e.code === 8000 || e.code === 18) return 'Database login failed. Check the username and password in MONGODB_URI';
  if (['MongooseServerSelectionError', 'MongoServerSelectionError', 'MongoNetworkError'].includes(e.name)) return 'Cannot reach the database. In Atlas, check Network Access and that the cluster is running';
}

async function health(res) {
  const env = { MONGODB_URI: !!process.env.MONGODB_URI, JWT_SECRET: !!process.env.JWT_SECRET };
  let database = 'MONGODB_URI is not set';
  if (env.MONGODB_URI) {
    try { await db(); database = 'ok'; } catch (e) { console.error(e); database = dbProblem(e) || `Connection failed (${e.name})`; }
  }
  const ok = env.JWT_SECRET && database === 'ok';
  return res.status(ok ? 200 : 503).json({ ok, env, database });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const [name, action] = String(req.query.path || '').split('/');
    const m = req.method;
    if (name === 'health' && m === 'GET') { limit(req, res, name, 20); return await health(res); }
    const missing = ['MONGODB_URI', 'JWT_SECRET'].filter(k => !process.env[k]);
    if (missing.length) fail(503, `Server is missing environment variables: ${missing.join(', ')}`);
    if (m !== 'GET' && !req.headers['content-type']?.startsWith('application/json')) fail(415, 'Send JSON');
    limit(req, res, name, ['auth', 'coach'].includes(name) ? 20 : 120);
    await db();
    const body = req.body || {};
    if (name === 'auth' && m === 'POST' && action === 'logout') { cookie(res, '', 0); return res.json({ ok: true }); }
    if (name === 'auth' && m === 'POST') {
      if (action === 'guest') {
        const user = await User.create({ email: `guest-${randomUUID()}@demo.invalid`, expiresAt: new Date(Date.now() + 864e5) });
        await sample(user._id);
        return res.status(201).json(login(res, user));
      }
      const email = String(body.email || '').trim().toLowerCase(); const password = String(body.password || '');
      if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 8 || Buffer.byteLength(password) > 72) fail(400, 'Enter a valid email and a password of 8 to 72 characters');
      if (action === 'register') {
        const user = await User.create({ email, hash: await bcrypt.hash(password, 12) });
        await Wallet.create({ userId: user._id, name: 'Checking' });
        return res.status(201).json(login(res, user));
      }
      if (action === 'login') {
        const user = await User.findOne({ email });
        if (!user?.hash || !await bcrypt.compare(password, user.hash)) fail(401, 'Wrong email or password');
        return res.json(login(res, user));
      }
      fail(404, 'Not found');
    }
    let userId;
    try { userId = jwt.verify(req.headers.cookie?.match(/(?:^|; )pv=([^;]+)/)?.[1], process.env.JWT_SECRET, { algorithms: ['HS256'] }).id; } catch { fail(401, 'Please sign in'); }
    const user = await User.findById(userId);
    if (!user) fail(401, 'Please sign in');
    if (name === 'auth' && action === 'me') return res.json({ id: userId, email: user.email });
    if (name === 'account' && m === 'DELETE') {
      await Promise.all(Object.values(models).map(M => M.deleteMany({ userId })));
      await user.deleteOne(); cookie(res, '', 0); return res.json({ ok: true });
    }
    if (name === 'forecast' && m === 'GET') {
      const data = await load(userId);
      const day = today(req.query.today);
      return res.json({ ...forecast(data, day), ...stats(data, day), goals: data.goals, subscriptions: data.subs });
    }
    if (name === 'coach' && m === 'POST') {
      const f = forecast(await load(userId), today(body.today));
      const q = String(body.question || '').toLowerCase(); const $ = n => (n / 100).toFixed(2);
      const cat = Object.keys(f.byCategory).find(c => q.includes(c.toLowerCase()));
      const top = Object.entries(f.byCategory).sort((a, b) => b[1] - a[1])[0];
      const answer = cat ? `You've spent ${$(f.byCategory[cat])} on ${cat} this month.`
        : /safe|afford|today/.test(q) ? `Safe to spend: ${$(f.safeToSpend)} a day for ${f.daysLeft} days, after ${$(f.bills)} in bills and ${$(f.committed)} in savings.`
        : /most|top|biggest/.test(q) && top ? `Your biggest category this month is ${top[0]} at ${$(top[1])}.`
        : `This month: ${$(f.income)} in, ${$(f.expense)} out. Ask about a category, your biggest spend, or what's safe today.`;
      return res.json({ answer: body.lang === 'bn' ? answerInBangla(f, q) : answer, source: 'rules' });
    }
    const M = Object.hasOwn(models, name) ? models[name] : fail(404, 'Not found');
    const id = req.query.id;
    if (id && !mongoose.isValidObjectId(id)) fail(400, 'Invalid id');
    if (name === 'goals' && action === 'deposit' && m === 'POST') {
      const amount = body.amount;
      if (!Number.isInteger(amount) || amount <= 0) fail(400, 'Amount must be positive');
      await mongoose.connection.transaction(async session => {
        const goal = await Goal.findOneAndUpdate({ _id: id, userId }, { $inc: { saved: amount } }, { session, new: true });
        const wallet = await Wallet.findOne({ userId, type: { $ne: 'savings' } }).session(session);
        if (!goal || !wallet) fail(404, 'Goal or wallet not found');
        await Transaction.create([{ userId, walletId: wallet._id, amount: -amount, category: 'Savings', note: `goal:${goal._id}`, date: today(body.date) }], { session });
      });
      return res.json({ ok: true });
    }
    if (m === 'GET') {
      const filter = { userId };
      if (name === 'transactions') {
        if (req.query.category) filter.category = String(req.query.category);
        if (req.query.from || req.query.to) filter.date = { $gte: String(req.query.from || '0000'), $lte: String(req.query.to || '9999') };
      }
      const size = Math.min(Math.max(+req.query.limit || 50, 1), 500); const page = Math.max(+req.query.page || 1, 1);
      const items = await M.find(filter).sort({ date: -1, _id: -1 }).skip((page - 1) * size).limit(size).lean();
      return res.json({ items, page, total: await M.countDocuments(filter) });
    }
    if (m === 'DELETE' && name !== 'wallets') {
      if (!id || !await M.findOneAndDelete({ _id: id, userId })) fail(404, 'Not found');
      return res.json({ ok: true });
    }
    if (m !== 'POST' && m !== 'PATCH') fail(405, 'Method not allowed');
    const data = pick(body, allowed[name]);
    if (data.walletId && !await Wallet.exists({ _id: data.walletId, userId })) fail(400, 'Unknown wallet');
    if (m === 'POST') return res.status(201).json(await M.create({ ...data, userId }));
    const doc = id && await M.findOneAndUpdate({ _id: id, userId }, data, { new: true, runValidators: true });
    if (!doc) fail(404, 'Not found');
    return res.json(doc);
  } catch (e) {
    const problem = !e.status && dbProblem(e);
    if (problem) { console.error(e); return res.status(503).json({ error: problem }); }
    const status = e.status || (e.code === 11000 ? 409 : ['ValidationError', 'CastError'].includes(e.name) ? 400 : 500);
    if (status === 500) console.error(e);
    res.status(status).json({ error: e.code === 11000 ? 'Already exists' : status === 500 ? 'Server error' : e.message });
  }
}
