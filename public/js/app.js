import { api, enqueue, flush } from './api.js';
import { t, num, locale, lang, apply, setLang, toCents } from './i18n.js';
import { lines, bars, legend, money } from './charts.js';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const today = () => new Date().toLocaleDateString('en-CA');
let me, data, txs = [], prefs, total = 0, shown = 8;
const CATEGORIES = { expense: ['Groceries', 'Dining', 'Transport', 'Bills', 'Shopping', 'Health', 'Education', 'Family', 'Other'], income: ['Income', 'Business', 'Gift', 'Other'] };
// Salary is stored as "Income", matching earlier entries.
const catName = k => t(k === 'Income' ? 'Salary' : k);
const toast = m => { $('#toast').textContent = t(m); };
const guard = fn => async e => { e?.preventDefault(); try { await fn(e); } catch (x) { toast(x.message); } };
const row = (left, right, extra = '') => `<li><span>${left}</span><b>${right}</b>${extra}</li>`;
const dayMs = 864e5;
const shortDate = d => new Date(d).toLocaleDateString(locale(), { day: 'numeric', month: 'short', timeZone: 'UTC' });
const monthName = k => new Date(`${k}-01`).toLocaleDateString(locale(), { month: 'short', timeZone: 'UTC' });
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
    return `<p class="note ${low < 0 ? 'warn' : ''}">${low < 0 ? `⚠ ${t('Goes below zero.')} ` : ''}${t('Lowest point {v} on {d}. Future income is not counted.', { v: money(low), d: labels[at] })}</p>`
      + lines({ label: t('Projected spendable balance'), series: [v], names: [t('Balance')], classes: ['a'], labels, ticks: [0, 14, 29], marks: billMarks(v.length) })
      + legend([['a', t('Balance')], ['due', t('Bill due')]]);
  }],
  pace: ['Spending pace', () => {
    const { now, last } = data.pace, i = now.length - 1;
    const then = last[Math.min(i, last.length - 1)] || 0, diff = now[i] - then;
    const verdict = !last.at(-1) ? t('No spending recorded last month to compare with.') : t(diff > 0 ? '{v} more than by this day last month.' : '{v} less than by this day last month.', { v: money(Math.abs(diff)) });
    const count = Math.max(last.length, now.length);
    return `<p class="note ${diff > 0 && last.at(-1) ? 'warn' : ''}">${verdict}</p>`
      + lines({ label: t('Cumulative spending, this month and last month'), series: [now, last], names: [t('This month'), t('Last month')], classes: ['a', 'b'], labels: Array.from({ length: count }, (_, d) => t('Day {d}', { d: num(d + 1) })), ticks: [0, 14, count - 1], at: i })
      + legend([['a', t('This month')], ['b', t('Last month')]]);
  }],
  burn: ['Where the money went', () => Object.entries(data.byCategory).sort((a, b) => b[1] - a[1]).map(([k, v]) => {
    const was = data.prevByCategory[k];
    const change = was === v ? t('Same as last month') : was ? t('{v} vs last month', { v: `${v >= was ? '▲' : '▼'} ${money(Math.abs(v - was))}` }) : t('Nothing by this day last month');
    return `<div class="cat"><div><span>${esc(catName(k))}</span><b>${money(v)}</b></div><progress max="${data.expense}" value="${v}" aria-label="${esc(catName(k))}"></progress><small>${t('{p}% of spending.', { p: num(Math.round(v / data.expense * 100)) })} ${change}</small></div>`;
  }).join('') || `<p>${t('Add an expense to see where money goes.')}</p>`],
  cashflow: ['Income and spending', () => bars({ label: t('Income and spending by month'), months: data.months.map(m => ({ ...m, name: monthName(m.month) })) }) + legend([['a', t('Income')], ['b', t('Spending')]])],
  worth: ['Net worth trend', () => {
    const v = data.months.map(m => m.netWorth);
    if (v.length < 2) return `<p>${t('This chart appears once you have two months of records.')}</p>`;
    const labels = data.months.map(m => monthName(m.month));
    return lines({ label: t('Net worth at the end of each month'), series: [v], names: [t('Net worth')], classes: ['a'], labels, ticks: labels.map((_, i) => i) });
  }],
  goals: ['Savings vaults', () => `<ul>${data.goals.map(g => row(`${esc(g.name)}<small>${t('{a} of {b}', { a: money(g.saved), b: money(g.target) })}</small><input type="range" min="10" max="100000" step="10" value="${g.monthly / 100 || 50}" data-left="${g.target - g.saved}" aria-label="${t('What if monthly contribution')}"><output></output>`, `<i class="ring" style="--p:${Math.min(100, g.saved / g.target * 100)}">${num(Math.floor(g.saved / g.target * 100))}%</i>`, `<button data-deposit="${g._id}">${t('Deposit')}</button>`)).join('')}</ul>`],
  bills: ['Subscriptions', () => `<ul>${data.subscriptions.map(s => row(`${esc(s.name)}<small>${t('Due {d}', { d: shortDate(s.nextDue) })}${s.lastUsed && Date.parse(today()) - Date.parse(s.lastUsed) > 5184e6 ? ` · ⚠ ${t('Unused 60+ days')}` : ''}</small>`, money(s.amount), `<button data-delete="subscriptions?id=${s._id}">${t('Remove')}</button>`)).join('')}</ul>`],
  wallets: ['Wallets', () => `<ul>${data.balances.map(w => row(esc(w.name), money(w.balance))).join('')}</ul>`],
  recent: ['Recent activity', () => `<ul>${txs.map(x => row(`${esc(catName(x.category))}<small>${shortDate(x.date)} ${x.note?.startsWith('goal:') ? '' : esc(x.note)}</small>`, `${x.amount > 0 ? '+' : '−'}${money(Math.abs(x.amount))}`, x.category === 'Savings' ? '' : `<span class="actions"><button data-edit="${x._id}">${t('Edit')}</button><button data-delete="transactions?id=${x._id}">${t('Delete')}</button></span>`)).join('')}</ul>${total > txs.length ? `<button data-more>${t('Show more')}</button>` : ''}`]
};
function render() {
  const g = data.goals[0];
  const kept = data.income - data.expense;
  const day = +today().slice(8), days = day + data.daysLeft - 1;
  const ticks = Array.from({ length: days }, (_, i) => `<i class="${i < day - 1 ? 'done' : i === day - 1 ? 'now' : ''}"></i>`).join('');
  $('#hero').innerHTML = `<article class="safe"><h2>${t('Safe to spend today')}</h2><strong class="${data.safeToSpend < 0 ? 'warn' : ''}">${money(data.safeToSpend)}</strong>
    <div class="ticks" aria-hidden="true">${ticks}</div><p>${t('Day {d} of {n}. {b} in bills and {c} for savings are set aside.', { d: num(day), n: num(days), b: money(data.bills), c: money(data.committed) })}</p></article>`
    + [[t('Net worth'), money(data.netWorth), t('All wallets and vaults')], [t('Saved this month'), data.income ? `${num(Math.round(kept / data.income * 100))}%` : '–', t('{a} of {b} income', { a: money(kept), b: money(data.income) })], [t('Spent this month'), money(data.expense), t('{v} a day on average', { v: money(data.expense / day) })], [t('Top goal'), g ? `${num(Math.floor(g.saved / g.target * 100))}%` : t('None'), g ? esc(g.name) : t('Create a vault below')]].map(([a, b, c]) => `<article><h2>${a}</h2><strong>${b}</strong><p>${c}</p></article>`).join('');
  $('#widgets').innerHTML = prefs.order.filter(k => !prefs.hidden.includes(k)).map(k => `<section id="${k}"><h2>${t(widgets[k][0])}</h2>${widgets[k][1]()}</section>`).join('');
  $('#custom').innerHTML = prefs.order.map(k => `<li><label><input type="checkbox" data-show="${k}" ${prefs.hidden.includes(k) ? '' : 'checked'}> ${t(widgets[k][0])}</label><button data-up="${k}">${t('Move up')}</button></li>`).join('');
}
async function refresh() {
  [data, { items: txs, total }] = await Promise.all([api(`forecast?today=${today()}`), api(`transactions?limit=${shown}`)]);
  render();
}
// The entry form: one screen for both adding and editing.
const form = $('#add');
let editing = null;
const remember = (key, value) => { try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch { return null; } };
function chips(type, selected) {
  const list = CATEGORIES[type].includes(selected) || !selected ? CATEGORIES[type] : [...CATEGORIES[type], selected];
  const pickd = selected || remember(`pv-cat-${type}`) || list[0];
  $('#chips').innerHTML = list.map(k => `<label><input type="radio" name="category" value="${esc(k)}" ${k === pickd ? 'checked' : ''}><span>${esc(catName(k))}</span></label>`).join('');
}
function setTitle(type) {
  $('#formTitle').textContent = t(editing ? 'Edit entry' : type === 'income' ? 'Add income' : 'Add expense');
}
function openEntry(type, tx) {
  editing = tx || null;
  form.reset();
  if (tx) type = tx.amount > 0 ? 'income' : 'expense';
  form.elements.type.value = type;
  chips(type, tx?.category); setTitle(type);
  $('#wallet').innerHTML = data.balances.map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join('');
  const wallet = tx?.walletId || remember('pv-wallet');
  if (data.balances.some(w => w.id === wallet)) $('#wallet').value = wallet;
  form.elements.amount.value = tx ? Math.abs(tx.amount) / 100 : '';
  form.elements.note.value = tx?.note || '';
  form.elements.date.value = tx?.date || today();
  $('#again').hidden = !!tx;
  $('#formError').textContent = '';
  $('#dialog').showModal();
  form.elements.amount.focus();
}
form.onchange = e => { if (e.target.name === 'type') { chips(e.target.value); setTitle(e.target.value); } };
form.onsubmit = async e => {
  e.preventDefault();
  const again = e.submitter?.id === 'again';
  const f = Object.fromEntries(new FormData(form));
  const cents = toCents(f.amount);
  if (!cents) { $('#formError').textContent = t('Enter an amount above zero, such as 500'); return; }
  const body = { amount: f.type === 'income' ? cents : -cents, category: f.category, note: f.note.trim(), walletId: f.walletId, date: f.date || today() };
  const buttons = form.querySelectorAll('button'); buttons.forEach(b => b.disabled = true);
  try {
    let offline = false;
    if (editing) await api(`transactions?id=${editing._id}`, 'PATCH', body);
    else {
      const clientId = crypto.randomUUID();
      try { await api('transactions', 'POST', { ...body, clientId }); }
      catch (x) { if (x.status) throw x; await enqueue({ clientId, owner: me.id, body: { ...body, clientId } }); offline = true; }
    }
    remember(`pv-cat-${f.type}`, f.category); remember('pv-wallet', f.walletId);
    toast(offline ? 'Saved offline. It will sync when you reconnect.' : 'Saved');
    if (again) { form.elements.amount.value = ''; form.elements.note.value = ''; $('#formError').textContent = `✓ ${t('Saved')}`; form.elements.amount.focus(); }
    else $('#dialog').close();
    if (!offline) await refresh();
  } catch (x) { $('#formError').textContent = t(x.message); }
  finally { buttons.forEach(b => b.disabled = false); }
};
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
$('#create').onsubmit = guard(async e => {
  const { kind, name, amount, due } = Object.fromEntries(new FormData(e.target));
  const n = Math.round(amount * 100);
  const body = { goals: { name, target: n, monthly: Math.round(n / 12) }, subscriptions: { name, amount: n, nextDue: due || today() }, wallets: { name, opening: n } }[kind];
  await api(kind, 'POST', body); e.target.reset(); await refresh();
});
$('#coach').onsubmit = guard(async e => { $('#answer').textContent = (await api('coach', 'POST', { question: e.target.q.value, today: today(), lang })).answer; });
document.addEventListener('input', e => {
  if (e.target.type === 'range') e.target.nextElementSibling.textContent = t('{v}/month reaches it in {n} months', { v: num(e.target.value), n: num(Math.ceil(e.target.dataset.left / 100 / e.target.value)) });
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
    if (b.id === 'fab') openEntry('expense');
    if (d.add) openEntry(d.add);
    if (d.edit) openEntry(null, txs.find(x => x._id === d.edit));
    if (b.id === 'cancel') $('#dialog').close();
    if ('more' in d) { shown += 20; await refresh(); }
    if (b.id === 'lang') { setLang(lang === 'bn' ? 'en' : 'bn'); $('#lang').textContent = lang === 'bn' ? 'English' : 'বাংলা'; toast(''); $('#answer').textContent = ''; if (data && me) render(); }
    if (b.id === 'theme') document.documentElement.dataset.theme = localStorage.theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    if (d.show || d.up) {
      if (d.show) prefs.hidden = b.checked ? prefs.hidden.filter(k => k !== d.show) : [...prefs.hidden, d.show];
      else { const i = prefs.order.indexOf(d.up); if (i) prefs.order.splice(i - 1, 0, ...prefs.order.splice(i, 1)); }
      localStorage.setItem(`pv:${me.id}`, JSON.stringify(prefs)); render();
    }
    if (d.delete && confirm(t('Delete this item?'))) { await api(d.delete, 'DELETE'); await refresh(); }
    if (d.deposit) { const v = toCents(prompt(t('Deposit amount')) || ''); if (v) { await api(`goals/deposit?id=${d.deposit}`, 'POST', { amount: v, date: today() }); await refresh(); } }
    if (d.export) await download(d.export);
    if (b.id === 'logout') { await api('auth/logout', 'POST'); location.reload(); }
    if (b.id === 'wipe' && confirm(t('Permanently delete your account and all data?'))) { await api('account', 'DELETE'); localStorage.removeItem(`pv:${me.id}`); location.reload(); }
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
apply(); $('#lang').textContent = lang === 'bn' ? 'English' : 'বাংলা';
api('auth/me').then(start).catch(e => { if (e.status !== 401) toast(e.message); });
