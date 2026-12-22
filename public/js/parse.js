const rules = { Dining: /coffee|lunch|dinner|restaurant|cafe/, Groceries: /grocer|market|supermarket/, Transport: /uber|taxi|fuel|bus|train/, Bills: /rent|electric|internet|phone/, Income: /salary|paycheck|refund/ };
export const categorize = text => Object.keys(rules).find(k => rules[k].test(text.toLowerCase())) || 'Other';
export function quickParse(text) {
  const m = text.match(/\d+(?:[.,]\d{1,2})?(?!\d)/);
  if (!m || /\d[.,]\d{3}/.test(text)) return null;
  const note = text.replace(m[0], '').replace(/\b(spent|paid|received|got|on|for)\b|[$€£]/gi, '').trim();
  const category = categorize(text);
  const sign = category === 'Income' || /\b(received|got)\b/i.test(text) ? 1 : -1;
  return { amount: sign * Math.round(+m[0].replace(',', '.') * 100), note, category: sign > 0 ? 'Income' : category };
}
