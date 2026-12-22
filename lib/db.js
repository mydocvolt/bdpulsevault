import mongoose from 'mongoose';
const cache = globalThis.__db ??= {};
// Optional Vercel optimisation: a failure here must not take the API down.
async function attachPool(client) {
  try {
    const { attachDatabasePool } = await import('@vercel/functions');
    attachDatabasePool(client);
  } catch (e) { console.warn('Database pool not attached:', e.message); }
}
export async function db() {
  cache.p ??= mongoose.connect(process.env.MONGODB_URI.trim(), { maxPoolSize: 5, maxIdleTimeMS: 5000, serverSelectionTimeoutMS: 8000 })
    .then(async m => { await attachPool(m.connection.getClient()); return m; })
    .catch(e => { cache.p = null; throw e; });
  return cache.p;
}
const { Schema, model, models } = mongoose;
const make = (name, fields, ...indexes) => {
  if (models[name]) return models[name];
  const s = new Schema(fields, { timestamps: true });
  indexes.forEach(i => s.index(...i));
  return model(name, s);
};
const userId = { type: Schema.Types.ObjectId, required: true, index: true };
const str = { type: String, trim: true, maxlength: 120 };
const req = { ...str, required: true };
const cents = { type: Number, default: 0, min: -1e11, max: 1e11, validate: Number.isInteger };
const day = { type: String, match: /^\d{4}-\d{2}-\d{2}$/ };
export const User = make('User', { email: { type: String, unique: true, required: true }, hash: String, expiresAt: Date }, [{ expiresAt: 1 }, { expireAfterSeconds: 0 }]);
export const Transaction = make('Transaction', { userId, walletId: { type: Schema.Types.ObjectId, required: true }, amount: { ...cents, required: true }, category: str, note: str, date: { ...day, required: true }, clientId: str },
  [{ userId: 1, date: -1 }], [{ userId: 1, category: 1 }], [{ userId: 1, clientId: 1 }, { unique: true, partialFilterExpression: { clientId: { $type: 'string' } } }]);
export const Wallet = make('Wallet', { userId, name: req, type: { type: String, enum: ['checking', 'mobile', 'cash', 'card', 'savings'], default: 'checking' }, opening: cents });
export const Goal = make('Goal', { userId, name: req, target: { ...cents, min: 1, required: true }, saved: cents, monthly: { ...cents, min: 0 } });
export const Subscription = make('Subscription', { userId, name: req, amount: { ...cents, min: 1, required: true }, cycle: { type: String, enum: ['monthly', 'yearly'], default: 'monthly' }, nextDue: { ...day, required: true }, lastUsed: day });
