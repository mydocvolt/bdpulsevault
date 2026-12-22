// Small dependency-free SVG charts. Tap or hover a column to read its values.
import { t, num, locale } from './i18n.js';
const W = 320, H = 150, L = 38, R = 8, T = 10, B = 20;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const money = n => (n / 100).toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const short = n => new Intl.NumberFormat(locale(), { notation: 'compact', maximumFractionDigits: 1 }).format(n / 100);

function scale(values) {
  let lo = Math.min(0, ...values), hi = Math.max(0, ...values);
  if (hi === lo) hi = lo + 100;
  const raw = (hi - lo) / 3, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(x => x * mag).find(x => x >= raw);
  lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  const grid = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step)
    .map(v => `<line class="${v ? 'grid' : 'zero'}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 5}" y="${y(v) + 3}" text-anchor="end">${short(v)}</text>`).join('');
  return { y, grid };
}

function frame(label, body, tips, xs, width, head, rows, at = tips.length - 1) {
  const hits = tips.map((t, i) => `<rect class="hit" tabindex="0" x="${xs(i) - width / 2}" y="${T}" width="${width}" height="${H - T - B}" data-tip="${esc(t)}"><title>${esc(t)}</title></rect>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(label)}">${body}${hits}</svg>
    <p class="readout" aria-live="polite">${esc(tips[at] || '')}</p>
    <details class="numbers"><summary>${t('Show numbers')}</summary><table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></details>`;
}
const xLabels = (labels, x) => labels.map(([i, t]) => `<text x="${x(i)}" y="${H - 5}" text-anchor="middle">${esc(t)}</text>`).join('');
const path = (values, x, y) => values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
export const legend = items => `<div class="legend">${items.map(([c, t]) => `<span><i class="${c}"></i>${t}</span>`).join('')}</div>`;

export function lines({ label, series, names, classes, labels, ticks, marks = {}, at }) {
  const count = labels.length;
  const x = i => L + 4 + i * (W - L - R - 8) / Math.max(1, count - 1);
  const { y, grid } = scale(series.flat());
  const body = grid + series.map((s, k) => {
    if (!s.length) return '';
    const area = k ? '' : `<path class="area" d="${path(s, x, y)}L${x(s.length - 1)},${y(0)}L${x(0)},${y(0)}Z"/>`;
    return `${area}<path class="line ${classes[k]}" d="${path(s, x, y)}"/><circle class="dot ${classes[k]}" cx="${x(s.length - 1)}" cy="${y(s.at(-1))}" r="4"/>`;
  }).join('') + Object.keys(marks).map(i => `<path class="bill" d="M${x(+i)},${y(series[0][i]) - 5}l5,5l-5,5l-5,-5z"/>`).join('') + xLabels(ticks.map(i => [i, labels[i]]), x);
  const value = (s, i) => s[i] === undefined ? '–' : money(s[i]);
  const tips = labels.map((l, i) => `${l}: ${series.map((s, k) => `${names[k]} ${value(s, i)}`).join(', ')}${marks[i] ? `. ${t('Due: {v}', { v: marks[i] })}` : ''}`);
  return frame(label, body, tips, x, (W - L - R) / count, [t('Day'), ...names], labels.map((l, i) => [l, ...series.map(s => value(s, i))]), at);
}

export function bars({ label, months }) {
  const step = (W - L - R) / Math.max(months.length, 4);
  const x = i => L + step * (i + .5);
  const { y, grid } = scale(months.flatMap(m => [m.income, m.expense]));
  const w = Math.min(14, step / 2 - 3);
  const bar = (cx, v, c) => {
    const h = y(0) - y(v), r = Math.min(3, h);
    return h > 0 ? `<path class="${c}" d="M${cx},${y(0)}v${r - h}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}v${h - r}z"/>` : '';
  };
  const body = grid + months.map((m, i) => bar(x(i) - w - 1, m.income, 'fill-a') + bar(x(i) + 1, m.expense, 'fill-b')).join('') + xLabels(months.map((m, i) => [i, m.name]), x);
  const tips = months.map(m => t('{m}: in {a}, out {b}, kept {c}', { m: m.name, a: money(m.income), b: money(m.expense), c: money(m.income - m.expense) }));
  return frame(label, body, tips, x, step, [t('Month'), t('In'), t('Out')], months.map(m => [m.name, money(m.income), money(m.expense)]));
}
