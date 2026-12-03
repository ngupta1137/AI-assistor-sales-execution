// My numbers: one main number (sold so far against the goal), then where the rest can come from,
// why deals stall, and which accounts to watch. Every figure is sample data or this session.

import { esc, icon, pill, bar } from '../ui.js';
import { createRng } from '../rng.js';
import { signals } from '../execution/model.js';
import { goal, deals, repOf, repState, lowerFirst, goalSource, fileTrend } from '../rep/insights.js';

/** Buckets of open value, each with a why and a next step. */
export function nextMoney(ctx) {
  const { data, m } = ctx;
  const D = deals(ctx);
  const sg = signals(ctx);
  const almost = D.filter((d) => d.stage === 2 || d.stage === 3);
  const notIn = D.filter((d) => d.stage <= 1 && d.offering.status === 'new');
  // On real data, "due" is a customer past its own usual gap between {orders} in the file.
  const due = data.imported
    ? data.accounts.filter((a) => a.file?.gapDays && a.file.daysSince >= a.file.gapDays)
    : data.accounts.filter((a) => a.orderHistory[0] && a.orderHistory[0].daysAgo > sg[a.id].cycle);
  const gaps = data.planned.flatMap((p) => p.actions.filter((x) => x.agent === 'gap' && m.outcome(x.id)?.status !== 'done'));
  const sum = (arr, f) => arr.reduce((s, x) => s + f(x), 0);
  return [
    { id: 'almost', label: 'Almost there', n: new Set(almost.map((d) => d.accountId)).size, value: sum(almost, (d) => d.value), why: 'They tried a new {offering}. Go back and ask for a small first {order}.' },
    { id: 'due', label: 'Due to {order} again', n: due.length, value: sum(due, (a) => Math.round(data.imported ? a.file.avgOrder : a.orderHistory.reduce((s, o) => s + o.total, 0) / a.orderHistory.length)), why: 'Easiest money. Their usual gap between {orders} has passed.' },
    { id: 'new', label: 'New {offerings} not in yet', n: new Set(notIn.map((d) => d.accountId)).size, value: sum(notIn, (d) => d.value), why: 'Not pitched yet, or pitched once. Start where they buy the most of the category.' },
    { id: 'gaps', label: "Gaps on today's route", n: new Set(gaps.map((x) => x.accountId)).size, value: sum(gaps, (x) => x.value || 0), why: 'Every day a gap stays open is a lost sale. Fix these first.' },
  ].filter((b) => b.n > 0);
}

/** "Not yet" reasons: deal notes (sample) plus taps from this session. */
export function stallReasons(ctx) {
  const R = repOf(ctx.industry);
  const n = R.notYet.map(() => 0);
  for (const d of deals(ctx)) if (d.blockerIdx != null) n[d.blockerIdx]++;
  for (const x of repState(ctx).notYet) if (x.idx != null && n[x.idx] != null) n[x.idx]++;
  return R.notYet.map((r, i) => ({ reason: ctx.t(r, { Contact: ctx.t('{Contact}') }), n: n[i] })).sort((a, b) => b.n - a.n);
}

/** Accounts to watch: biggest moves up and down over the last three orders. */
export function toWatch(ctx, n = 2) {
  const { data, t, fmt } = ctx;
  if (data.imported) {
    const ranked = data.accounts.map((a) => ({ a, tr: fileTrend(a) })).filter((x) => x.tr != null).sort((x, y) => x.tr - y.tr);
    const why = (x) => t('{Orders} in the last 90 days: {recent}, against {prior} the 90 before', { recent: fmt.money(Math.round(x.a.file.recent90)), prior: fmt.money(Math.round(x.a.file.prior90)) });
    return {
      down: ranked.filter((x) => x.tr < -5).slice(0, n).map((x) => ({ a: x.a, s: { trend: x.tr }, why: why(x) })),
      up: ranked.filter((x) => x.tr > 5).slice(-n).reverse().map((x) => ({ a: x.a, s: { trend: x.tr }, why: why(x) })),
    };
  }
  const sg = signals(ctx);
  const ranked = data.accounts.map((a) => ({ a, s: sg[a.id] })).sort((x, y) => x.s.trend - y.s.trend);
  return { down: ranked.filter((x) => x.s.trend < -5).slice(0, n), up: ranked.filter((x) => x.s.trend > 5).slice(-n).reverse() };
}

export function render(ctx) {
  const { t, fmt, data } = ctx;
  const G = goal(ctx);
  const buckets = nextMoney(ctx);
  const maxB = Math.max(1, ...buckets.map((b) => b.value));
  const stalls = stallReasons(ctx).filter((r) => r.n > 0).slice(0, 5);
  const maxS = Math.max(1, ...stalls.map((s) => s.n));
  const W = toWatch(ctx);
  const rng = createRng(`hist|${data.seedKey}`);
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(fmt.today.getFullYear(), fmt.today.getMonth() - 5 + i, 1);
    return { label: d.toLocaleString('en', { month: 'short' }), pct: i === 5 ? G.pct : rng.int(84, 112), current: i === 5, d };
  });
  // Real data: sales by month straight from the file, no goal history (the file has none).
  const fileMonths = data.imported ? months.map((mo) => ({ ...mo, value: data.imported.monthly?.[`${mo.d.getFullYear()}-${mo.d.getMonth()}`] || 0 })) : null;
  const maxM = fileMonths ? Math.max(1, ...fileMonths.map((x) => x.value)) : 1;
  const watchRow = (x, down) => `<li class="watch-row"><span class="trend ${down ? 'bad' : 'good'}">${down ? esc(t('Down {pct}%', { pct: -x.s.trend })) : esc(t('Up {pct}%', { pct: x.s.trend }))}</span>
    <span class="row-main"><b>${esc(x.a.name)}</b><small>${esc(x.why || (() => { const list = down ? x.s.risk.drivers : x.s.growth; const d = list[1] || list[0]; return t(d.t, d.v); })())}.</small></span></li>`;

  return `
  <section class="page-head"><span class="eyebrow">${esc(data.rep.name)} · ${esc(data.city.name)}</span><h1>${esc(t('My numbers · {month}', { month: G.monthName }))}</h1></section>

  <section class="goal-card" id="numbers-goal">
    <div class="goal-top"><span class="eyebrow">${esc(t('Sold so far'))}</span>${pill(t(G.pace), G.paceTone)}</div>
    <div class="stat-row goal-row"><b class="goal-big tnum">${esc(fmt.moneyShort(G.achieved))}</b><span class="goal-of tnum">${esc(t('{pct}% of your {target} goal', { pct: G.pct, target: fmt.moneyShort(G.target) }))}</span></div>
    <div class="goal-bar"><span class="goal-fill" style="width:${Math.min(100, G.pct)}%"></span>${G.workDone ? `<span class="goal-pace" style="left:${Math.min(100, G.expected)}%"></span>` : ''}</div>
    <p class="goal-line">${esc(t('About {perDay} a work day closes the gap.', { perDay: fmt.moneyShort(G.perDay) }))}</p>
    <details class="peek" id="numbers-how"><summary>${esc(t('How this is counted'))}</summary>
      <p class="small muted">${esc(G.workDone ? t('{pace}: {pct}% sold against {exp}% expected, because {done} of {total} work days are gone.', { pace: t(G.pace), pct: G.pct, exp: G.expected, done: G.workDone, total: G.workTotal }) : t('First work day of {month}. Pace starts counting tomorrow.', { month: G.monthName }))} ${esc(t('Still to go: {left} over {n} work days.', { left: fmt.moneyShort(G.stillToGo), n: G.workLeft }))} ${esc(goalSource(ctx))}</p>
    </details>
  </section>

  <section class="card" id="next-money">
    <h2>${esc(t('Where your next {left} can come from', { left: fmt.moneyShort(G.stillToGo) }))}</h2>
    ${(() => {
      // The biggest two first, ready to act on; the rest one tap away.
      const ranked = buckets.slice().sort((x, y) => y.value - x.value);
      const row = (b) => `<div class="bucket" data-bucket="${b.id}">
      <div class="bucket-top"><span><b>${esc(t(b.label))}</b> · ${esc(t('{n} {accounts}', { n: b.n }))}</span><b class="money tnum">${esc(fmt.moneyShort(b.value))}</b></div>
      ${bar(b.value, maxB)}
      <p class="small muted">${esc(t(b.why))}</p></div>`;
      return `${ranked.slice(0, 2).map(row).join('')}${ranked.length > 2 ? `<details class="peek" id="next-money-more"><summary>${esc(t('{n} more groups', { n: ranked.length - 2 }))}</summary>${ranked.slice(2).map(row).join('')}</details>` : ''}`;
    })()}
  </section>

  <section class="card" id="watch"><div class="section-head"><h2>${esc(t('{Accounts} to watch'))}</h2><a class="link-btn" href="#/accounts">${esc(t('All {n}', { n: data.accounts.length }))}</a></div>
    <ul class="watch-list">${W.down.slice(0, 2).map((x) => watchRow(x, true)).join('')}</ul></section>

  <details class="fold" id="numbers-more"${['tablet', 'desktop'].includes(ctx.app?.vp) ? ' open' : ''}><summary>${esc(t('Trends and history'))}</summary>
  <div class="adaptive-grid two-col">
    ${data.imported && !stalls.length ? '' : `<section class="card" id="stalls">
      <h2>${esc(t('Why deals stall'))}</h2>
      <p class="small muted">${esc(data.imported ? t('From your "Not yet" taps') : t('From deal notes and your "Not yet" taps'))}</p>
      ${stalls.map((s) => `<div class="hbar-row"><span>${esc(s.reason)}</span><span class="hbar"><span style="width:${Math.round((s.n / maxS) * 100)}%"></span></span><b class="tnum">${s.n}</b></div>`).join('')}
      ${stalls[0] ? `<div class="tip-box"><b>${esc(t('Tip:'))}</b> ${esc(t('"{reason}" is your top blocker. Bring an answer for it to every pitch this week.', { reason: stalls[0].reason }))}</div>` : ''}
    </section>`}
    ${fileMonths ? `<section class="card" id="history">
      <h2>${esc(t('Sales by month, from your file'))}</h2>
      <div class="col-chart">${fileMonths.map((mo) => `<div class="col${mo.current ? ' now' : ''}"><small class="tnum">${esc(fmt.moneyShort(mo.value))}</small><span style="height:${Math.round((mo.value / maxM) * 80)}%"></span><small>${esc(mo.label)}</small></div>`).join('')}</div>
      <p class="small muted">${esc(t('{Orders} in your file by the month they are dated. The file has no goals for past months, so no % of goal is shown.'))}</p>
    </section>` : `<section class="card" id="history">
      <h2>${esc(t('% of goal, last 6 months'))}</h2>
      <div class="col-chart">${months.map((mo) => `<div class="col${mo.current ? ' now' : mo.pct >= 100 ? ' hit' : ''}"><small class="tnum">${mo.pct}%</small><span style="height:${Math.min(100, Math.round(mo.pct * 0.8))}%"></span><small>${esc(mo.label)}</small></div>`).join('')}</div>
      <p class="small muted">${esc(t('{month} is in progress, day {day}. Earlier months are sample history.', { month: G.monthName, day: G.day }))}</p>
    </section>`}
  </div>
  ${W.up.length ? `<section class="card" id="watch-up"><h2>${esc(t('Growing'))}</h2><ul class="watch-list">${W.up.map((x) => watchRow(x, false)).join('')}</ul></section>` : ''}
  </details>
  <p class="foot-note">${esc(data.imported ? t('From your file, as of {date}. Trends compare the last 90 days with the 90 before.', { date: fmt.dateShort(data.imported.asOf) }) : t('Sample numbers for this demo. Trends compare the last three {orders}.'))}</p>`;
}
