// Stop brief: who do I see, what bugs them, where the sale stands, what to say. Opens from the stop.
// The full governed review of every suggestion (approve, adjust, override) stays one tap away at #/brief.

import { esc, icon } from '../ui.js';
import { signals } from '../execution/model.js';
import { wording } from '../wording.js';
import {
  todayStops, contactWindow, topTasks, otherTasks, taskLabel, talkFor, dealFor, repOf, repState, supplyTag, firstName, lowerFirst, fileTrend,
} from '../rep/insights.js';

export function render(ctx, [accountId]) {
  const { t, fmt, data, m, industry } = ctx;
  const a = data.byId[accountId] || data.byId[data.planned[0].accountId];
  const stops = todayStops(ctx);
  const idx = stops.findIndex((s) => s.accountId === a.id);
  const stop = stops[idx];
  const w = contactWindow(ctx, a);
  const c = w.contact;
  const sg = signals(ctx)[a.id];
  const R = repOf(industry);
  const W = wording(industry);
  const top = topTasks(ctx, a.id);
  const lead = top.find((x) => x.offeringId && dealFor(ctx, a.id, x.offeringId)) || null;
  const deal = lead ? dealFor(ctx, a.id, lead.offeringId) : null;
  const others = otherTasks(ctx, a.id);
  const bought = a.orderHistory.filter((o) => o.daysAgo <= 28).reduce((s, o) => s + o.total, 0);
  const lastDays = m.lastVisitDays(a.id);
  const lastDate = new Date(fmt.today.getTime() - lastDays * 864e5);
  const last = a.history[0];
  const tag = a.fromImport ? '' : supplyTag(ctx);
  const imp = !!a.fromImport;
  const directions = imp && a.geoEstimated ? `geo:0,0?q=${encodeURIComponent(a.address || a.name)}` : `geo:${a.geo.lat.toFixed(5)},${a.geo.lng.toFixed(5)}`;
  const other = c.preference ? t(c.preference) : '';
  const phone = (c.phone || '').replace(/[^\d+]/g, '');
  const pendingAll = m.counts(a.id).pending;
  const done = m.visitDone(a.id);

  const stepper = deal ? `<section class="card" id="where-sale">
    <div class="section-head"><h2>${esc(t('{product}: where the sale is', { product: deal.offering.name }))}</h2><span class="money tnum muted">${esc(fmt.moneyShort(deal.value))}</span></div>
    <ol class="stage-bar">${R.stages.slice(1).map((s, i) => `<li class="${i + 1 <= deal.stage ? 'past' : i + 1 === deal.stage + 1 ? 'now' : ''}"><span></span><small>${esc(t(s))}${i + 1 === deal.stage + 1 ? ` <b>${esc(t('(today)'))}</b>` : ''}</small></li>`).join('')}</ol>
    ${deal.blocker ? `<p class="small"><b>${esc(t('What stopped it last time:'))}</b> ${esc(lowerFirst(t(deal.blocker, { Contact: firstName(c.name) })))}.</p>` : ''}
  </section>` : '';

  return `
  <a class="back" href="#/today">${icon('back', 18)} ${esc(t('Today'))}</a>
  <section class="stop-head">
    <span class="eyebrow accent-text">${stop ? esc(t('Stop {n} of {total} · {time}', { n: idx + 1, total: stops.length, time: fmt.time(stop.start) })) : esc(t('Not on today\'s route'))}</span>
    <h1>${esc(a.name)}</h1>
    <p class="head-meta">${esc(a.address || a.area)}${imp && !a.segmentFromFile ? '' : ` · ${esc(t(a.type))}`} · ${esc(t('Tier {tier}', { tier: a.tier }))}${tag ? ` · ${esc(t(tag))}` : ''}</p>
    <div class="btn-row two">
      <a class="btn primary" href="${esc(directions)}">${esc(t('Directions'))}${stop ? ` <small>${esc(t('{n} min', { n: stop.travelMin }))}</small>` : ''}</a>
      ${phone ? `<a class="btn secondary" href="sms:${esc(phone)}">${esc(t('Text {name}', { name: firstName(c.name) }))}</a>` : ''}
    </div>
  </section>

  <section class="card" id="do-today">
    <p class="who-line">${icon('user', 16)} <span>${imp && !a.contactKnown ? esc(t('No contact name in your file')) : `<b>${esc(c.name)}</b>${c.role ? ` · ${esc(t(c.role))}` : ''}`} · ${esc(imp && !w.hoursKnown ? t('hours not in your file') : t('{start} to {end}', { start: fmt.time(w.start), end: fmt.time(w.end) }))}</span></p>
    <h2>${esc(imp ? t('What your file shows, and what to do') : t('What to do'))}</h2>
    ${top.length ? `<ul class="task-lines">${top.map((x) => `<li><span><b>${esc(taskLabel(ctx, x))}</b><small>${esc(t(x.saw, x.vars))}</small></span><b class="money tnum">${esc(fmt.moneyShort(x.value || 0))}</b></li>`).join('')}</ul>`
    : `<p class="small muted">${esc(t('Nothing flagged for this {account} today. A {visit} keeps the relationship warm.'))}</p>`}
    ${deal && talkFor(ctx, lead) ? `<div class="say-box"><b>${esc(t('Say:'))}</b> "${esc(talkFor(ctx, lead))}"</div>` : ''}
  </section>

  <details class="fold" id="stop-more"><summary>${esc(t('More about {name}', { name: a.name }))}<span class="sum-end">${esc(fmt.moneyShort(bought))} · ${esc(t('4 weeks'))}</span></summary>
  ${other ? `<p class="small muted">${esc(other)}.</p>` : ''}
  <div class="stat-tiles">
    <div><b class="tnum money">${esc(fmt.moneyShort(bought))}</b><small>${esc(t('bought from us, last 4 weeks'))}</small></div>
    ${imp ? (fileTrend(a) == null ? `<div><b class="tnum">${esc(t('Not enough history'))}</b><small>${esc(t('{n} {orders} in your file', { n: a.file?.orderCount || 0 }))}</small></div>`
      : `<div><b class="tnum ${fileTrend(a) > 5 ? 'good-text' : fileTrend(a) < -5 ? 'bad-text' : ''}">${fileTrend(a) > 0 ? esc(t('Up {pct}%', { pct: fileTrend(a) })) : fileTrend(a) < 0 ? esc(t('Down {pct}%', { pct: -fileTrend(a) })) : esc(t('Flat'))}</b><small>${esc(t('last 90 days against the 90 before'))}</small></div>`)
    : `<div><b class="tnum ${sg.trend > 5 ? 'good-text' : sg.trend < -5 ? 'bad-text' : ''}">${sg.trend > 0 ? esc(t('Up {pct}%', { pct: sg.trend })) : sg.trend < 0 ? esc(t('Down {pct}%', { pct: -sg.trend })) : esc(t('Flat'))}</b><small>${esc(t('across the last three {orders}'))}</small></div>`}
    ${imp && a.lastSeen === 'none' ? `<div><b class="tnum">${esc(t('None'))}</b><small>${esc(t('nothing on file yet'))}</small></div>`
    : `<div><b class="tnum">${lastDays === 0 ? esc(t('Today')) : esc(fmt.dateShort(lastDate))}</b><small>${esc(imp && a.lastSeen === 'order' && !m.visitDone(a.id) ? t('last {order} in your file') : t('your last {visit}'))}</small></div>`}
  </div>
  ${stepper}
  ${others.length ? `<p class="small muted">${esc(t('Also found: {list}.', { list: others.map((x) => lowerFirst(t(x.type))).join(', ') }))}</p>` : ''}
  <dl class="kv" id="good-to-know">
    ${last ? `<div><dt>${esc(imp ? t('Last {order}') : t('Last {visit}'))}</dt><dd>${esc(t(last.note, last.vars))}</dd></div>` : ''}
    ${W.physical && !imp ? `<div><dt>${esc(t(W.slot))}</dt><dd>${esc(t('{Orders} sent before the {cutoff} make the next {runner}.', { cutoff: lowerFirst(t(W.cutoff)), runner: lowerFirst(t(W.runner)) }))}</dd></div>` : ''}
    ${imp && !a.segmentFromFile ? '' : `<div><dt>${esc(t('Style'))}</dt><dd>${esc(t(industry.segments.find((s) => s.id === a.segmentId)?.style || ''))}</dd></div>`}
  </dl>
  <p class="small"><a href="#/brief/${a.id}" id="full-review">${esc(t('See all {n} suggestions and decide each one', { n: m.briefItems(a.id).length }))}</a>${pendingAll ? ` · ${esc(t('{n} not decided', { n: pendingAll }))}` : ''} · <a href="#/account/${a.id}">${esc(t('{Account} 360'))}</a></p>
  </details>
  <p class="foot-note">${esc(imp ? t('From your file, as of {date}. Money amounts on suggestions are estimates; tap a suggestion to see how each is worked out.', { date: fmt.dateShort(data.imported.asOf) }) : t('Contact hours and deal stages are sample data.'))}</p>
  <div class="sticky-actions one">${done ? `<a class="btn secondary block" href="#/wrap/${a.id}">${esc(t('{Visit} done. See the wrap-up'))}</a>` : `<button class="btn primary block lg" data-act="start-visit" data-id="${a.id}" id="start-visit">${esc(t("I'm here. Start the {visit}"))}</button>`}</div>`;
}

export const actions = {
  'start-visit': ({ ctx, data, api }) => {
    const st = repState(ctx);
    if (!st.visitStart[data.id]) st.visitStart[data.id] = Date.now();
    ctx.m.logAudit(ctx.data.rep.name, ctx.t('Checked in at {name}', { name: ctx.data.byId[data.id].name }));
    api.navigate(`#/visit/${data.id}`);
    return false;
  },
};
