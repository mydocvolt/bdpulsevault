// English text is the key; only Bangla needs a dictionary.
const bn = {
 "Theme": "থিম",
 "Sign in": "সাইন ইন",
 "Email": "ইমেইল",
 "Password (8+ characters)": "পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)",
 "Create account": "অ্যাকাউন্ট খুলুন",
 "Try the demo": "ডেমো দেখুন",
 "Add income": "আয় যোগ করুন",
 "Add expense": "খরচ যোগ করুন",
 "Edit entry": "হিসাব সংশোধন",
 "Expense": "খরচ",
 "Income": "আয়",
 "Amount": "টাকার পরিমাণ",
 "Category": "খাত",
 "Note (optional)": "নোট (ঐচ্ছিক)",
 "Wallet": "ওয়ালেট",
 "Date": "তারিখ",
 "Save": "সংরক্ষণ",
 "Save and add another": "সংরক্ষণ করে আরেকটি যোগ",
 "Cancel": "বাতিল",
 "Saved": "সংরক্ষিত হয়েছে",
 "Enter an amount above zero, such as 500": "শূন্যের বেশি পরিমাণ লিখুন, যেমন ৫০০",
 "Saved offline. It will sync when you reconnect.": "অফলাইনে রাখা হয়েছে। ইন্টারনেট এলে জমা হবে।",
 "Salary": "বেতন",
 "Business": "ব্যবসা",
 "Gift": "উপহার",
 "Groceries": "বাজার",
 "Dining": "খাওয়া-দাওয়া",
 "Transport": "যাতায়াত",
 "Bills": "বিল ও ভাড়া",
 "Shopping": "কেনাকাটা",
 "Health": "স্বাস্থ্য",
 "Education": "শিক্ষা",
 "Family": "পরিবার",
 "Other": "অন্যান্য",
 "Savings": "সঞ্চয়",
 "Money coach": "টাকার পরামর্শক",
 "What's safe to spend today?": "আজ কত খরচ করা নিরাপদ?",
 "Question": "প্রশ্ন",
 "Ask": "জিজ্ঞেস করুন",
 "Add a vault, bill or wallet": "সঞ্চয় লক্ষ্য, বিল বা ওয়ালেট যোগ করুন",
 "Type": "ধরন",
 "Vault (amount = target)": "সঞ্চয় লক্ষ্য (পরিমাণ = লক্ষ্য)",
 "Monthly bill": "মাসিক বিল",
 "Wallet (opening balance)": "ওয়ালেট (শুরুর টাকা)",
 "Name": "নাম",
 "Bill due date": "বিল দেওয়ার তারিখ",
 "Add": "যোগ করুন",
 "Customize dashboard": "ড্যাশবোর্ড সাজান",
 "Privacy and security": "গোপনীয়তা ও নিরাপত্তা",
 "Your records are stored in this app’s MongoDB database and scoped to your account. Entries made offline wait in this browser until they sync. Demo accounts expire after a day.": "আপনার তথ্য এই অ্যাপের MongoDB ডাটাবেসে শুধু আপনার অ্যাকাউন্টের অধীনে থাকে। অফলাইনের হিসাব জমা না হওয়া পর্যন্ত এই ব্রাউজারে থাকে। ডেমো অ্যাকাউন্ট এক দিন পর মুছে যায়।",
 "Export CSV": "CSV ডাউনলোড",
 "Export JSON": "JSON ডাউনলোড",
 "Sign out": "সাইন আউট",
 "Delete account": "অ্যাকাউন্ট মুছুন",
 "Overview": "সারসংক্ষেপ",
 "Coach": "পরামর্শ",
 "Manage": "পরিচালনা",
 "Add transaction": "হিসাব যোগ করুন",
 "Balance forecast, next 30 days": "আগামী ৩০ দিনের ব্যালেন্স পূর্বাভাস",
 "Spending pace": "খরচের গতি",
 "Where the money went": "টাকা কোথায় গেল",
 "Income and spending": "আয় ও খরচ",
 "Net worth trend": "মোট সম্পদের ধারা",
 "Savings vaults": "সঞ্চয় লক্ষ্য",
 "Subscriptions": "নিয়মিত বিল",
 "Wallets": "ওয়ালেট",
 "Recent activity": "সাম্প্রতিক হিসাব",
 "Goes below zero.": "শূন্যের নিচে নেমে যাবে।",
 "Lowest point {v} on {d}. Future income is not counted.": "সর্বনিম্ন {v}, {d} তারিখে। ভবিষ্যতের আয় ধরা হয়নি।",
 "Projected spendable balance": "খরচযোগ্য ব্যালেন্সের পূর্বাভাস",
 "Balance": "ব্যালেন্স",
 "Bill due": "বিল বাকি",
 "No spending recorded last month to compare with.": "তুলনা করার মতো গত মাসের কোনো খরচ নেই।",
 "{v} more than by this day last month.": "গত মাসের এই দিনের চেয়ে {v} বেশি।",
 "{v} less than by this day last month.": "গত মাসের এই দিনের চেয়ে {v} কম।",
 "Cumulative spending, this month and last month": "এই মাস ও গত মাসের মোট খরচ",
 "This month": "এই মাস",
 "Last month": "গত মাস",
 "Day": "দিন",
 "Day {d}": "দিন {d}",
 "Same as last month": "গত মাসের সমান",
 "{v} vs last month": "গত মাসের তুলনায় {v}",
 "Nothing by this day last month": "গত মাসে এই দিন পর্যন্ত কিছু ছিল না",
 "{p}% of spending.": "মোট খরচের {p}%।",
 "Add an expense to see where money goes.": "টাকা কোথায় যায় দেখতে একটি খরচ যোগ করুন।",
 "Income and spending by month": "মাসভিত্তিক আয় ও খরচ",
 "Spending": "খরচ",
 "This chart appears once you have two months of records.": "দুই মাসের হিসাব থাকলে এই চার্ট দেখা যাবে।",
 "Net worth at the end of each month": "প্রতি মাস শেষে মোট সম্পদ",
 "Net worth": "মোট সম্পদ",
 "{a} of {b}": "{b} এর মধ্যে {a}",
 "What if monthly contribution": "মাসে কত জমাবেন",
 "{v}/month reaches it in {n} months": "মাসে {v} জমালে {n} মাসে লক্ষ্য পূরণ",
 "Deposit": "জমা দিন",
 "Deposit amount": "জমার পরিমাণ",
 "Due {d}": "শেষ তারিখ {d}",
 "Unused 60+ days": "৬০ দিনের বেশি অব্যবহৃত",
 "Remove": "সরান",
 "Delete": "মুছুন",
 "Edit": "সংশোধন",
 "Show more": "আরও দেখুন",
 "Delete this item?": "এটি মুছে ফেলবেন?",
 "Permanently delete your account and all data?": "অ্যাকাউন্ট ও সব তথ্য চিরতরে মুছবেন?",
 "Safe to spend today": "আজ নিরাপদে খরচ করতে পারেন",
 "Day {d} of {n}. {b} in bills and {c} for savings are set aside.": "{n} দিনের মধ্যে {d}তম দিন। বিলের {b} ও সঞ্চয়ের {c} আলাদা রাখা হয়েছে।",
 "All wallets and vaults": "সব ওয়ালেট ও সঞ্চয়",
 "Saved this month": "এই মাসে সঞ্চয়",
 "{a} of {b} income": "{b} আয়ের মধ্যে {a}",
 "Spent this month": "এই মাসে খরচ",
 "{v} a day on average": "দিনে গড়ে {v}",
 "Top goal": "প্রধান লক্ষ্য",
 "None": "নেই",
 "Create a vault below": "নিচে একটি লক্ষ্য তৈরি করুন",
 "Move up": "উপরে নিন",
 "Show numbers": "সংখ্যা দেখুন",
 "Due: {v}": "বিল: {v}",
 "Month": "মাস",
 "In": "আয়",
 "Out": "খরচ",
 "{m}: in {a}, out {b}, kept {c}": "{m}: আয় {a}, খরচ {b}, বাকি {c}",
 "Request failed": "অনুরোধ ব্যর্থ",
 "Server error": "সার্ভারে সমস্যা",
 "Please sign in": "সাইন ইন করুন",
 "Wrong email or password": "ইমেইল বা পাসওয়ার্ড ভুল",
 "Already exists": "আগে থেকেই আছে",
 "Enter a valid email and a password of 8 to 72 characters": "সঠিক ইমেইল ও ৮ থেকে ৭২ অক্ষরের পাসওয়ার্ড দিন",
 "Too many requests. Try again in a minute.": "অনেক বেশি অনুরোধ। এক মিনিট পর চেষ্টা করুন।"
};
export let lang = 'en';
try { lang = localStorage.getItem('pv-lang') || 'en'; } catch {}
export const locale = () => lang === 'bn' ? 'bn-BD' : 'en';
export const t = (key, vars = {}) => ((lang === 'bn' && bn[key]) || key).replace(/\{(\w)\}/g, (all, k) => vars[k] ?? all);
export const num = (n, options) => Number(n).toLocaleString(locale(), options);
// Translate the fixed parts of the page, marked with data-i18n.
export function apply() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.dataset.i18n ||= el.textContent.trim();
    el.textContent = t(el.dataset.i18n);
  });
  for (const attr of ['placeholder', 'aria-label']) document.querySelectorAll(`[${attr}]`).forEach(el => {
    const store = `data-en-${attr}`;
    if (!el.hasAttribute(store)) el.setAttribute(store, el.getAttribute(attr));
    el.setAttribute(attr, t(el.getAttribute(store)));
  });
}
export function setLang(next) {
  lang = next;
  try { localStorage.setItem('pv-lang', next); } catch {}
  apply();
}
// Accepts Bangla digits and thousands commas. Returns cents, or null.
export function toCents(text) {
  const plain = String(text).replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d)).replace(/[,\s৳]/g, '');
  const cents = /^\d+(\.\d{1,2})?$/.test(plain) ? Math.round(plain * 100) : 0;
  return cents > 0 && cents <= 1e11 ? cents : null;
}
