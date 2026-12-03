// My team: leads manage people. Each rep's goal pace, today, what they need help with and one action.
// Needs you today comes from the live exception queue. Rep goals are sample data except your own territory.

import { esc, icon, pill, initials } from '../ui.js';
import { createRng } from '../rng.js';
import { goal, deals, repOf, lowerFirst, paceOf } from '../rep/insights.js';
import { stallReasons } from './numbers.js';

export function teamRows(ctx) {
  const { data, m } = ctx;
  const G = goal(ctx);
  const R = repOf(ctx.industry);
  const self = m.selfStats();
  return (data.reps || []).map((r) => {
    const rng = createRng(`team|${data.seedKey}|${r.name}`);
    const target = r.self ? G.target : Math.round(G.target * rng.float(0.9, 1.1) / 100) * 100;
    const pct = r.self ? G.pct : Math.max(1, Math.min(99, Math.round(G.expected * rng.float(0.7, 1.12))));
    const help = r.self ? null : rng.pick([
      { k: 'stall', text: R.notYet[rng.int(0, R.notYet.length - 1)], btn: 'Send tip' },
      { k: 'gaps', text: `${rng.int(2, 4)} open gaps at big {accounts}`, btn: 'View {accounts}' },
      { k: 'drive', text: 'Long drives between stops', btn: 'Fix route' },
      { k: 'due', text: `${rng.int(2, 5)} {accounts} due to {order} again`, btn: 'View {accounts}' },
    ]);
    // The signed-in rep's sold figure is the same number Today and My numbers show, never re-derived from a rounded %.
    return { ...r, target, pct, achieved: r.self ? G.achieved : Math.round((target * pct) / 100), done: r.self ? self.done : r.done, help };
  }).sort((a, b) => b.pct - a.pct);
}

export function render(ctx) {
  const { t, fmt, data, m } = ctx;
  const G = goal(ctx);
  const rows = teamRows(ctx);
  const sold = rows.reduce((s, r) => s + r.achieved, 0), target = rows.reduce((s, r) => s + r.target, 0);
  const onPace = rows.filter((r) => paceOf(r.pct, G.expected) !== 'behind');
  const behind = rows.filter((r) => paceOf(r.pct, G.expected) === 'behind').sort((a, b) => a.pct - b.pct);
  const D = deals(ctx);
  const lead = D[0]?.offering;
  const live = lead ? new Set(D.filter((d) => d.offering.id === lead.id && d.stage >= 4).map((d) => d.accountId)).size : 0;
  const visitsDone = rows.reduce((s, r) => s + r.done, 0), visitsPlanned = rows.reduce((s, r) => s + r.planned, 0);
  const ex = m.exceptions().filter((e) => !e.acknowledged).slice(0, 3);
  const stalls = stallReasons(ctx).map((s) => ({ ...s, n: s.n * rows.length })).slice(0, 4);
  const maxS = Math.max(1, ...stalls.map((s) => s.n));
  const toast = ctx.ui?.teamToast;

  return `
  <section class="page-head"><span class="eyebrow">${esc(data.manager.name)} · ${esc(t('{Manager}'))} · ${esc(data.city.name)}</span><h1>${esc(t('My team · {month}', { month: G.monthName }))}</h1></section>
  ${toast ? `<div class="notice good">${icon('check', 16)}<span>${esc(toast)}</span></div>` : ''}
  <div class="stat-tiles two">
    <div><small>${esc(t('Team sold'))}</small><b class="tnum money">${esc(fmt.moneyShort(sold))}</b><small>${esc(t('{pct}% of {t} goal', { pct: Math.round((sold / target) * 100), t: fmt.moneyShort(target) }))}</small></div>
    ${G.workDone < 3 ? `<div><small>${esc(t('{Reps} on pace'))}</small><b class="tnum">${esc(t('Too early to call'))}</b><small>${esc(t('{n} of {total} work days gone', { n: G.workDone, total: G.workTotal }))}</small></div>`
    : `<div><small>${esc(t('{Reps} on pace'))}</small><b class="tnum">${esc(t('{a} of {b}', { a: onPace.length, b: rows.length }))}</b><small>${behind[0] ? esc(t('{name} is behind', { name: behind[0].first })) : esc(t('Everyone on pace'))}</small></div>`}
  </div>
  <div class="adaptive-grid team-grid">
    <div class="grid-secondary">
      <section class="dark-card" id="needs-you"><h2>${esc(t('Needs you today'))}</h2>
        ${G.workDone >= 3 && behind[0] ? `<p><b>${esc(t('Ride along with {name}.', { name: behind[0].first }))}</b> ${esc(t('At {pct}% against an expected {exp}%.', { pct: behind[0].pct, exp: G.expected }))}</p>` : ''}
        ${ex.slice(0, 2).map((e) => `<p><a href="#/manager"><b>${esc(t(e.kind === 'approval' ? 'Approve an {order}?' : e.kind === 'blocked' ? 'Unblock a task' : 'Check an override'))}</b></a> ${esc(e.rep)} · ${esc(e.account)}</p>`).join('') || `<p class="small">${esc(t('No approvals waiting.'))}</p>`}
        <a class="btn secondary sm" href="#/manager">${esc(t('All approvals'))}${ex.length > 2 ? ` (${ex.length})` : ''}</a></section>
    </div>
    <section class="card" id="reps"><h2>${esc(t('Your {reps}'))}</h2>
      <ul class="rep-list">${rows.slice().sort((x, y) => (!!y.help - !!x.help) || (x.self - y.self) || (x.pct - y.pct)).map((r) => `<li class="rep-row" data-rep="${esc(r.name)}"><span class="avatar">${esc(initials(r.name))}</span>
        <span class="row-main"><b>${esc(r.name)}${r.self ? ` <small class="muted">${esc(t('(you)'))}</small>` : ''}</b><small>${esc(t('{a} of {b}', { a: fmt.moneyShort(r.achieved), b: fmt.moneyShort(r.target) }))} · ${esc(t('{d} of {p} {visits}', { d: r.done, p: r.planned }))}</small>
          <span class="mini-bar ${G.workDone >= 3 && paceOf(r.pct, G.expected) === 'behind' ? 'bad' : ''}"><span style="width:${Math.min(100, r.pct)}%"></span></span>
          ${r.help ? `<small>${esc(t('Needs help with: {x}', { x: lowerFirst(t(r.help.text, { Contact: t('{contact}') })) }))}</small>` : ''}</span>
        <span class="row-end"><b class="tnum">${r.pct}%</b>${r.help ? `<button class="btn secondary sm" data-act="team-act" data-rep="${esc(r.first)}" data-k="${r.help.k}">${esc(t(r.help.btn))}</button>` : ''}</span></li>`).join('')}</ul></section>
  </div>
  <details class="fold" id="team-more"><summary>${esc(t('More team numbers'))}</summary>
    <div class="stat-tiles">
      ${lead ? `<div><small>${esc(t('{p} live', { p: lead.name }))}</small><b class="tnum">${esc(t('{a} of {b}', { a: live, b: data.accounts.length }))}</b><small>${esc(t('{accounts} in your area'))}</small></div>` : ''}
      <div><small>${esc(t('{Visits} today'))}</small><b class="tnum">${esc(t('{a} of {b}', { a: visitsDone, b: visitsPlanned }))}</b><small>${esc(t('across the team'))}</small></div>
    </div>
    ${stalls.length ? `<section id="team-stalls"><h3>${esc(t("What's stopping the team"))}</h3><p class="small muted">${esc(t('"Not yet" reasons, scaled to the team (sample)'))}</p>
      ${stalls.map((s) => `<div class="hbar-row"><span>${esc(s.reason)}</span><span class="hbar"><span style="width:${Math.round((s.n / maxS) * 100)}%"></span></span><b class="tnum">${s.n}</b></div>`).join('')}</section>` : ''}
  </details>
  <p class="foot-note">${esc(t('Sample goals for other {reps}. Your own territory uses the demo data.'))}</p>`;
}

export const actions = {
  'team-act': ({ ctx, data }) => {
    const msg = { stall: 'Tip sent to {name}.', gaps: 'Opened {name}\'s {accounts} with open gaps.', drive: 'Asked the route planner to re-plan {name}\'s week.', due: 'Sent {name} the {accounts} due to {order} again.' }[data.k] || 'Sent to {name}.';
    (ctx.ui ||= {}).teamToast = ctx.t(msg, { name: data.rep });
    ctx.m.logAudit(ctx.data.manager.name, ctx.t(msg, { name: data.rep }));
  },
};
