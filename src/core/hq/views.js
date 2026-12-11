// Shared pieces for the head office views: filters, level and recommendation badges, the feed
// item, and two small charts drawn as inline SVG. Color is used for status only.

import { esc, icon } from '../ui.js';
import { hqText, CATEGORIES, chainName, brandName, storeOf } from './model.js';
import { levelLabel } from './signals.js';

/** View state for the head office screens, kept on app.ui so it survives a re-render. */
export function hqUi(ctx) {
  const u = (ctx.ui ||= {});
  return (u.hq ||= { chain: 'all', territory: 'all', cat: 'all', reason: 'all', view: 'all', open: null, qty: {}, feedAll: false });
}

/** Chain and territory filters. Aggregates only: there is no filter by person. */
export function filterBar(ctx, hq) {
  const h = hqText(ctx);
  const u = hqUi(ctx);
  const seg = (k, v, label, extra = '') => `<button class="seg ${u[k] === v ? 'on' : ''}" data-act="hq-set" data-k="${k}" data-v="${esc(v)}" aria-pressed="${u[k] === v}">${esc(label)}${extra}</button>`;
  return `<section class="hq-filters" aria-label="${esc(h('Filters'))}">
    <div class="hq-filter"><span class="eyebrow">${esc(h('{Chain}'))}</span>
      <div class="seg-ctl">${seg('chain', 'all', h('All'))}${hq.chains.map((c) => seg('chain', c.id, c.name)).join('')}</div></div>
    <div class="hq-filter"><span class="eyebrow">${esc(h('Territory'))}</span>
      <div class="seg-ctl">${seg('territory', 'all', h('All'))}${hq.territories.map((tr) => seg('territory', tr.id, tr.name, tr.rep ? ` <small class="muted">${esc(h('(sample route)'))}</small>` : '')).join('')}</div></div>
  </section>`;
}

const LEVEL_TONE = { out: ['bad', 'x'], low: ['warn', 'down'], ok: ['', 'check'], full: ['warn', 'box'] };
/** A stock level as icon + text, with status color only for out, low and full. */
export function levelBadge(ctx, level, where) {
  const h = hqText(ctx);
  const [tone, ic] = LEVEL_TONE[level] || ['', 'check'];
  return `<span class="lvl ${tone}">${icon(ic, 14)}<span>${where ? `${esc(h(where))}: ` : ''}${esc(h(levelLabel(level)))}</span></span>`;
}

/** The recommendation for a push as icon + text. */
export function recBadge(ctx, r) {
  const h = hqText(ctx);
  if (r.action === 'push') return `<span class="rec good">${icon('check', 14)}<span>${esc(h('Push as planned'))}</span></span>`;
  if (r.action === 'reduce') return `<span class="rec warn">${icon('down', 14)}<span>${esc(h(r.cut === 1 ? 'Reduce by 1 {unit}' : 'Reduce by {n} {units}', { n: r.cut }))}</span></span>`;
  return `<span class="rec bad">${icon('stop', 14)}<span>${esc(h('Hold, {account} cannot absorb'))}</span></span>`;
}

/** Who reported a signal. Under works council rules (Germany, France, or the mode switched on) it reads as the team. */
export function reporterLabel(ctx, name, territory) {
  const h = hqText(ctx);
  const masked = ['DE', 'FR'].includes(ctx.country.id) || !!ctx.app?.worksCouncilMode;
  if (masked || !name) return h('{Rep} team, {territory}', { territory });
  return h('Reported by {name}', { name });
}

export function signalText(ctx, hq, s) {
  const h = hqText(ctx);
  const vars = { ...(s.vars || {}), brand: s.brand === 'all' ? h('all brands') : brandName(hq, s.brand) };
  if (vars.level) vars.level = h(levelLabel(vars.level));
  return h(s.text, vars);
}

const CAT_ICON = { refused: 'flag', backfull: 'box', alloc: 'down', price: 'flag', competitor: 'target', out: 'x', level: 'check' };
export const categoryLabel = (ctx, cat) => hqText(ctx)(CATEGORIES[cat] || 'Stock level');

/** One field signal: category, what was seen, where, when, and who reported it. */
export function signalItem(ctx, hq, s) {
  const h = hqText(ctx);
  const st = storeOf(hq, s.storeId);
  const days = Math.max(0, Math.round((hq.today - s.date) / 86400000));
  return `<li class="voice${s.source === 'live' ? ' live' : ''}" data-cat="${s.category}">
    <span class="voice-cat">${icon(CAT_ICON[s.category] || 'note', 16)}<span>${esc(categoryLabel(ctx, s.category))}</span></span>
    <div class="voice-main"><b>${esc(signalText(ctx, hq, s))}</b>
      <small class="muted">${esc([st?.name, chainName(hq, s.chain), s.territory].filter(Boolean).join(' · '))}</small>
      <small class="muted">${esc(s.brand === 'all' ? h('All brands') : brandName(hq, s.brand))} · ${esc(s.source === 'live' ? h('Just now, from a {visit}') : ctx.fmt.dateShort(s.date))}${days && s.source !== 'live' ? ` (${esc(ctx.fmt.daysAgo(days))})` : ''} · ${esc(reporterLabel(ctx, s.reporter, s.territory))}</small>
    </div>
    ${s.source === 'live' ? `<span class="pill accent">${esc(h('New'))}</span>` : ''}
  </li>`;
}

/**
 * Line chart of weekly values. series: [{ name, values, style: 'solid' | 'dash' }].
 * Drawn in ink and accent only. A table with the same numbers sits under it for screen readers.
 */
export function lineChart(ctx, labels, series, { title, unit } = {}) {
  const W = 600; const H = 160;
  const all = series.flatMap((s) => s.values);
  const lo = Math.max(0, Math.floor(Math.min(...all) * 0.9));
  const max = Math.max(lo + 1, ...all) * 1.04;
  const x = (i) => (i * W) / Math.max(1, labels.length - 1);
  const yPct = (v) => 100 * (1 - (v - lo) / Math.max(1, max - lo));
  const ticks = [max, (lo + max) / 2, lo];
  const path = (vals) => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${((yPct(v) / 100) * H).toFixed(1)}`).join(' ');
  const cls = ['ln-a', 'ln-b', 'ln-c'];
  return `<figure class="chart" role="group" aria-label="${esc(title || '')}">
    <div class="chart-plot">
      <div class="chart-y" aria-hidden="true">${ticks.map((v) => `<span style="top:${yPct(v).toFixed(1)}%">${esc(ctx.fmt.number(Math.round(v)))}</span>`).join('')}</div>
      <div class="chart-area">
        ${ticks.map((v) => `<i class="chart-grid" style="top:${yPct(v).toFixed(1)}%"></i>`).join('')}
        <svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="${esc(title || '')}" preserveAspectRatio="none">
          ${series.map((s, k) => `<path d="${path(s.values)}" class="${cls[k]}${s.style === 'dash' ? ' dash' : ''}" fill="none" vector-effect="non-scaling-stroke"/>`).join('')}
        </svg>
      </div>
      <div class="chart-x" aria-hidden="true">${labels.map((lb, i) => `<span style="left:${((i / Math.max(1, labels.length - 1)) * 100).toFixed(1)}%">${i % 2 === 1 || labels.length <= 5 ? esc(lb) : ''}</span>`).join('')}</div>
    </div>
    <figcaption class="legend">${series.map((s, k) => `<span class="lg ${cls[k]}${s.style === 'dash' ? ' dash' : ''}"><i></i>${esc(s.name)}</span>`).join('')}${unit ? `<span class="muted small">${esc(unit)}</span>` : ''}</figcaption>
    <details class="peek-table"><summary>${esc(ctx.t('Show the numbers'))}</summary>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>${esc(ctx.t('Week of'))}</th>${series.map((s) => `<th class="hq-num">${esc(s.name)}</th>`).join('')}</tr></thead>
      <tbody>${labels.map((lb, i) => `<tr><td>${esc(lb)}</td>${series.map((s) => `<td class="hq-num tnum">${esc(ctx.fmt.number(s.values[i]))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>
  </figure>`;
}

/** Horizontal bars for counts by label. */
export function barList(ctx, rows) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return `<ul class="hbars">${rows.map((r) => `<li><span class="hb-label">${esc(r.label)}</span><span class="hb-track"><span style="width:${((r.value / max) * 100).toFixed(1)}%"></span></span><b class="tnum">${esc(ctx.fmt.number(r.value))}</b></li>`).join('')}</ul>`;
}

/** Eight weekly fill rates as small bars, with the 80% line. Weeks under 80% are marked. */
export function fillSpark(ctx, loc) {
  return `<span class="fspark" role="img" aria-label="${esc(ctx.t('Weekly fill rate, last eight weeks'))}">${loc.weeks.map((w) => {
    const r = Math.min(1.2, w.received / Math.max(1, w.ordered));
    return `<i class="${r < 0.8 ? 'low' : ''}" style="height:${Math.round(Math.min(1, r) * 100)}%" title="${Math.round(r * 100)}%"></i>`;
  }).join('')}<b></b></span>`;
}

export const pctTxt = (ctx, x) => ctx.fmt.pct(Math.round(x * 100));

export const hqActions = {
  'hq-set': ({ ctx, data }) => {
    const u = hqUi(ctx);
    const v = data.v === 'true' ? true : data.v === 'false' ? false : data.v;
    u[data.k] = u[data.k] === v && typeof v !== 'boolean' && data.k !== 'chain' && data.k !== 'territory' && data.k !== 'view' ? 'all' : v;
  },
  'hq-open': ({ ctx, data }) => { const u = hqUi(ctx); u.open = u.open === data.id ? null : data.id; },
  'hq-go': ({ ctx, data, api }) => { const u = hqUi(ctx); if (data.k) u[data.k] = data.v; api.navigate(data.to); return 'nav'; },
};
