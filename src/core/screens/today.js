// Today: how am I doing (one goal bar), what changed (heads up), where do I go (stops with a reason each).
// Month actual comes from source data only. Completed actions are shown as an estimate, never added to actuals.

import { esc, icon, pill, bar, kpiValue, AGENT_LABEL } from '../ui.js';
import { wording } from '../wording.js';
import { monthProgress } from '../../data/generate.js';
import { fieldNotices } from '../execution/views.js';
import { goal, todayStops, headsUps, stopLine, routeReason, taskLabel, lowerFirst, goalSource } from '../rep/insights.js';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** Compact 50px trend line. points: values 0..1 in order; goal: optional straight pace line end value. */
export function spark(points, goal) {
  if (!points.length) return '';
  const W = 320, H = 50, pad = 3;
  const x = (i) => pad + (i * (W - 2 * pad)) / Math.max(1, points.length - 1);
  const y = (v) => H - pad - Math.max(0, Math.min(1, v)) * (H - 2 * pad);
  const line = points.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Trend line, sample data">
    <defs><linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--accent)" stop-opacity="0.22"/><stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
    ${goal != null ? `<line x1="${x(0)}" y1="${y(0)}" x2="${x(points.length - 1)}" y2="${y(goal)}" class="spark-goal"/>` : ''}
    <polygon points="${x(0)},${H - pad} ${line} ${x(points.length - 1)},${H - pad}" fill="url(#sparkFill)"/>
    <polyline points="${line}" class="spark-line"/>
  </svg>`;
}

/** Daily, weekly and monthly views. Arithmetic on the sample territory only; nothing is a recorded result. */
export function performance(ctx, ordered, tf, pct) {
  const { fmt, data, m } = ctx;
  const tr = data.territory;
  if (tf === 'daily') {
    const total = ordered.reduce((s, p) => s + p.opportunity, 0) || 1;
    const byTime = ordered.slice().sort((a, b) => a.start - b.start);
    let run = 0;
    const pts = [0, ...byTime.map((p) => (run += p.opportunity) / total)];
    const done = byTime.filter((p) => m.visitDone(p.accountId));
    const doneValue = done.reduce((s, p) => s + p.opportunity, 0);
    return {
      points: pts, goal: null,
      facts: [['Planned opportunity', fmt.moneyShort(total)], ['{Visits} done', `${done.length} of ${ordered.length}`, done.length ? 'good' : ''], ['Opportunity visited', fmt.moneyShort(doneValue)], ['Last {visit} ends', fmt.time(Math.max(...byTime.map((p) => p.end || p.start)))]],
      caption: 'Cumulative planned opportunity across today, in {visit} order',
    };
  }
  const d = fmt.today;
  const dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const day = d.getDate();
  const left = tr.target - tr.achieved;
  if (tf === 'weekly') {
    const weeksGone = Math.max(1, day / 7);
    const weeksLeft = Math.max(1, (dim - day) / 7);
    const rate = tr.achieved / weeksGone;
    const need = Math.max(0, left) / weeksLeft;
    return {
      points: [], bars: [['Run rate a week', rate], ['Needed a week', need]],
      facts: [['Run rate a week', fmt.moneyShort(rate)], ['Needed a week', fmt.moneyShort(need), need > rate ? 'warn' : 'good'], ['Weeks left', String(Math.round(weeksLeft * 10) / 10)], ['Gap to target', fmt.moneyShort(Math.max(0, left))]],
      caption: 'Run rate so far against the weekly rate still needed',
    };
  }
  const steps = 6;
  const pts = Array.from({ length: steps + 1 }, (_, i) => (tr.achieved / tr.target) * (i / steps));
  const MP = monthProgress(ctx.country, d);
  const projected = Math.round(tr.achieved / Math.max(0.02, MP.share));
  return {
    points: pts, goal: Math.min(1, MP.share),
    facts: [['Month target', fmt.moneyShort(tr.target)], ['Achieved', `${fmt.moneyShort(tr.achieved)} · ${pct}%`], ['Work days left', String(MP.left)], ['Projected at this pace', fmt.moneyShort(projected), projected >= tr.target ? 'good' : 'warn']],
    caption: 'Month to date, with the straight-line pace to target',
  };
}

export function render(ctx) {
  const { t, fmt, data, m, industry } = ctx;
  const G = goal(ctx);
  const stops = todayStops(ctx);
  const visited = data.planned.filter((p) => m.visitDone(p.accountId));
  const nextStop = stops.find((s) => !m.visitDone(s.accountId)) || stops[0];
  const heads = headsUps(ctx, stops);
  const wide = ['tablet', 'desktop'].includes(ctx.app?.vp);
  const unplanned = data.accounts.filter((acc) => !data.planned.some((p) => p.accountId === acc.id));
  const adhocModal = ctx.ui?.adhocOpen ? adhocSheet(ctx, unplanned) : '';
  const totalKm = stops.reduce((x, s) => x + s.km, 0);
  const done = (id) => m.visitDone(id);
  const goalPct = Math.min(100, G.pct);
  const addPct = Math.max(0, Math.min(100 - goalPct, G.pctIfAll - G.pct));

  const goalCard = `<section class="goal-card" id="goal">
    <div class="goal-top"><span class="eyebrow">${esc(t('{month} goal', { month: G.monthName }))}</span>${pill(t(G.pace), G.paceTone)}</div>
    <div class="stat-row goal-row"><b class="goal-big tnum">${esc(fmt.moneyShort(G.achieved))}</b><span class="goal-of tnum">${esc(t('of {target}', { target: fmt.moneyShort(G.target) }))}</span></div>
    <div class="goal-bar" role="img" aria-label="${esc(t('{pct}% of goal, today could add {add} points', { pct: G.pct, add: addPct }))}"><span class="goal-fill" style="width:${goalPct}%"></span><span class="goal-today" style="width:${addPct}%"></span>${G.workDone ? `<span class="goal-pace" style="left:${Math.min(100, G.expected)}%"></span>` : ''}</div>
    <p class="goal-line">${G.todayAdds ? t('A full day today takes you to <b>{pct}%</b>. That is <b class="money">{value}</b> across {n} {accounts}.', { pct: G.pctIfAll, value: fmt.moneyShort(G.todayAdds), n: G.stops }) : esc(t('Every {visit} today is done.'))}</p>
    <p class="small muted">${esc(G.workDone ? t('Pace mark: {exp}% by today, {done} of {total} work days gone.', { exp: G.expected, done: G.workDone, total: G.workTotal }) : t('First work day of {month}, so pace starts tomorrow.', { month: G.monthName }))} ${esc(goalSource(ctx))} ${esc(t('Today is an estimate until {orders} are booked.'))}</p>
  </section>`;

  const headsHtml = heads.length ? `<section class="heads" id="heads-up">
    <h2>${esc(t('Heads up'))}</h2>
    ${fieldNotices(ctx)}
    ${heads.map((h) => `<${h.href ? `a href="${h.href}"` : 'div'} class="head-item${h.tone ? ` ${h.tone}` : ''}">${icon(h.icon, 18)}<span>${esc(h.text)}</span>${h.href ? icon('chevron', 16) : ''}</${h.href ? 'a' : 'div'}>`).join('')}
  </section>` : fieldNotices(ctx);

  const rows = stops.map((s, i) => {
    const isDone = done(s.accountId);
    const isNext = s === nextStop && !isDone;
    return `<li><a class="row acc-row stop-row${isDone ? ' done' : ''}${isNext ? ' next' : ''}" href="#/stop/${s.accountId}" data-account="${s.accountId}" data-rank="${s.plan.rank}" data-done="${isDone ? 'true' : 'false'}">
      <span class="stop-time tnum">${esc(fmt.time(s.start))}</span>
      <span class="row-main"><b>${esc(s.account.name)}</b><small>${esc(stopLine(ctx, s))}</small></span>
      <span class="row-end">${isDone ? pill(t('Done'), 'good') : `<b class="money tnum">${esc(fmt.moneyShort(s.value))}</b>`}</span>
    </a></li>`;
  }).join('');

  const stopsHtml = `<section class="visits" id="stops">
    <div class="section-head"><h2>${esc(t("Today's {n} stops", { n: stops.length }))}</h2><a class="link-btn" href="#/route" id="open-route">${esc(t('See route'))}</a></div>
    <ol class="group list">${rows}</ol>
    <p class="small muted">${esc(t('{d} driving · last stop ends {time} · {done} of {n} done', { d: fmt.distance(totalKm), time: stops.length ? fmt.time(stops.at(-1).end) : '', done: visited.length, n: data.planned.length }))}</p>
    <button class="tool-chip" data-act="open-adhoc" id="open-adhoc">${icon('pin', 14)} ${esc(t('Add a stop'))}</button>
  </section>`;

  const nextCard = nextStop ? `<section class="next-card" id="next-up">
    <span class="eyebrow">${esc(t('Next · {time} · {min} min away', { time: fmt.time(nextStop.start), min: nextStop.travelMin }))}</span>
    <h2>${esc(nextStop.account.name)}</h2>
    <p>${esc(routeReason(ctx, nextStop, stops.indexOf(nextStop), stops))}${nextStop.top ? ` ${esc(t('Top task: {task}.', { task: lowerFirst(taskLabel(ctx, nextStop.top)) }))}` : ''}</p>
    <div class="btn-row"><a class="btn primary" href="#/stop/${nextStop.accountId}" id="overnight-banner">${esc(t('Read the brief'))}</a><a class="btn secondary" href="#/route">${esc(t('Directions'))}</a></div>
  </section>` : '';

  const askBox = `<a class="ask-box" href="#/ask">${icon('ask', 18)}<span>${esc(t('Ask: who should I see first?'))}</span></a>`;

  return `${adhocModal}
  ${ctx.ui?.todayToast ? `<div class="notice good">${icon('check', 16)}<span>${esc(ctx.ui.todayToast)}</span></div>` : ''}
  <section class="today-head">
    <div><span class="eyebrow">${esc(fmt.weekday(fmt.today))} ${esc(fmt.dateShort(fmt.today))} · ${esc(data.city.name)}</span>
    <h1>${greeting()}, ${esc(data.rep.first)}</h1></div>
    ${wide ? askBox : ''}
  </section>
  ${wide ? `<div class="adaptive-grid today-grid"><div class="grid-primary">${goalCard}${stopsHtml}</div><div class="grid-secondary">${nextCard}${headsHtml}</div></div>` : `${goalCard}${headsHtml}${stopsHtml}`}
  <p class="foot-note">${esc(data.imported ? t('Your {accounts} and {orders} from your file, as of {date}. Suggestion amounts are estimates worked out from that file.', { date: fmt.dateShort(data.imported.asOf) }) : t('Sample data for {industry}. Every figure comes from this demo territory.', { industry: industry.name }))}</p>`;
}

function adhocSheet(ctx, unplanned) {
  const { t } = ctx;
  const q = String(ctx.ui?.adhocSearch || '').trim().toLowerCase();
  const list = (q
    ? unplanned.filter((acc) => acc.name.toLowerCase().includes(q) || String(acc.id).toLowerCase().includes(q) || String(acc.area || '').toLowerCase().includes(q))
    : unplanned).slice(0, 20);
  return `<div class="presenter-backdrop" data-act="close-adhoc" aria-hidden="true"></div>
  <section class="as-sheet" role="dialog" aria-modal="true" aria-labelledby="adhoc-title" style="height:auto;max-height:85%;overflow-y:auto;z-index:90">
    <header class="as-head"><div><h2 id="adhoc-title">${icon('route', 18)} ${esc(t('Add a stop'))}</h2><small>${esc(t('Pick a {account} that is not on today\'s route.'))}</small></div>
      <button class="icon-btn" data-act="close-adhoc" aria-label="Close dialog">${icon('x', 20)}</button></header>
    <div style="padding:var(--s4);display:flex;flex-direction:column;gap:var(--s3)">
      <input class="input" id="adhoc-search" type="search" value="${esc(ctx.ui?.adhocSearch || '')}" data-input="adhoc-search" placeholder="${esc(t('Search {accounts} by name, ID or {area}'))}" style="min-height:44px">
      <ul class="group list">${list.map((acc) => `<li class="row"><span class="row-main"><b>${esc(acc.name)}</b><small>${esc(t(acc.type))} · ${esc(t('Tier {tier}', { tier: acc.tier }))} · ${esc(acc.area)}</small></span>
        <button class="btn primary sm" data-act="add-adhoc-stop" data-id="${acc.id}" style="min-height:44px;min-width:44px">${esc(t('Add'))}</button></li>`).join('') || `<li class="empty">${esc(t('No matching {accounts}.'))}</li>`}</ul>
      <button class="btn secondary block" data-act="close-adhoc">${esc(t('Cancel'))}</button>
    </div>
  </section>`;
}

export const actions = {
  'dismiss-briefs-hero': ({ ctx }) => { (ctx.ui ||= {}).briefsHeroDismissed = true; },
  'restore-briefs-hero': ({ ctx }) => { (ctx.ui ||= {}).briefsHeroDismissed = false; },
  'dismiss-context-bar': ({ ctx }) => { (ctx.ui ||= {}).contextBarDismissed = true; },
  'set-rep-tf': ({ ctx, data }) => {
    (ctx.ui ||= {}).repTf = data.tf;
  },

  'time-crunch': ({ ctx }) => {
    (ctx.ui ||= {}).todayToast = 'Re-balanced journey itinerary. Saved 35 minutes to preserve shift finish time.';
    if (ctx.m?.logAudit) ctx.m.logAudit('Visit Planner', 'Re-balanced itinerary for time crunch; deferred non-critical tasks');
  },
  'open-adhoc': ({ ctx }) => { (ctx.ui ||= {}).adhocOpen = true; },
  'close-adhoc': ({ ctx }) => { (ctx.ui ||= {}).adhocOpen = false; },
  'adhoc-search': ({ ctx, el }) => { (ctx.ui ||= {}).adhocSearch = el.value; },
  'add-adhoc-stop': ({ ctx, data }) => {
    const acc = ctx.data.byId[data.id];
    if (acc) {
      const exists = ctx.data.planned.some((p) => p.accountId === acc.id);
      if (!exists) {
        ctx.data.planned.push({
          accountId: acc.id,
          rank: ctx.data.planned.length + 1,
          km: 1.8,
          opportunity: Math.round(acc.potential / 12),
          start: 16 * 60,
          end: 17 * 60,
          actions: [],
          brief: [],
          order: [],
        });
      }
      (ctx.ui ||= {}).todayToast = `Added ${acc.name} to today's journey plan.`;
      ctx.ui.adhocOpen = false;
      if (ctx.m?.logAudit) ctx.m.logAudit('Visit Planner', `Rep added ad-hoc stop for ${acc.name} to today's route`);
    }
  },
};
