import { Wallet, Transaction, Goal, Subscription } from './db.js';
import { addDays } from './finance.js';
export async function sample(userId) {
  const today = new Date().toISOString().slice(0, 10);
  const [w] = await Wallet.create([{ userId, name: 'Checking', opening: 185000 }, { userId, name: 'Cash', type: 'cash', opening: 12000 }]);
  const rows = [[320000, 'Income', 'Salary', 9], [-95000, 'Bills', 'Rent', 8], [-6420, 'Groceries', 'Market', 5], [-1200, 'Dining', 'Coffee', 2], [-3800, 'Transport', 'Fuel', 1], [-4500, 'Dining', 'Dinner', 0]];
  await Transaction.insertMany(rows.map(([amount, category, note, ago]) => ({ userId, walletId: w._id, amount, category, note, date: addDays(today, -ago) })));
  await Goal.create({ userId, name: 'Emergency Fund', target: 500000, saved: 140000, monthly: 20000 });
  await Subscription.create([{ userId, name: 'Streaming', amount: 1599, nextDue: addDays(today, 3), lastUsed: today }, { userId, name: 'Gym', amount: 3500, nextDue: addDays(today, 6), lastUsed: addDays(today, -90) }]);
}
