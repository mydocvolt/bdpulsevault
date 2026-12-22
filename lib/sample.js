import { Wallet, Transaction, Goal, Subscription } from './db.js';
import { addDays } from './finance.js';
export async function sample(userId) {
  const today = new Date().toISOString().slice(0, 10);
  const [w] = await Wallet.create([{ userId, name: 'Checking', opening: 185000 }, { userId, name: 'Cash', type: 'cash', opening: 12000 }]);
  const rows = [[320000, 'Income', 'Salary', 9], [-95000, 'Bills', 'Rent', 8], [-6420, 'Groceries', 'Market', 5], [-1200, 'Dining', 'Coffee', 2], [-3800, 'Transport', 'Fuel', 1], [-4500, 'Dining', 'Dinner', 0]];
  const recent = rows.map(([amount, category, note, ago]) => ({ userId, walletId: w._id, amount, category, note, date: addDays(today, -ago) }));
  // Five earlier months so the history charts have something to show.
  const history = [1, 2, 3, 4, 5].flatMap(k => [[1, 320000, 'Income', 'Salary'], [3, -95000, 'Bills', 'Rent'], [6, -21000 - k * 1300, 'Groceries', 'Market'],
    [11, -9000 - (k % 3) * 2600, 'Transport', 'Fuel'], [16, -14000 - (k % 2) * 5200, 'Dining', 'Dinner'], [21, -18000 - k * 900, 'Groceries', 'Market'], [26, -7000 - (k % 4) * 3100, 'Other', 'Shopping']]
    .map(([day, amount, category, note]) => {
      const d = new Date(today);
      return { userId, walletId: w._id, amount, category, note, date: new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - k, day)).toISOString().slice(0, 10) };
    }));
  await Transaction.insertMany([...recent, ...history]);
  await Goal.create({ userId, name: 'Emergency Fund', target: 500000, saved: 140000, monthly: 20000 });
  await Subscription.create([{ userId, name: 'Streaming', amount: 1599, nextDue: addDays(today, 3), lastUsed: today }, { userId, name: 'Gym', amount: 3500, nextDue: addDays(today, 6), lastUsed: addDays(today, -90) }]);
}
