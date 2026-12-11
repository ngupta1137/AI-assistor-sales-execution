// HQ view: ground truth from the field, rolled up by chain and territory, so head office stops
// pushing stock blind. Aggregates only: no ranking of people, no per-person counts.

import { esc, icon } from '../ui.js';
import { hasHq, hqFor, hqText, scope, kpis, weekly, recommend, topoffCause, chainName, varianceLabel } from '../hq/model.js';
import { hqUi, filterBar, signalItem, lineChart, barList, pctTxt, categoryLabel, hqActions } from '../hq/views.js';

export function notInPack(ctx) {
  return `<section class="screen-head"><h1>${esc(ctx.t('Head office view'))}</h1></section>
    <div class="empty">${esc(ctx.t('This industry does not sell through chains, so the head office view is off here. It is on for consumer goods and electronics.'))}</div>`;
}

export function render(ctx) {
  if (!hasHq(ctx.industry)) return notInPack(ctx);
  const h = hqText(ctx);
  const { fmt } = ctx;
  const hq = hqFor(ctx);
  const u = hqUi(ctx);
  const sc = scope(hq, u);
  const k = kpis(hq, sc, ctx.data.seedKey);
  const wk = weekly(hq, sc);
  const recs = sc.pushes.map((p) => ({ p, r: recommend(hq, p) }));
  const conflicts = recs.filter((x) => x.r.conflict);
  const atRisk = recs.reduce((a, x) => a + x.r.risk, 0);
  const causes = sc.stores.map((s) => topoffCause(hq, s)).filter(Boolean);
  const supply = causes.filter((c) => c.kind === 'supply').length;
  const ordering = causes.filter((c) => c.kind === 'ordering').length;
  const shortBy = {};
  for (const s of sc.stores) for (const w of s.weeks) if (w.reason) shortBy[w.reason] = (shortBy[w.reason] || 0) + (w.ordered - (w.shipped - w.late));
  const shortUnits = Object.values(shortBy).reduce((a, b) => a + b, 0);
  const topReason = Object.entries(shortBy).sort((a, b) => b[1] - a[1])[0]?.[0];

  const card = (id, label, value, sub, tone = '') => `<div class="hq-kpi${tone ? ` ${tone}` : ''}" id="kpi-${id}"><small>${esc(label)}</small><b class="tnum">${esc(value)}</b>${sub ? `<span class="muted small">${esc(sub)}</span>` : ''}</div>`;

  // Field voice: filter by category; newest first; live captures from the visit on top.
  const cats = ['all', 'backfull', 'refused', 'alloc', 'out', 'price', 'competitor', 'level'].filter((c) => c === 'all' || sc.signals.some((s) => s.category === c));
  const feed = sc.signals.filter((s) => u.cat === 'all' || s.category === u.cat).sort((a, b) => (b.source === 'live') - (a.source === 'live') || b.date - a.date);
  const shown = u.feedAll ? feed : feed.slice(0, 8);
  const catCounts = cats.filter((c) => c !== 'all').map((c) => ({ label: categoryLabel(ctx, c), value: sc.signals.filter((s) => s.category === c).length }));

  const labels = wk.map((w) => fmt.dateShort(w.start));
  const scopeName = [u.chain === 'all' ? h('All {chains}') : chainName(hq, u.chain), u.territory === 'all' ? h('all territories') : u.territory].join(' · ');

  return `
  <section class="screen-head">
    <span class="eyebrow">${esc(h('Head office · sample data'))}</span>
    <h1>${esc(h('What the field sees'))}</h1>
    <p class="muted">${esc(h('Ground truth from {visits}, rolled up by {chain} and territory. Check it before a {push} ships.'))}</p>
  </section>
  ${filterBar(ctx, hq)}
  <p class="small muted" id="hq-scope">${esc(scopeName)} · ${esc(h('{n} {accounts}', { n: k.count }))}</p>

  <section class="hq-kpis" aria-label="${esc(h('Headline measures'))}">
    ${card('visits', h('{Visits} done vs planned'), `${fmt.number(k.done)} / ${fmt.number(k.planned)}`, h('This month'))}
    ${card('coverage', h('Coverage'), pctTxt(ctx, k.coverage), h('{Accounts} visited at least once'))}
    ${card('ordered', h('{Units} ordered by {reps}'), fmt.number(k.ordered), h('Last 4 weeks'))}
    ${card('received', h('{Units} fulfilled'), fmt.number(k.received), h('Received at the {account}'))}
    ${card('fill', h('Fulfillment rate'), pctTxt(ctx, k.fillRate), h('Received / ordered'), k.fillRate < 0.9 ? 'warn' : '')}
    ${card('oos', h('Out on the {front}'), pctTxt(ctx, k.oosRate), h('Brand and {account} pairs'), k.oosRate > 0.05 ? 'warn' : '')}
    ${card('pushed', h('{Push} {units} this month'), fmt.number(k.pushed), h('{n} {pushes}', { n: k.pushCount }))}
  </section>

  <section class="card hq-story" id="hq-story">
    <h2>${esc(h('What this means for {pushes}'))}</h2>
    <ul class="hq-points">
      <li>${icon('stop', 16)}<span><b>${esc(h('{n} {pushes} go into a {back} a {rep} marked full', { n: conflicts.length }))}</b> ${esc(h('Estimated return or markdown risk: {v}.', { v: fmt.moneyShort(atRisk) }))}</span>
        <a href="#/nas" data-act="hq-go" data-to="#/nas" data-k="view" data-v="conflicts">${esc(h('Review'))}</a></li>
      <li>${icon('down', 16)}<span><b>${esc(h('{n} top-offs followed a supply shortfall', { n: supply }))}</b> ${esc(h('{Reps} ordered at or above sales; the {units} did not arrive. {m} followed {orders} below sales.', { m: ordering }))}</span>
        <a href="#/fill" data-act="hq-go" data-to="#/fill" data-k="view" data-v="supply">${esc(h('See where'))}</a></li>
      <li>${icon('sync', 16)}<span><b>${esc(h('{n} {units} short over 8 weeks', { n: fmt.number(shortUnits) }))}</b> ${topReason ? esc(h('Main cause: {r}.', { r: varianceLabel(hq, topReason) })) : ''}</span>
        <a href="#/fill">${esc(h('Open'))}</a></li>
    </ul>
  </section>

  <section class="card" id="hq-trend">
    <h2>${esc(h('Ordered vs received, by week'))}</h2>
    ${lineChart(ctx, labels, [{ name: h('Ordered by {reps}'), values: wk.map((w) => w.ordered) }, { name: h('Received'), values: wk.map((w) => w.received), style: 'dash' }], { title: h('Ordered vs received, by week'), unit: h('{Units}') })}
  </section>

  <section class="card" id="field-voice">
    <div class="row-between"><h2>${esc(h('Field voice'))}</h2><span class="muted small">${esc(h('{n} signals', { n: feed.length }))}</span></div>
    <p class="small muted">${esc(h('One-tap signals from {visits}. Shown by {account}, not scored by person.'))}</p>
    <div class="chip-bar" role="toolbar" aria-label="${esc(h('Signal type'))}">${cats.map((c) => `<button class="chip ${u.cat === c ? 'on' : ''}" data-act="hq-set" data-k="cat" data-v="${c}" aria-pressed="${u.cat === c}">${esc(c === 'all' ? h('All') : categoryLabel(ctx, c))}</button>`).join('')}</div>
    <ul class="voice-list">${shown.map((s) => signalItem(ctx, hq, s)).join('') || `<li class="empty">${esc(h('No signals in this view.'))}</li>`}</ul>
    ${feed.length > shown.length ? `<button class="btn secondary block" data-act="hq-set" data-k="feedAll" data-v="true">${esc(h('Show all {n}', { n: feed.length }))}</button>` : ''}
    <details class="peek"><summary>${esc(h('Signals by type'))}</summary>${barList(ctx, catCounts)}</details>
  </section>
  <p class="foot-note">${esc(h('Sample data. Counts are by {account}, {chain} and territory. There is no ranking of {reps}.'))}</p>`;
}

export const actions = hqActions;
