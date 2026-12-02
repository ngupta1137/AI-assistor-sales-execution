// Pipeline: every open deal from first pitch to repeat order. Stuck deals (over 14 days in a stage) are flagged.

import { esc, icon, pill } from '../ui.js';
import { deals, repOf, repState, lowerFirst } from '../rep/insights.js';
import { stallReasons } from './numbers.js';

export function render(ctx) {
  const { t, fmt, data, industry } = ctx;
  const R = repOf(industry);
  const D = deals(ctx);
  const st = repState(ctx);
  const ui = (ctx.ui ||= {});
  const catalog = data.catalogOfferings || industry.offerings || [];
  const draft = (ui.pipeDraft ||= {
    accountId: data.planned[0]?.accountId || data.accounts[0]?.id || '',
    offeringId: catalog[0]?.id || '',
    stage: 1,
    value: 500,
    note: '',
  });
  const open = D.filter((d) => d.stage < 5);
  const total = open.reduce((s, d) => s + d.value, 0);
  const stuck = D.filter((d) => d.stuck);
  const today = D.filter((d) => d.planned && d.stage < 5);
  const col = (i) => D.filter((d) => d.stage === i).sort((a, b) => (b.stuck - a.stuck) || (b.value - a.value));
  const tried = D.filter((d) => d.stage >= 2).length, agreed = D.filter((d) => d.stage >= 3).length, live = D.filter((d) => d.stage >= 4).length, repeat = D.filter((d) => d.stage >= 5).length;
  const avgDays = Math.round(D.filter((d) => d.stage >= 1 && d.stage <= 3).reduce((s, d) => s + d.days, 0) / Math.max(1, D.filter((d) => d.stage >= 1 && d.stage <= 3).length));
  const top = stallReasons(ctx)[0];
  const tag = (d) => (d.custom ? pill(t('Logged'), 'good') : d.stuck ? pill(t('Stuck {n} days', { n: d.days }), 'bad') : d.planned ? pill(t('Today'), 'warn') : d.stage === 0 && d.account.tier === 'A' ? pill(t('Best fit'), 'good') : '');
  const added = stuck.filter((d) => st.added.includes(d.accountId)).length;

  return `
  <section class="page-head"><span class="eyebrow">${esc(t('Every open deal, from first pitch to repeat {order}'))}</span><h1>${esc(t('Pipeline · {v} open', { v: fmt.moneyShort(total) }))}</h1></section>
  ${ui.pipeToast ? `<div class="notice good">${icon('check', 16)}<span>${esc(ui.pipeToast)}</span></div>` : ''}
  <div class="chip-wrap">
    <button class="btn secondary sm" data-act="pipe-new-toggle" id="pipe-new-btn" style="min-height:44px">${icon('funnel', 14)} ${esc(ui.pipeNewOpen ? t('Close') : t('Log opportunity'))}</button>
    ${stuck.length ? pill(t('{n} stuck over 14 days', { n: stuck.length }), 'bad') : ''}
    ${today.length ? pill(t("{n} on today's route", { n: today.length }), 'warn') : ''}
    ${stuck.length ? `<button class="btn primary sm" data-act="pipe-add-stuck" id="add-stuck">${added ? esc(t('{n} added to your route', { n: added })) : esc(t('Add stuck deals to my route'))}</button>` : ''}
  </div>
  ${ui.pipeNewOpen ? `<section class="card" id="pipe-new-form">
    <h2>${esc(t('Log new opportunity'))}</h2>
    <div class="form-grid">
      <label>${esc(t('{Account}'))}<select class="input" id="pipe-acc" data-change="pipe-field" data-key="accountId">${data.accounts.slice(0, 40).map((a) => `<option value="${esc(a.id)}"${draft.accountId === a.id ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>
      <label>${esc(t('{Offering}'))}<select class="input" id="pipe-off" data-change="pipe-field" data-key="offeringId">${catalog.slice(0, 50).map((o) => `<option value="${esc(o.id)}"${draft.offeringId === o.id ? ' selected' : ''}>${esc(t(o.name))}</option>`).join('')}</select></label>
      <label>${esc(t('Stage'))}<select class="input" id="pipe-stage" data-change="pipe-field" data-key="stage">${R.stages.map((s, idx) => `<option value="${idx}"${Number(draft.stage) === idx ? ' selected' : ''}>${esc(t(s))}</option>`).join('')}</select></label>
      <label>${esc(t('Estimated value'))}<input class="input" type="number" min="0" id="pipe-val" value="${Number(draft.value) || 0}" data-change="pipe-field" data-key="value"></label>
    </div>
    <label style="display:block;margin-top:8px">${esc(t('Next step'))}<input class="input" type="text" id="pipe-note" value="${esc(draft.note || '')}" data-change="pipe-field" data-key="note" placeholder="${esc(t('e.g. Follow up Friday on quote'))}"></label>
    <button class="btn primary block" style="margin-top:10px" data-act="pipe-save" id="pipe-save">${icon('check', 16)} ${esc(t('Save opportunity'))}</button>
  </section>` : ''}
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
  <p class="foot-note">${esc(data.imported ? t('Opportunities logged in this session. Stages come from the {industry} pack.', { industry: industry.name }) : t('Sample deals plus session-logged opportunities. Stages come from the {industry} pack.', { industry: industry.name }))}</p>`;
}

export const actions = {
  'pipe-add-stuck': ({ ctx }) => {
    const st = repState(ctx);
    for (const d of deals(ctx).filter((x) => x.stuck)) if (!st.added.includes(d.accountId)) st.added.push(d.accountId);
    ctx.m.logAudit(ctx.data.rep.name, 'Added stuck deals to this week\'s route');
  },
  'pipe-new-toggle': ({ ctx }) => { (ctx.ui ||= {}).pipeNewOpen = !ctx.ui.pipeNewOpen; ctx.ui.pipeToast = ''; },
  'pipe-field': ({ ctx, el, data }) => {
    const d = ((ctx.ui ||= {}).pipeDraft ||= {});
    d[data.key] = data.key === 'value' || data.key === 'stage' ? Number(el?.value) || 0 : el?.value || '';
  },
  'pipe-save': ({ ctx }) => {
    const d = ctx.ui?.pipeDraft || {};
    const acc = ctx.data.byId[d.accountId] || ctx.data.accounts[0];
    const cat = ctx.data.catalogOfferings || ctx.industry.offerings || [];
    const off = cat.find((o) => o.id === d.offeringId) || cat[0];
    if (!acc || !off) return;
    const st = repState(ctx);
    (st.customDeals ||= []).unshift({
      id: `DL-${Date.now().toString(36)}`,
      accountId: acc.id,
      offeringId: off.id,
      offeringName: ctx.t(off.name),
      stage: Math.max(0, Math.min(5, Number(d.stage) || 1)),
      value: Math.max(0, Number(d.value) || 0),
      note: String(d.note || '').trim(),
    });
    ctx._deals = null;
    ctx.ui.pipeNewOpen = false;
    ctx.ui.pipeToast = ctx.t('Opportunity logged for {acc}.', { acc: acc.name });
    ctx.m.logAudit(ctx.data.rep.name, ctx.t('Logged opportunity at {acc}: {off}', { acc: acc.name, off: ctx.t(off.name) }));
  },
};
