// Pipeline: every open deal from first pitch to repeat order. Stuck deals (over 14 days in a stage) are flagged.

import { esc, icon, pill } from '../ui.js';
import { deals, repOf, repState, lowerFirst } from '../rep/insights.js';
import { stallReasons } from './numbers.js';

export function render(ctx) {
  const { t, fmt, data } = ctx;
  const R = repOf(ctx.industry);
  const D = deals(ctx);
  const st = repState(ctx);
  const open = D.filter((d) => d.stage < 5);
  const total = open.reduce((s, d) => s + d.value, 0);
  const stuck = D.filter((d) => d.stuck);
  const today = D.filter((d) => d.planned && d.stage < 5);
  const col = (i) => D.filter((d) => d.stage === i).sort((a, b) => (b.stuck - a.stuck) || (b.value - a.value));
  const tried = D.filter((d) => d.stage >= 2).length, agreed = D.filter((d) => d.stage >= 3).length, live = D.filter((d) => d.stage >= 4).length, repeat = D.filter((d) => d.stage >= 5).length;
  const avgDays = Math.round(D.filter((d) => d.stage >= 1 && d.stage <= 3).reduce((s, d) => s + d.days, 0) / Math.max(1, D.filter((d) => d.stage >= 1 && d.stage <= 3).length));
  const top = stallReasons(ctx)[0];
  const tag = (d) => (d.stuck ? pill(t('Stuck {n} days', { n: d.days }), 'bad') : d.planned ? pill(t('Today'), 'warn') : d.stage === 0 && d.account.tier === 'A' ? pill(t('Best fit'), 'good') : '');
  const added = stuck.filter((d) => st.added.includes(d.accountId)).length;

  return `
  <section class="page-head"><span class="eyebrow">${esc(t('Every open deal, from first pitch to repeat {order}'))}</span><h1>${esc(t('Pipeline · {v} open', { v: fmt.moneyShort(total) }))}</h1></section>
  <div class="chip-wrap">
    ${stuck.length ? pill(t('{n} stuck over 14 days', { n: stuck.length }), 'bad') : ''}
    ${today.length ? pill(t("{n} on today's route", { n: today.length }), 'warn') : ''}
    ${stuck.length ? `<button class="btn primary sm" data-act="pipe-add-stuck" id="add-stuck">${added ? esc(t('{n} added to your route', { n: added })) : esc(t('Add stuck deals to my route'))}</button>` : ''}
  </div>
  <div class="kanban" role="list">${R.stages.map((name, i) => {
    const c = col(i);
    return `<section class="kan-col" role="listitem" data-stage="${i}"><div class="kan-head"><b>${esc(t(name))}</b><small class="tnum">${esc(fmt.moneyShort(c.reduce((s, d) => s + d.value, 0)))}</small></div>
      ${c.slice(0, 6).map((d) => `<a class="kan-card${d.stuck ? ' stuck' : ''}" href="#/stop/${d.accountId}"><div class="kan-top"><b>${esc(d.account.name)}</b><b class="money tnum">${esc(fmt.moneyShort(d.value))}</b></div>
        <small class="muted">${esc(d.offering.name)}</small><small><b>${esc(t('Next:'))}</b> ${esc(t(d.next))}</small>${tag(d)}</a>`).join('')}
      ${c.length > 6 ? `<small class="muted center">${esc(t('+ {n} more', { n: c.length - 6 }))}</small>` : ''}
    </section>`;
  }).join('')}</div>
  <section class="card stat-strip" id="deal-flow"><h2>${esc(t('How deals move for you'))}</h2><div class="stat-tiles">
    <div><b class="tnum">${esc(t('{a} of {b}', { a: agreed, b: tried }))}</b><small>${esc(t('who tried it said yes'))}</small></div>
    <div><b class="tnum">${esc(t('{n} days', { n: avgDays }))}</b><small>${esc(t('average time in a stage'))}</small></div>
    <div><b class="tnum">${live ? Math.round((repeat / live) * 100) : 0}%</b><small>${esc(t('of live {offerings} got a repeat {order}'))}</small></div>
    <div><b class="tnum">${stuck.length}</b><small>${top ? esc(t('stuck. Top reason: {r}', { r: lowerFirst(top.reason) })) : esc(t('stuck'))}</small></div>
  </div></section>
  <p class="foot-note">${esc(t('Sample deals. Stages come from the {industry} pack.', { industry: ctx.industry.name }))}</p>`;
}

export const actions = {
  'pipe-add-stuck': ({ ctx }) => {
    const st = repState(ctx);
    for (const d of deals(ctx).filter((x) => x.stuck)) if (!st.added.includes(d.accountId)) st.added.push(d.accountId);
    ctx.m.logAudit(ctx.data.rep.name, 'Added stuck deals to this week\'s route');
  },
};
