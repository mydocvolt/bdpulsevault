import { api, enqueue, flush } from './api.js';
import { quickParse } from './parse.js';
import { lines, bars, legend, money } from './charts.js';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const today = () => new Date().toLocaleDateString('en-CA');
let me, data, txs = [], prefs;
const toast = t => { $('#toast').textContent = t; };
const guard = fn => async e => { e?.preventDefault(); try { await fn(e); } catch (x) { toast(x.message); } };
const row = (left, right, extra = '') => `<li><span>${left}</span><b>${right}</b>${extra}</li>`;
const dayMs = 864e5;
const shortDate = d => new Date(d).toLocaleDateString('en', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const monthName = k => new Date(`${k}-01`).toLocaleDateString('en', { month: 'short', timeZone: 'UTC' });
function billMarks(days) {
  const marks = {};
  data.subscriptions.forEach(s => {
    const anchor = +s.nextDue.slice(8); const start = new Date(s.nextDue);
    for (let k = 0; k < 40; k++) {
      const mo = start.getUTCMonth() + (s.cycle === 'yearly' ? 0 : k), yr = start.getUTCFullYear() + (s.cycle === 'yearly' ? k : 0);
      const due = Date.UTC(yr, mo, Math.min(anchor, new Date(Date.UTC(yr, mo + 1, 0)).getUTCDate()));
      const i = Math.round((due - Date.parse(today())) / dayMs) - 1;
      if (i >= days) break;
      if (i >= 0) marks[i] = marks[i] ? `${marks[i]}, ${s.name}` : s.name;
    }
  });
  return marks;
}
const widgets = {
  flow: ['Balance forecast, next 30 days', () => {
    const v = data.curve, low = Math.min(...v), at = v.indexOf(low);
    const labels = v.map((_, i) => shortDate(Date.parse(today()) + (i + 1) * dayMs));
    return `<p class="note ${low < 0 ? 'warn' : ''}">${low < 0 ? '⚠ Goes below zero. ' : ''}Lowest point ${money(low)} on ${labels[at]}. Future income is not counted.</p>`
      + lines({ label: 'Projected spendable balance', series: [v], names: ['Balance'], classes: ['a'], labels, ticks: [0, 14, 29], marks: billMarks(v.length) })
      + legend([['a', 'Balance'], ['due', 'Bill due']]);
  }],
  pace: ['Spending pace', () => {
    const { now, last } = data.pace, i = now.length - 1;
    const then = last[Math.min(i, last.length - 1)] || 0, diff = now[i] - then;
    const verdict = !last.at(-1) ? 'No spending recorded last month to compare with.' : `${money(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than by this day last month.`;
    const count = Math.max(last.length, now.length);
    return `<p class="note ${diff > 0 && last.at(-1) ? 'warn' : ''}">${verdict}</p>`
      + lines({ label: 'Cumulative spending, this month and last month', series: [now, last], names: ['This month', 'Last month'], classes: ['a', 'b'], labels: Array.from({ length: count }, (_, d) => `Day ${d + 1}`), ticks: [0, 14, count - 1], at: i })
      + legend([['a', 'This month'], ['b', 'Last month']]);
  }],
  burn: ['Where the money went', () => Object.entries(data.byCategory).sort((a, b) => b[1] - a[1]).map(([k, v]) => {
    const was = data.prevByCategory[k];
    const change = was === v ? 'Same as last month' : was ? `${v >= was ? '▲' : '▼'} ${money(Math.abs(v - was))} vs last month` : 'Nothing by this day last month';
    return `<div class="cat"><div><span>${esc(k)}</span><b>${money(v)}</b></div><progress max="${data.expense}" value="${v}" aria-label="${esc(k)} share"></progress><small>${Math.round(v / data.expense * 100)}% of spending. ${change}</small></div>`;
  }).join('') || '<p>Add an expense to see where money goes.</p>'],
  cashflow: ['Income and spending', () => bars({ label: 'Income and spending by month', months: data.months.map(m => ({ ...m, name: monthName(m.month) })) }) + legend([['a', 'Income'], ['b', 'Spending']])],
  worth: ['Net worth trend', () => {
    const v = data.months.map(m => m.netWorth);
    if (v.length < 2) return '<p>This chart appears once you have two months of records.</p>';
    const labels = data.months.map(m => monthName(m.month));
    return lines({ label: 'Net worth at the end of each month', series: [v], names: ['Net worth'], classes: ['a'], labels, ticks: labels.map((_, i) => i) });
  }],
  goals: ['Savings vaults', () => `<ul>${data.goals.map(g => row(`${esc(g.name)}<small>${money(g.saved)} of ${money(g.target)}</small><input type="range" min="10" max="1000" step="10" value="${g.monthly / 100 || 50}" data-left="${g.target - g.saved}" aria-label="What if monthly contribution"><output></output>`, `<i class="ring" style="--p:${Math.min(100, g.saved / g.target * 100)}">${Math.floor(g.saved / g.target * 100)}%</i>`, `<button data-deposit="${g._id}">Deposit</button>`)).join('')}</ul>`],
  bills: ['Subscriptions', () => `<ul>${data.subscriptions.map(s => row(`${esc(s.name)}<small>Due ${s.nextDue}${s.lastUsed && Date.parse(today()) - Date.parse(s.lastUsed) > 5184e6 ? ' · ⚠ Unused 60+ days' : ''}</small>`, money(s.amount), `<button data-delete="subscriptions?id=${s._id}">Remove</button>`)).join('')}</ul>`],
  wallets: ['Wallets', () => `<ul>${data.balances.map(w => row(esc(w.name), money(w.balance))).join('')}</ul>`],
  recent: ['Recent activity', () => `<ul>${txs.map(t => row(`${esc(t.category)}<small>${t.date} ${t.note?.startsWith('goal:') ? '' : esc(t.note)}</small>`, `${t.amount > 0 ? '+' : '−'}${money(Math.abs(t.amount))}`, t.category === 'Savings' ? '' : `<button data-delete="transactions?id=${t._id}">Delete</button>`)).join('')}</ul>`]
};
function render() {
  const g = data.goals[0];
  const kept = data.income - data.expense;
  const day = +today().slice(8), total = day + data.daysLeft - 1;
  const ticks = Array.from({ length: total }, (_, i) => `<i class="${i < day - 1 ? 'done' : i === day - 1 ? 'now' : ''}"></i>`).join('');
  $('#hero').innerHTML = `<article class="safe"><h2>Safe to spend today</h2><strong class="${data.safeToSpend < 0 ? 'warn' : ''}">${money(data.safeToSpend)}</strong>
    <div class="ticks" aria-hidden="true">${ticks}</div><p>Day ${day} of ${total}. ${money(data.bills)} in bills and ${money(data.committed)} for savings are set aside.</p></article>`
    + [['Net worth', money(data.netWorth), 'All wallets and vaults'], ['Saved this month', data.income ? `${Math.round(kept / data.income * 100)}%` : '–', `${money(kept)} of ${money(data.income)} income`], ['Spent this month', money(data.expense), `${money(data.expense / day)} a day on average`], ['Top goal', g ? `${Math.floor(g.saved / g.target * 100)}%` : 'None', g ? esc(g.name) : 'Create a vault below']].map(([a, b, c]) => `<article><h2>${a}</h2><strong>${b}</strong><p>${c}</p></article>`).join('');
  $('#widgets').innerHTML = prefs.order.filter(k => !prefs.hidden.includes(k)).map(k => `<section id="${k}"><h2>${widgets[k][0]}</h2>${widgets[k][1]()}</section>`).join('');
  $('#custom').innerHTML = prefs.order.map(k => `<li><label><input type="checkbox" data-show="${k}" ${prefs.hidden.includes(k) ? '' : 'checked'}> ${widgets[k][0]}</label><button data-up="${k}">Move up</button></li>`).join('');
  $('#wallet').innerHTML = data.balances.map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join('');
}
async function refresh() {
  [data, { items: txs }] = await Promise.all([api(`forecast?today=${today()}`), api('transactions?limit=8')]);
  render();
}
async function start(user) {
  me = user;
  prefs = JSON.parse(localStorage.getItem(`pv:${me.id}`) || 'null') || { order: Object.keys(widgets), hidden: [] };
  const known = prefs.order.filter(k => widgets[k]);
  prefs.order = Object.keys(widgets).every(k => known.includes(k)) ? known : Object.keys(widgets);
  $('#auth').hidden = true; $('#app').hidden = false;
  await flush(me.id); await refresh();
}
$('#auth').onsubmit = guard(async e => {
  const action = e.submitter.value;
  await start(await api(`auth/${action}`, 'POST', Object.fromEntries(new FormData(e.target))));
});
$('#add').onsubmit = guard(async e => {
  const f = Object.fromEntries(new FormData(e.target));
  const parsed = quickParse(f.quick);
  if (!parsed) return toast('Include one amount without thousands separators, like "Spent 12 on coffee".');
  const clientId = crypto.randomUUID();
  const body = { ...parsed, walletId: f.walletId, date: f.date || today(), clientId };
  try { await api('transactions', 'POST', body); }
  catch (x) { if (x.status) throw x; await enqueue({ clientId, owner: me.id, body }); toast('Saved offline. It will sync when you reconnect.'); $('#dialog').close(); return e.target.reset(); }
  $('#dialog').close(); e.target.reset(); toast('Added'); await refresh();
});
$('#create').onsubmit = guard(async e => {
  const { kind, name, amount, due } = Object.fromEntries(new FormData(e.target));
  const n = Math.round(amount * 100);
  const body = { goals: { name, target: n, monthly: Math.round(n / 12) }, subscriptions: { name, amount: n, nextDue: due || today() }, wallets: { name, opening: n } }[kind];
  await api(kind, 'POST', body); e.target.reset(); await refresh();
});
$('#coach').onsubmit = guard(async e => { $('#answer').textContent = (await api('coach', 'POST', { question: e.target.q.value, today: today() })).answer; });
document.addEventListener('input', e => {
  if (e.target.type === 'range') e.target.nextElementSibling.textContent = `${e.target.value}/month reaches it in ${Math.ceil(e.target.dataset.left / 100 / e.target.value)} months`;
});
document.addEventListener('click', guard2);
const readout = e => {
  const tip = e.target.dataset?.tip; if (!tip) return;
  e.target.closest('section').querySelector('.readout').textContent = tip;
};
['pointerover', 'click', 'focusin'].forEach(t => document.addEventListener(t, readout));
async function guard2(e) {
  const b = e.target.closest('button, input[data-show]'); if (!b) return;
  const d = b.dataset;
  try {
    if (b.id === 'fab') $('#dialog').showModal();
    if (b.id === 'theme') document.documentElement.dataset.theme = localStorage.theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    if (d.show || d.up) {
      if (d.show) prefs.hidden = b.checked ? prefs.hidden.filter(k => k !== d.show) : [...prefs.hidden, d.show];
      else { const i = prefs.order.indexOf(d.up); if (i) prefs.order.splice(i - 1, 0, ...prefs.order.splice(i, 1)); }
      localStorage.setItem(`pv:${me.id}`, JSON.stringify(prefs)); render();
    }
    if (d.delete && confirm('Delete this item?')) { await api(d.delete, 'DELETE'); await refresh(); }
    if (d.deposit) { const v = Math.round(prompt('Deposit amount') * 100); if (v > 0) { await api(`goals/deposit?id=${d.deposit}`, 'POST', { amount: v, date: today() }); await refresh(); } }
    if (d.export) await download(d.export);
    if (b.id === 'logout') { await api('auth/logout', 'POST'); location.reload(); }
    if (b.id === 'wipe' && confirm('Permanently delete your account and all data?')) { await api('account', 'DELETE'); localStorage.removeItem(`pv:${me.id}`); location.reload(); }
  } catch (x) { toast(x.message); }
}
async function download(type) {
  const all = {};
  for (const name of ['transactions', 'wallets', 'goals', 'subscriptions']) {
    all[name] = [];
    for (let page = 1, total = 1; all[name].length < total; page++) {
      const r = await api(`${name}?limit=500&page=${page}`); total = r.total; all[name].push(...r.items);
    }
  }
  const cell = v => `"${String(v ?? '').replace(/^(?=[=+@\t\r]|-\D)/, "'").replaceAll('"', '""')}"`;
  const text = type === 'json' ? JSON.stringify(all, null, 2) : ['date,amount,category,note', ...all.transactions.map(t => [t.date, t.amount / 100, t.category, t.note].map(cell).join())].join('\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text])), download: `pulsevault.${type}` });
  a.click(); URL.revokeObjectURL(a.href);
}
addEventListener('online', guard(async () => { if (me) { await flush(me.id); await refresh(); } }));
document.documentElement.dataset.theme = localStorage.theme || 'dark';
api('auth/me').then(start).catch(e => { if (e.status !== 401) toast(e.message); });
