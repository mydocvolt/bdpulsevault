const iso = d => d.toISOString().slice(0, 10);
export const addDays = (s, n) => iso(new Date(Date.parse(s) + n * 864e5));
function step(s, cycle, anchor) {
  const d = new Date(s);
  const y = d.getUTCFullYear() + (cycle === 'yearly' ? 1 : 0);
  const m = d.getUTCMonth() + (cycle === 'yearly' ? 0 : 1);
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return iso(new Date(Date.UTC(y, m, Math.min(anchor, last))));
}
export function dueDates(sub, from, to) {
  const out = []; const anchor = +sub.nextDue.slice(8);
  for (let d = sub.nextDue; d <= to; d = step(d, sub.cycle, anchor)) if (d >= from) out.push(d);
  return out;
}
export function forecast({ wallets, txs, goals, subs }, today) {
  const month = today.slice(0, 7);
  const end = iso(new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)));
  const sum = a => a.reduce((n, x) => n + x, 0);
  const balances = wallets.map(w => ({ id: String(w._id), name: w.name, type: w.type,
    balance: w.opening + sum(txs.filter(t => String(t.walletId) === String(w._id)).map(t => t.amount)) }));
  const liquid = sum(balances.filter(w => w.type !== 'savings').map(w => w.balance));
  const bills = sum(subs.flatMap(s => dueDates(s, today, end).map(() => s.amount)));
  const mine = txs.filter(t => t.date.startsWith(month));
  const committed = sum(goals.map(g => {
    const done = -sum(mine.filter(t => t.category === 'Savings' && t.note === `goal:${g._id}`).map(t => t.amount));
    return Math.max(0, Math.min(g.monthly - done, g.target - g.saved));
  }));
  const daysLeft = +end.slice(8) - +today.slice(8) + 1;
  const spend = mine.filter(t => t.amount < 0 && t.category !== 'Savings');
  const byCategory = {};
  spend.forEach(t => byCategory[t.category] = (byCategory[t.category] || 0) - t.amount);
  const since = addDays(today, -29);
  const daily = -sum(txs.filter(t => t.date >= since && t.date <= today && t.amount < 0 && !['Savings', 'Bills'].includes(t.category)).map(t => t.amount)) / 30;
  let bal = liquid;
  const curve = Array.from({ length: 30 }, (_, i) => {
    const d = addDays(today, i + 1);
    bal -= daily + sum(subs.flatMap(s => dueDates(s, i ? d : today, d).map(() => s.amount)));
    return Math.round(bal);
  });
  return { balances, liquid, bills, committed, daysLeft, byCategory, curve,
    safeToSpend: Math.floor((liquid - bills - committed) / daysLeft),
    netWorth: sum(balances.map(w => w.balance)) + sum(goals.map(g => g.saved)),
    income: sum(mine.filter(t => t.amount > 0 && t.category !== 'Savings').map(t => t.amount)),
    expense: -sum(spend.map(t => t.amount)) };
}
