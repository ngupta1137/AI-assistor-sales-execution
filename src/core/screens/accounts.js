// Accounts: what is strong, what is weak, why, and what to do next. Trends compare the last three orders.

import { esc, icon, pill } from '../ui.js';
import { signals } from '../execution/model.js';
import { deals, repState, lowerFirst } from '../rep/insights.js';
import { forecastAccount } from '../rep/forecast.js';
import { stallReasons } from './numbers.js';

const band = (trend) => (trend > 5 ? 'growing' : trend < -5 ? 'slipping' : 'steady');

export function render(ctx) {
  const { t, fmt, data, m } = ctx;
  const sg = signals(ctx);
  const filter = ctx.ui?.accFilter || 'all';
  const query = String(ctx.ui?.accSearch || '').trim().toLowerCase();
  const st = repState(ctx);
  const allRows = data.accounts.map((a) => ({ a, s: sg[a.id], b: band(sg[a.id].trend), fc: forecastAccount(ctx, a) }));
  const rows = query ? allRows.filter((r) => r.a.name.toLowerCase().includes(query) || String(r.a.id).toLowerCase().includes(query) || String(r.a.city || '').toLowerCase().includes(query) || String(r.a.repName || '').toLowerCase().includes(query)) : allRows;
  const n = { all: rows.length, growing: rows.filter((r) => r.b === 'growing').length, steady: rows.filter((r) => r.b === 'steady').length, slipping: rows.filter((r) => r.b === 'slipping').length };
  const slipping = rows.filter((r) => r.b === 'slipping').sort((x, y) => x.s.trend - y.s.trend);
  const growing = rows.filter((r) => r.b === 'growing').sort((x, y) => y.s.trend - x.s.trend);
  // Real data: a month of the {account}'s sales over the last year. Sample: the average of its last three {orders}.
  const monthly = (a) => (a.fromImport ? Math.round((a.file?.year || 0) / 12) : Math.round(a.orderHistory.reduce((s, o) => s + o.total, 0) / Math.max(1, a.orderHistory.length)));
  const atRisk = slipping.reduce((s, r) => s + monthly(r.a), 0);
  const overdue = data.imported ? slipping.filter((r) => r.a.file?.gapDays && r.a.file.daysSince >= r.a.file.gapDays).length : slipping.filter((r) => r.s.overdue > 0).length;
  const D = deals(ctx);

  const doMore = (r) => {
    const live = D.find((d) => d.accountId === r.a.id && d.stage >= 4);
    if (r.a.fromImport) return t('Find out what is driving it and whether it can repeat at similar {accounts}.');
    return live ? t('Use their {product} results as proof at similar {accounts}.', { product: live.offering.name }) : r.s.captured < 60 ? t('Trust is high. Ask for a new {offering} while it lasts.') : t('Keep the rhythm. Same {visit} cycle, same {contact}.');
  };
  const nextFor = (r) => (r.a.fromImport
    ? (r.a.file?.daysSince != null ? t('Ask what changed. Last {order} in your file was {n} days ago.', { n: r.a.file.daysSince }) : t('Ask what changed, and check for gaps before pitching anything new.'))
    : r.s.overdue > 0 ? t('{Visit} this week. Last one was {n} days ago.', { n: r.a.lastVisitDays }) : t('Ask what changed, and check for gaps before pitching anything new.'));
  const added = (id) => st.added.includes(id) || data.planned.some((p) => p.accountId === id);

  const card = (r, strong) => `<article class="acc-card ${strong ? 'strong' : 'weak'}" data-account-card="${r.a.id}">
    <div class="section-head"><a href="#/account/${r.a.id}"><b>${esc(r.a.name)}</b></a><span class="trend ${strong ? 'good' : 'bad'}">${strong ? esc(t('Up {pct}%', { pct: r.s.trend })) : esc(t('Down {pct}%', { pct: -r.s.trend }))}</span></div>
    <p class="small"><b>${esc(t('Why:'))}</b> ${esc(t((strong ? r.s.growth : r.s.risk.drivers)[0].t, (strong ? r.s.growth : r.s.risk.drivers)[0].v))}. <span class="muted tnum">${esc(t('Next est. {v}', { v: fmt.moneyShort(r.fc.nextValue) }))}</span></p>
    <div class="${strong ? 'do-box' : 'next-box'}"><span><b>${esc(strong ? t('Do more of this:') : t('Next:'))}</b> ${esc(strong ? doMore(r) : nextFor(r))}</span>
      ${strong ? '' : added(r.a.id) ? pill(t('On your route'), 'good') : `<button class="btn primary sm" data-act="acc-add-route" data-id="${r.a.id}">${esc(t('Add to route'))}</button>`}</div>
  </article>`;

  const list = rows.filter((r) => filter === 'all' || r.b === filter).sort((x, y) => x.s.trend - y.s.trend);
  const topStall = stallReasons(ctx)[0];
  const onCycle = rows.filter((r) => r.s.overdue === 0), offCycle = rows.filter((r) => r.s.overdue > 0);
  const avg = (arr) => (arr.length ? Math.round(arr.reduce((s, r) => s + r.s.trend, 0) / arr.length) : 0);
  const gapsToday = data.planned.flatMap((p) => p.actions.filter((x) => x.agent === 'gap' && m.outcome(x.id)?.status !== 'done')).reduce((s, x) => s + (x.value || 0), 0);

  return `
  <section class="page-head"><span class="eyebrow">${esc(t(ctx.data.imported ? 'Your {n} {accounts} · last 90 days against the 90 before' : 'Your {n} {accounts} · last three {orders}', { n: rows.length }))}</span><h1>${esc(t('{Accounts}'))}</h1></section>
  <input class="input" id="acc-search" type="search" value="${esc(ctx.ui?.accSearch || '')}" data-input="acc-search" placeholder="${esc(t('Search {accounts} by name, ID, {city} or {rep}'))}" style="min-height:44px;margin-bottom:8px">
  <div class="seg-ctl" role="group">${[['all', 'All'], ['growing', 'Growing'], ['steady', 'Steady'], ['slipping', 'Slipping']].map(([k, l]) => `<button class="seg ${filter === k ? 'on' : ''}" data-act="acc-filter" data-f="${k}" aria-pressed="${filter === k}">${esc(t(l))} ${n[k]}</button>`).join('')}</div>
  <section class="card" id="acc-summary">
    <div class="split-bar"><span class="good" style="flex:${n.growing}"></span><span class="mid" style="flex:${n.steady}"></span><span class="bad" style="flex:${n.slipping}"></span></div>
    <p>${n.slipping ? t(data.imported ? '<b>{n} {accounts} are slipping, worth about {v} a month.</b> {k} of them are past their usual gap between {orders}.' : '<b>{n} {accounts} are slipping, worth about {v} a month.</b> {k} of them are overdue for a {visit}.', { n: n.slipping, v: fmt.moneyShort(atRisk), k: overdue }) : esc(t('Nothing is slipping. Keep the rhythm.'))}</p>
  </section>
  ${filter === 'all' ? `<div class="adaptive-grid two-col">
    <section><h2 class="with-ic">${icon('up', 18)} ${esc(t('Strongest, and why'))}</h2>${growing.slice(0, 3).map((r) => card(r, true)).join('') || `<p class="small muted">${esc(t('No {account} is growing yet this month.'))}</p>`}</section>
    <section><h2 class="with-ic">${icon('down', 18)} ${esc(t('Slipping, and why'))}</h2>${slipping.slice(0, 3).map((r) => card(r, false)).join('') || `<p class="small muted">${esc(t('Nothing is slipping.'))}</p>`}</section>
  </div>
  <section class="lessons" id="lessons"><h2>${esc(t('Lessons from your {territory}'))}</h2><div class="lesson-grid">
    ${data.imported ? '' : `<div><b class="tnum">${avg(onCycle) - avg(offCycle) >= 0 ? '+' : ''}${avg(onCycle) - avg(offCycle)} ${esc(t('pts'))}</b><p>${esc(t('{Accounts} you see on cycle trend {a}% against {b}% for the ones you are behind on.', { a: avg(onCycle), b: avg(offCycle) }))}</p></div>`}
    <div><b class="tnum money">${esc(fmt.moneyShort(gapsToday))}</b><p>${esc(t("Open gaps on today's route. Fixing them is the quickest money."))}</p></div>
    ${topStall && topStall.n > 0 ? `<div><b>${esc(topStall.reason)}</b><p>${esc(t('The most common reason deals stall. Bring an answer for it.'))}</p></div>` : ''}
  </div></section>` : `<ul class="group list">${list.map((r) => `<li><a class="row" href="#/account/${r.a.id}"><span class="row-main"><b>${esc(r.a.name)}</b><small>${esc(t((r.b === 'growing' ? r.s.growth : r.s.risk.drivers)[0].t, (r.b === 'growing' ? r.s.growth : r.s.risk.drivers)[0].v))} · ${esc(t('Next est. {v}', { v: fmt.moneyShort(r.fc.nextValue) }))}</small></span><span class="trend ${r.b === 'growing' ? 'good' : r.b === 'slipping' ? 'bad' : ''}">${r.s.trend > 0 ? '+' : ''}${r.s.trend}%</span></a></li>`).join('')}</ul>`}
  <p class="foot-note">${esc(ctx.data.imported ? t('From your file. Trends compare the last 90 days with the 90 before, for {accounts} with six or more {orders}.') : t('Sample numbers. Trends compare the last three {orders} of each {account}.'))}</p>`;
}

export const actions = {
  'acc-filter': ({ ctx, data }) => { (ctx.ui ||= {}).accFilter = data.f; },
  'acc-search': ({ ctx, el }) => { (ctx.ui ||= {}).accSearch = el.value; },
  'acc-add-route': ({ ctx, data }) => {
    const st = repState(ctx);
    if (!st.added.includes(data.id)) st.added.push(data.id);
    ctx.m.logAudit(ctx.data.rep.name, ctx.t('Added {name} to this week\'s route', { name: ctx.data.byId[data.id].name }));
  },
};
