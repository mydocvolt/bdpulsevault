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

// History for the charts: the last six months, plus day-by-day spending pace.
export function stats({ wallets, txs, goals }, today) {
  const y = +today.slice(0, 4), m = +today.slice(5, 7) - 1;
  const sum = a => a.reduce((n, x) => n + x, 0);
  const keys = Array.from({ length: 6 }, (_, i) => iso(new Date(Date.UTC(y, m - 5 + i, 1))).slice(0, 7));
  const past = txs.filter(t => t.date <= today);
  const isSpend = t => t.amount < 0 && t.category !== 'Savings';
  const isDeposit = t => t.category === 'Savings' && t.note?.startsWith('goal:');
  const base = sum(wallets.map(w => w.opening)) + sum(goals.map(g => g.saved));
  let months = keys.map(k => {
    const mine = past.filter(t => t.date.startsWith(k));
    const end = `${k}-31`;
    return { month: k, count: mine.length,
      income: sum(mine.filter(t => t.amount > 0 && t.category !== 'Savings').map(t => t.amount)),
      expense: -sum(mine.filter(isSpend).map(t => t.amount)),
      // Vault deposits move money rather than spend it, so undo the ones made after this month.
      netWorth: base + sum(past.filter(t => t.date <= end).map(t => t.amount))
        + sum(past.filter(t => isDeposit(t) && t.date > end).map(t => t.amount)) };
  });
  const first = months.findIndex(x => x.count);
  months = months.slice(first < 0 ? 5 : first);
  const cumulative = (key, days) => {
    let total = 0;
    return Array.from({ length: days }, (_, i) => {
      const d = `${key}-${String(i + 1).padStart(2, '0')}`;
      total -= sum(past.filter(t => t.date === d && isSpend(t)).map(t => t.amount));
      return total;
    });
  };
  const prev = keys[4], day = +today.slice(8);
  const prevByCategory = {};
  past.filter(t => t.date.startsWith(prev) && +t.date.slice(8) <= day && isSpend(t))
    .forEach(t => prevByCategory[t.category] = (prevByCategory[t.category] || 0) - t.amount);
  return { months, prevByCategory,
    pace: { now: cumulative(keys[5], day), last: cumulative(prev, new Date(Date.UTC(y, m, 0)).getUTCDate()) } };
}
