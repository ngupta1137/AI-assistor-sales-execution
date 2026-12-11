// Ordered vs fulfilled: what reps ordered, what shipped, what arrived, and why it differs.
// Marks the stores where a head office top-off followed a supply shortfall rather than low ordering.

import { esc, icon } from '../ui.js';
import { hasHq, hqFor, hqText, scope, fillFor, topoffCause, chainName, varianceLabel } from '../hq/model.js';
import { hqUi, filterBar, fillSpark, barList, pctTxt, hqActions } from '../hq/views.js';
import { notInPack } from './hq.js';

export function render(ctx) {
  if (!hasHq(ctx.industry)) return notInPack(ctx);
  const h = hqText(ctx);
  const { fmt } = ctx;
  const hq = hqFor(ctx);
  const u = hqUi(ctx);
  const sc = scope(hq, u);
  const rows = sc.stores.map((s) => ({ s, f: fillFor(s, 8), c: topoffCause(hq, s) }));
  const view = ['supply', 'ordering'].includes(u.view) ? u.view : 'all';
  const list = rows.filter((x) => view === 'all' || x.c?.kind === view)
    .sort((a, b) => (!!b.c - !!a.c) || (b.c?.kind === 'supply') - (a.c?.kind === 'supply') || a.f.rate - b.f.rate);

  const byChain = hq.chains.filter((c) => u.chain === 'all' || c.id === u.chain).map((c) => {
    const rs = rows.filter((x) => x.s.chain === c.id);
    const sum = (k) => rs.reduce((a, x) => a + x.f[k], 0);
    const reasons = {};
    for (const x of rs) for (const w of x.s.weeks) if (w.reason) reasons[w.reason] = (reasons[w.reason] || 0) + (w.ordered - (w.shipped - w.late));
    const top = Object.entries(reasons).sort((a, b) => b[1] - a[1])[0]?.[0];
    return { c, ordered: sum('ordered'), shipped: sum('shipped'), received: sum('received'), top };
  });
  const reasons = {};
  for (const x of rows) for (const w of x.s.weeks) if (w.reason) reasons[w.reason] = (reasons[w.reason] || 0) + (w.ordered - (w.shipped - w.late));
  const supply = rows.filter((x) => x.c?.kind === 'supply').length;
  const ordering = rows.filter((x) => x.c?.kind === 'ordering').length;
  const chip = (v, label) => `<button class="chip ${view === v ? 'on' : ''}" data-act="hq-set" data-k="view" data-v="${v}" aria-pressed="${view === v}">${esc(label)}</button>`;
  const flag = (c) => (!c ? '' : c.kind === 'supply'
    ? `<span class="rec warn">${icon('flag', 14)}<span>${esc(h('Top-off after supply shortfall'))}</span></span>`
    : c.kind === 'ordering'
      ? `<span class="rec">${icon('note', 14)}<span>${esc(h('Top-off after {orders} below sales'))}</span></span>`
      : `<span class="rec">${icon('note', 14)}<span>${esc(h('Top-off'))}</span></span>`);

  return `
  <section class="screen-head">
    <span class="eyebrow">${esc(h('Head office · sample data'))}</span>
    <h1>${esc(h('Ordered vs fulfilled'))}</h1>
    <p class="muted">${esc(h('What {reps} ordered, what shipped and what arrived over the last 8 weeks, with the reason for each gap.'))}</p>
  </section>
  ${filterBar(ctx, hq)}
  <section class="card" id="fill-chains">
    <h2>${esc(h('By {chain}'))}</h2>
    <div class="tbl-wrap"><table class="tbl fill-tbl stack">
      <thead><tr><th>${esc(h('{Chain}'))}</th><th class="hq-num">${esc(h('Ordered'))}</th><th class="hq-num">${esc(h('Shipped'))}</th><th class="hq-num">${esc(h('Received'))}</th><th class="hq-num">${esc(h('Fill'))}</th><th>${esc(h('Main gap'))}</th></tr></thead>
      <tbody>${byChain.map((r) => `<tr><td class="lead">${esc(r.c.name)}</td><td class="hq-num tnum" data-l="${esc(h('Ordered'))}">${esc(fmt.number(r.ordered))}</td><td class="hq-num tnum" data-l="${esc(h('Shipped'))}">${esc(fmt.number(r.shipped))}</td><td class="hq-num tnum" data-l="${esc(h('Received'))}">${esc(fmt.number(r.received))}</td><td class="hq-num tnum" data-l="${esc(h('Fill'))}">${esc(pctTxt(ctx, r.ordered ? r.received / r.ordered : 1))}</td><td data-l="${esc(h('Main gap'))}">${esc(r.top ? varianceLabel(hq, r.top) : h('None'))}</td></tr>`).join('')}</tbody>
    </table></div>
    <details class="peek"><summary>${esc(h('{Units} short, by reason'))}</summary>${barList(ctx, Object.entries(reasons).map(([k, v]) => ({ label: varianceLabel(hq, k), value: v })).sort((a, b) => b.value - a.value))}</details>
  </section>

  <section class="card" id="fill-list">
    <div class="row-between"><h2>${esc(h('By {account}'))}</h2><span class="muted small">${esc(h('{n} shown', { n: list.length }))}</span></div>
    <p class="small muted">${esc(h('{s} top-offs followed a supply shortfall: fill under 80% for two weeks or more while {orders} were at or above sales. {o} followed {orders} below sales.', { s: supply, o: ordering }))}</p>
    <div class="chip-bar" role="toolbar" aria-label="${esc(h('Show'))}">${chip('all', h('All'))}${chip('supply', h('Top-off after supply shortfall'))}${chip('ordering', h('Top-off after {orders} below sales'))}</div>
    <div class="tbl-wrap"><table class="tbl fill-tbl stack">
      <thead><tr><th>${esc(h('{Account}'))}</th><th class="hq-num">${esc(h('Ordered'))}</th><th class="hq-num">${esc(h('Shipped'))}</th><th class="hq-num">${esc(h('Received'))}</th><th class="hq-num">${esc(h('Gap'))}</th><th>${esc(h('Reason'))}</th><th>${esc(h('8 weeks'))}</th></tr></thead>
      <tbody>${list.map(({ s, f, c }) => `<tr class="${c?.kind === 'supply' ? 'hl' : ''}" data-store="${s.id}">
        <td class="lead"><b>${esc(s.name)}</b><br><small class="muted">${esc(`${chainName(hq, s.chain)} · ${s.territory}`)}</small>${c ? `<br>${flag(c)}` : ''}</td>
        <td class="hq-num tnum" data-l="${esc(h('Ordered'))}">${esc(fmt.number(f.ordered))}</td><td class="hq-num tnum" data-l="${esc(h('Shipped'))}">${esc(fmt.number(f.shipped))}</td><td class="hq-num tnum" data-l="${esc(h('Received'))}">${esc(fmt.number(f.received))}</td>
        <td class="hq-num tnum" data-l="${esc(h('Gap'))}">${esc(fmt.number(f.received - f.ordered))}</td>
        <td data-l="${esc(h('Reason'))}">${esc(f.reason ? varianceLabel(hq, f.reason) : h('None'))}${f.late ? `<br><small class="muted">${esc(h('{n} late backorder', { n: fmt.number(f.late) }))}</small>` : ''}</td>
        <td data-l="${esc(h('8 weeks'))}">${fillSpark(ctx, s)}</td></tr>`).join('')}</tbody>
    </table></div>
  </section>
  <p class="foot-note">${esc(h('Sample data. Shipped and received come from the order system in a pilot. A gap here is a supply question, not a {rep} question.'))}</p>`;
}

export const actions = hqActions;
