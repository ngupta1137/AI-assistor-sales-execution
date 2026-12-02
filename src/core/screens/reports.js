// Reports: ask in plain words, or open a ready-made report. The example question is answered from the data.

import { esc, icon } from '../ui.js';
import { signals } from '../execution/model.js';
import { repState } from '../rep/insights.js';
import { teamRows } from './team.js';

export function render(ctx) {
  const { t, fmt, data } = ctx;
  const sg = signals(ctx);
  const q = ctx.ui?.reportQ || t('Which tier A {accounts} has nobody seen in three weeks?');
  const reps = teamRows(ctx);
  const unseen = data.accounts.filter((a) => a.tier === 'A' && a.lastVisitDays > 21).sort((x, y) => y.lastVisitDays - x.lastVisitDays);
  const owner = (a, i) => reps[(i + 1) % reps.length]?.first || data.rep.first;
  const bought = (a) => a.orderHistory.reduce((s, o) => s + o.total, 0);
  const total = unseen.reduce((s, a) => s + bought(a), 0);
  const added = repState(ctx).added;
  const READY = ctx.data.imported ? [
    ['Money map and holdout check', 'All four flag groups from your file, how each works, and conversion against holdout.', 'After every file upload', '#/money', 'chart'],
    ['My {accounts}', 'Growing against slipping over the last 90 days in your file.', 'Suggested: weekly', '#/accounts', 'venue'],
    ['Weekly team scorecard', 'Your own territory sales against goal and {visits} done.', 'Suggested: every Monday', '#/team', 'team'],
    ['Activity log', 'Approvals, overrides and {orders} recorded on this device.', 'On demand', '#/audit-trail', 'note'],
  ] : [
    ['Weekly team scorecard', 'Each {rep}\'s sales against goal, {visits} done, and who needs help.', 'Suggested: every Monday', '#/team', 'chart'],
    ['New {offering} launch', 'Pitched, tried, live and repeat {orders}, by {rep}.', 'Suggested: every Friday', '#/products', 'box'],
    ['Stuck and lost deals', 'What is stuck, for how long, and the reason {reps} tapped.', 'Suggested: daily', '#/pipeline', 'flag'],
    ['{Visit} coverage', 'Top {accounts} no one has seen lately.', 'Suggested: every Monday', '#/health', 'map'],
    ['Competitors', 'Our share against rivals, {account} by {account}.', 'Suggested: monthly', '#/competitors', 'target'],
    ['Coaching notes', 'Ride-alongs, tips sent, and what changed after.', 'On demand', '#/coaching-scorecard', 'user'],
  ];
  return `
  <section class="page-head"><span class="eyebrow">${esc(data.manager.name)} · ${esc(data.city.name)} · ${esc(t('{n} {reps}', { n: reps.length }))}</span><h1>${esc(t('Reports'))}</h1></section>
  <section class="dark-card" id="ask-report"><span class="eyebrow">${esc(t('Ask for any report in plain words'))}</span>
    <div class="ask-row"><input id="report-q" type="text" value="${esc(q)}" aria-label="${esc(t('Your question'))}"><a class="btn primary" href="#/ask" data-act="report-ask">${esc(t('Ask'))}</a></div>
    <div class="answer-box"><p><b>${esc(t('{n} {accounts}.', { n: unseen.length }))}</b> ${esc(t('Together they bought {v} across their last three {orders}.', { v: fmt.moneyShort(total) }))}</p>
      <ul class="answer-list">${unseen.slice(0, 4).map((a, i) => `<li><span><b>${esc(a.name)}</b> · ${esc(owner(a, i))}</span><span class="tnum">${esc(a.fromImport && a.lastSeen === 'order' ? t('{d}d since last {order}', { d: a.lastVisitDays }) : t('{d} days', { d: a.lastVisitDays }))} · ${esc(fmt.moneyShort(bought(a)))}</span></li>`).join('')}
      ${unseen.length > 4 ? `<li><span>${esc(t('+ {n} more', { n: unseen.length - 4 }))}</span></li>` : ''}</ul>
      <div class="btn-row"><button class="btn primary sm" data-act="report-add" ${unseen.every((a) => added.includes(a.id)) ? 'disabled' : ''}>${unseen.every((a) => added.includes(a.id)) ? esc(t('Added to routes')) : esc(t("Add them to {reps}' routes"))}</button><button class="btn secondary sm" data-act="report-save">${esc(ctx.ui?.reportSaved ? t('Saved') : t('Save as a report'))}</button></div></div>
  </section>
  <h2>${esc(t('Ready-made reports'))}</h2>
  <div class="report-grid">${READY.map(([title, text, when, href, ic]) => `<a class="card report-card" href="${href}"><span class="tile-ic">${icon(ic, 18)}</span><b>${esc(t(title))}</b><p class="small">${esc(t(text))}</p><small class="muted">${esc(t(when))}</small></a>`).join('')}</div>
  <p class="foot-note">${esc(ctx.data.imported ? t('From your file. Answers come from the same data the {reps} see. Sample-only deal stages and competitors are hidden while using your file.') : t('Sample data. Answers come from the same data the {reps} see.'))}</p>`;
}

export const actions = {
  'report-ask': ({ ctx }) => { const v = document.getElementById('report-q')?.value; (ctx.ui ||= {}).reportQ = v; ctx.ui.askPrefill = v; },
  'report-add': ({ ctx }) => {
    const st = repState(ctx);
    for (const a of ctx.data.accounts.filter((x) => x.tier === 'A' && x.lastVisitDays > 21)) if (!st.added.includes(a.id)) st.added.push(a.id);
    ctx.m.logAudit(ctx.data.manager.name, 'Added unseen tier A accounts to reps\' routes');
  },
  'report-save': ({ ctx }) => { (ctx.ui ||= {}).reportSaved = true; },
};
