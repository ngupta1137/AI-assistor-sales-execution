// What to bring: built from today's tasks, grouped by stop, with a packed count.

import { esc, icon } from '../ui.js';
import { loadList, repOf, repState } from '../rep/insights.js';
import { wording } from '../wording.js';

export function render(ctx) {
  const { t, fmt, industry } = ctx;
  const L = loadList(ctx);
  const W = wording(industry);
  const pct = L.total ? Math.round((L.packed / L.total) * 100) : 0;
  return `
  <a class="back" href="#/route">${icon('back', 18)} ${esc(t('Route'))}</a>
  <section class="page-head"><h1>${esc(t(repOf(industry).bring))}</h1><p class="head-meta">${esc(L.groups.some((g) => g.accountId) ? t("Built from today's {n} stops", { n: L.groups.filter((g) => g.accountId).length }) : t('The usual kit for every day. Nothing extra for today\'s stops.'))}</p></section>
  <section class="card pack-bar"><div class="goal-bar"><span class="goal-fill" style="width:${pct}%"></span></div><b class="tnum" id="packed-count">${esc(t('{p} of {n} ready', { p: L.packed, n: L.total }))}</b></section>
  ${L.groups.map((g) => `<section class="card pack-group">
    <div class="section-head"><h2>${esc(g.name)}</h2>${g.time != null ? `<small class="muted tnum">${esc(fmt.time(g.time))}</small>` : `<small class="muted">${esc(t('All day'))}</small>`}</div>
    <ul class="check-list">${g.items.map((it) => `<li><label class="tap-check"><input type="checkbox" data-change="toggle-pack" data-id="${esc(it.id)}"${it.packed ? ' checked' : ''}><span><b>${esc(it.text)}</b>${it.why ? `<small>${esc(it.why)}</small>` : ''}</span></label></li>`).join('')}</ul>
  </section>`).join('')}
  <button class="btn secondary block" data-act="log-safety-check" id="safety-check">${icon('shield', 16)} ${esc(ctx.ui?.safetyLogged ? t('Pre-trip check logged') : t('Log the pre-trip safety check'))}</button>
  <p class="foot-note">${esc(W.physical ? t('Missing something? Add it to the {order} so it comes on the next {runner}.', { runner: t(W.runner).toLowerCase() }) : t('Missing something? Ask your {manager} before the first stop.'))}</p>`;
}

export const actions = {
  'toggle-pack': ({ ctx, data, el }) => { const p = repState(ctx).packed; p[data.id] = !!el.checked; },
  'log-safety-check': ({ ctx }) => {
    (ctx.ui ||= {}).safetyLogged = true;
    ctx.m.logAudit(ctx.data.rep.name, 'Pre-trip vehicle and journey safety check completed');
  },
};
