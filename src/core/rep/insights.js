// Rep front door: everything the rep screens show, derived from the sample territory and the live session.
// No figure here is hard-coded. Seeded values (contact windows, deal stages) are sample data and labelled so.

import { createRng } from '../rng.js';
import { scheduleVisits, monthProgress } from '../../data/generate.js';
import { signals } from '../execution/model.js';
import { actionDef } from '../data/data-actions.js';

const DEFAULT_REP = {
  notYet: ['Not the right time', 'Price too high', '{Contact} busy', 'Has a similar option', 'Wants to wait'],
  stages: ['Not pitched', 'Pitched', 'Tried', 'Agreed', 'Live', 'Repeat order'],
  space: false, spaceWord: '', rivals: ['Rival A', 'Rival B'], ownLabel: 'Other suppliers',
  priceCompare: false, resale: false, bring: 'Prepare', every: ['Phone charged'], rightToWin: ['service', 'support', 'proof', 'velocity'],
};

/** The pack's rep content, with safe defaults. */
export const repOf = (industry) => ({ ...DEFAULT_REP, ...(industry.execution?.rep || {}) });

/** Session state for the rep screens, kept beside the rest of the demo session. */
export const repState = (ctx) => {
  const s = ctx.m.session;
  return (s.rep ||= { packed: {}, notes: {}, followUps: {}, added: [], notYet: [], visitStart: {}, photos: {} });
};

/** How a rep refers to a contact: the first name, or title and surname when the name starts with a title. */
export const firstName = (name) => {
  // "the decision maker" (no name in the customer's file) stays whole.
  if (/^the\s/.test(String(name || ''))) return String(name);
  const parts = String(name || '').split(' ').filter(Boolean);
  return /^(Dr|Prof|Mr|Mrs|Ms|Mx|Sr|Sra|Dra|Herr|Frau|Mme|M)\.?$/i.test(parts[0] || '') && parts.length > 1 ? `${parts[0]} ${parts.at(-1)}` : parts[0] || '';
};
const primary = (a) => a.contacts.find((c) => c.primary) || a.contacts[0];

/** Month goal: achieved and target are sample source data. Today's planned opportunity is an estimate, never added to actuals. */
export function goal(ctx) {
  const { data, fmt, m, country } = ctx;
  const tr = data.territory;
  const d = fmt.today;
  const P = monthProgress(country, d);
  const { dim, day } = P;
  const workLeft = P.left;
  const pct = Math.round((tr.achieved / tr.target) * 100);
  const open = data.planned.filter((p) => !m.visitDone(p.accountId) && !m.closedToday(p.accountId));
  const todayAdds = open.reduce((s, p) => s + p.opportunity, 0);
  const pctIfAll = Math.min(999, Math.round(((tr.achieved + todayAdds) / tr.target) * 100));
  // Expected = share of working days already finished. Pace compares like with like, so it reads right on day 2 or day 28.
  const expected = Math.round(P.share * 100);
  const tone = paceOf(pct, expected);
  // Too early to call until three work days are done: a pace label on day 1 says nothing.
  const pace = P.done < 3 ? ['Too early to call', ''] : tone === 'ahead' ? ['Ahead of pace', 'good'] : tone === 'on' ? ['On pace', 'good'] : ['Behind pace', 'warn'];
  const agreed = agreedValue(ctx);
  return {
    target: tr.target, achieved: tr.achieved, pct, todayAdds, pctIfAll, expected, pace: pace[0], paceTone: pace[1],
    stops: open.length, monthName: d.toLocaleString('en', { month: 'long' }), day, dim, workLeft, workTotal: P.total, workDone: P.done,
    stillToGo: Math.max(0, tr.target - tr.achieved), perDay: Math.max(0, tr.target - tr.achieved) / Math.max(1, workLeft),
    agreed,
  };
}

/** On a customer's own data: change in the last 90 days against the 90 before, or null when there is too little history. */
export function fileTrend(a) {
  const f = a.file;
  if (!f || f.orderCount < 6 || !(f.prior90 > 0)) return null;
  return Math.round(((f.recent90 - f.prior90) / f.prior90) * 100);
}

/** Where the goal and month-to-date figures come from, in one plain sentence. */
export function goalSource(ctx) {
  const { t, fmt, data } = ctx;
  const tr = data.territory;
  const G = goal(ctx);
  if (tr.source !== 'file') return t('Month to date is sample data.');
  const through = tr.fileThrough ? new Date(tr.fileThrough) : null;
  const monthStart = new Date(fmt.today.getFullYear(), fmt.today.getMonth(), 1);
  const mtd = through && through < monthStart
    ? t('Your file runs to {date}, so it has no {month} {orders} yet.', { date: fmt.dateShort(through), month: G.monthName })
    : t('Month to date is the {orders} in your file dated {month}.', { month: G.monthName });
  const g = { admin: 'The goal was set by your admin.', lastYear: 'The goal is {month} last year in your file.', average: 'The goal is your average month over the last year in your file.' }[tr.goalSource] || '';
  return `${mtd} ${t(g, { month: G.monthName })}`;
}

/** Ahead, on or behind pace, as a ratio to the expected share. Absolute points would call everyone "on pace" early in the month. */
export function paceOf(pct, expected) {
  if (expected <= 0) return 'on';
  const r = pct / expected, gap = pct - expected;
  // Needs both a ratio and at least 2 points, so rounding on day 2 never flips the label.
  return r >= 1.05 && gap >= 2 ? 'ahead' : r < 0.92 && gap <= -2 ? 'behind' : 'on';
}

/** Estimated value of tasks the customer said yes to today. An estimate, shown apart from actuals. */
export function agreedValue(ctx) {
  const { data, m } = ctx;
  let v = 0;
  for (const p of data.planned) for (const a of p.actions) if (m.outcome(a.id)?.status === 'done') v += a.value || 0;
  return v;
}

/** When the main contact is in. Sample data, seeded per account so it never changes between runs. */
export function contactWindow(ctx, a) {
  const c = primary(a);
  // On a customer's own data we only know opening hours, so we never invent when a person leaves.
  if (a.fromImport) return { contact: c, first: firstName(c.name), start: a.hours[0], end: a.hours[1], early: false, known: false, hoursKnown: !!a.hoursKnown };
  const rng = createRng(`win|${ctx.data.seedKey}|${a.id}`);
  const open = Math.max(a.hours[0], 7 * 60);
  const start = open + rng.int(0, 4) * 15;
  const end = Math.min(a.hours[1], start + rng.int(8, 20) * 15);
  return { contact: c, first: firstName(c.name), start, end, early: end <= 13 * 60 };
}

/** Today's open stops in route order, with times, distance and value. */
export function todayStops(ctx) {
  const { data, m, country } = ctx;
  const open = data.planned.filter((p) => !m.closedToday(p.accountId)).map((p) => p.accountId);
  const { stops } = scheduleVisits(open, data.byId, data.city, country);
  return stops.map((st) => {
    const p = data.planned.find((x) => x.accountId === st.accountId);
    return { ...st, plan: p, account: data.byId[st.accountId], value: p.opportunity, top: topTasks(ctx, st.accountId)[0] };
  });
}

/** The AI's top three tasks for a stop, ranked by estimated value. The order draft is handled at wrap-up. */
export function topTasks(ctx, accountId, n = 3) {
  return ctx.m.actionsOf(accountId).filter((a) => a.kind === 'action').slice().sort((x, y) => (y.value || 0) - (x.value || 0)).slice(0, n);
}

/** Everything else the AI found for this stop, beyond the top three. */
export function otherTasks(ctx, accountId) {
  const top = new Set(topTasks(ctx, accountId).map((x) => x.id));
  return ctx.m.actionsOf(accountId).filter((a) => a.kind === 'action' && !top.has(a.id));
}

/** Plain task label: the action type in sentence case, with its product. */
export function taskLabel(ctx, it) {
  return ctx.t(it.title, it.vars);
}

/** One short reason for the Today list: the contact window when it matters, then the top task. */
export function stopLine(ctx, stop) {
  const w = contactWindow(ctx, stop.account);
  const parts = [];
  if (w.early && stop.start < w.end) parts.push(ctx.t('{name} in until {time}', { name: w.first, time: ctx.fmt.time(w.end) }));
  if (stop.top) parts.push(lowerFirst(ctx.t(stop.top.type)));
  return parts.join(' · ') || ctx.t('Routine {visit}');
}

/** A fuller reason for the Route list: why this stop sits where it does. */
export function routeReason(ctx, stop, i, stops) {
  const { t, fmt } = ctx;
  const w = contactWindow(ctx, stop.account);
  const ranked = stops.slice().sort((a, b) => b.value - a.value);
  const rank = ranked.findIndex((s) => s.accountId === stop.accountId);
  const out = [];
  if (w.early && stop.start < w.end) out.push(t('{name}, the {role}, is in until {time}.', { name: w.first, role: lowerFirst(t(w.contact.role)), time: fmt.time(w.end) }));
  else if (stop.start <= stop.account.hours[0] + 30) out.push(t('Opens at {time}, so you are there early.', { time: fmt.time(stop.account.hours[0]) }));
  if (rank === 0) out.push(t('Your biggest stop today.'));
  else if (i === 0) out.push(t('Closest to where you start.'));
  else if (stop.travelMin <= 10) out.push(t('{n} min from the last stop.', { n: stop.travelMin }));
  if (i === stops.length - 1) out.push(t('Last stop. Done by {time}.', { time: fmt.time(stop.end) }));
  if (!out.length) out.push(t('Fits between the stops around it.'));
  return out.join(' ');
}

/** One sentence on why the whole route runs in this order. */
export function whyOrder(ctx, stops) {
  const { t, fmt } = ctx;
  if (!stops.length) return '';
  const bits = [];
  if (stops.some((s) => contactWindow(ctx, s.account).early)) bits.push(t('see the decision makers while they are in'));
  const am = stops.filter((s) => s.start < 12 * 60).reduce((x, s) => x + s.value, 0);
  const total = stops.reduce((x, s) => x + s.value, 0);
  if (total && am / total >= 0.5) bits.push(t('do most of the money before noon'));
  bits.push(t('keep the driving short'));
  bits.push(t('finish by {time}', { time: fmt.time(stops.at(-1).end) }));
  return sentence(bits);
}

/** Heads-ups for Today: what changed, what shapes the route, what to bring. Cross-role notices come first. */
export function headsUps(ctx, stops) {
  const { t, fmt } = ctx;
  const out = [];
  const early = stops.map((s) => ({ s, w: contactWindow(ctx, s.account) })).filter(({ s, w }) => w.early && s.start < w.end).sort((a, b) => a.w.end - b.w.end)[0];
  if (early) out.push({ icon: 'user', tone: '', text: t('{name} at {account} leaves at {time}. That is why {account} comes early today.', { name: early.w.first, account: early.s.account.name, time: fmt.time(early.w.end) }) });
  const L = loadList(ctx, stops);
  const items = L.groups.reduce((n, g) => n + g.items.length, 0);
  const kStops = L.groups.filter((g) => g.accountId).length;
  if (items && kStops) out.push({ icon: 'brief', tone: '', text: t('{verb}: {n} things for {k} stops before you leave.', { verb: t(repOf(ctx.industry).bring), n: items, k: kStops }), href: '#/load' });
  const due = stops.filter((s) => s.account.lastVisitDays > 28);
  if (due.length) out.push({ icon: 'clock', tone: '', text: due[0].account.fromImport ? t(due[0].account.lastSeen === 'visit' ? 'Nothing on file from {account} for {n} days: no {order} and no {visit}.' : 'No {order} from {account} in {n} days, going by your file.', { account: due[0].account.name, n: due[0].account.lastVisitDays }) : t('Your last {visit} to {account} was {n} days ago.', { account: due[0].account.name, n: due[0].account.lastVisitDays }) });
  return out;
}

/** What to bring, built from today's tasks. Packed state lives in the session. */
export function loadList(ctx, stops = todayStops(ctx)) {
  const { t, industry } = ctx;
  const R = repOf(industry);
  const st = repState(ctx);
  const groups = [];
  for (const s of stops) {
    const items = [];
    for (const it of topTasks(ctx, s.accountId)) {
      const b = bringFor(ctx, it, s.account);
      if (b) items.push({ id: `${it.id}#bring`, ...b, packed: !!st.packed[`${it.id}#bring`] });
    }
    if (items.length) groups.push({ accountId: s.accountId, name: s.account.name, time: s.start, items });
  }
  groups.push({ accountId: null, name: t('Every stop'), time: null, items: R.every.map((x, i) => ({ id: `every#${i}`, text: t(x), why: '', packed: !!st.packed[`every#${i}`] })) });
  const all = groups.flatMap((g) => g.items);
  return { groups, packed: all.filter((x) => x.packed).length, total: all.length };
}

function bringFor(ctx, it, a) {
  const { t } = ctx;
  const R = repOf(ctx.industry);
  const v = it.vars || {};
  const product = v.product || '';
  const key = `${it.defId || ''} ${it.type || ''}`.toLowerCase();
  const photo = it.evidence === 'photo' ? ` ${t('Take a photo when it is done.')}` : '';
  if (/new|list|launch|intro|trial|sample|adopt/.test(key) && product) return { text: t('Samples of {product} and the sell sheet', { product }), why: t('{name} has not tried it yet.', { name: firstName(primary(a).name) }) + photo };
  if (/oos|stock|restock|replen|refill/.test(key) && product) return { text: t('Stock plan for {product}', { product }), why: (R.space ? t('Their {space} has gaps. Fix it today.', { space: R.spaceWord }) : t('They are running low.')) + photo };
  if (/display|promo|pos|signage|merch|feature|planogram|fixture/.test(key)) return { text: product ? t('Display kit for {product}', { product }) : t('Display kit'), why: t('Set it up on this stop.') + photo };
  if (/price|tag|ticket/.test(key)) return { text: t('Correct price tags'), why: t('The price shown is wrong.') + photo };
  if (/train|demo|brief|educat/.test(key)) return { text: t('Demo or training material'), why: t('Short session with the team.') };
  if (product) return { text: t('Sell sheet for {product}', { product }), why: lowerFirst(t(it.type)) + '.' };
  return null;
}

/** Account trend from the last three orders: positive is growing. Sample data. */
export function trendOf(ctx, accountId) {
  return signals(ctx)[accountId]?.trend ?? 0;
}

export const lowerFirst = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const sentence = (bits) => (bits.length > 1 ? `${bits.slice(0, -1).join(', ')} and ${bits.at(-1)}.` : `${bits[0]}.`).replace(/^./, (c) => c.toUpperCase());

// ---- Deals: where each new or focus product stands at each account. Sample data, seeded per pair. ----

const NEXT_STEP = [
  'Pitch it on the next {visit}', 'Offer a trial', 'Ask for a small first {order}',
  'Confirm the start date', 'Check the first repeat {order}', 'Keep it growing',
];

/** All open deals in the territory: one per account and new or focus offering. Cached on the context. */
export function deals(ctx) {
  if (ctx._deals) return ctx._deals;
  const { data, industry } = ctx;
  const R = repOf(industry);
  const st = repState(ctx);
  const catalog = data.catalogOfferings || industry.offerings || [];
  const custom = (st.customDeals || []).map((c) => {
    const account = data.byId[c.accountId] || data.accounts[0];
    const offering = catalog.find((o) => o.id === c.offeringId) || { id: c.offeringId || 'custom', name: c.offeringName || 'Custom' };
    const stage = Math.max(0, Math.min(5, Number(c.stage) || 1));
    const planned = data.planned.some((p) => p.accountId === account?.id);
    return {
      id: c.id, accountId: account.id, account, offering, stage, stageName: R.stages[stage],
      value: Math.max(0, Number(c.value) || 0), days: 0, stuck: false, task: null, planned,
      blockerIdx: null, blocker: null, next: c.note || NEXT_STEP[stage], custom: true,
    };
  });
  // Deal stages are sample data. A customer's own file has no stages, so only session-logged opportunities show.
  if (data.imported) { ctx._deals = custom; return ctx._deals; }
  const offers = (industry.offerings || []).filter((o) => o.status === 'new' || o.status === 'focus');
  const out = [...custom];
  for (const a of data.accounts) {
    const planned = data.planned.find((p) => p.accountId === a.id);
    for (const o of offers) {
      const rng = createRng(`deal|${data.seedKey}|${a.id}|${o.id}`);
      if (!rng.chance(o.status === 'new' ? 0.75 : 0.45)) continue;
      const task = planned?.actions.find((x) => x.offeringId === o.id);
      let stage = task ? rng.int(1, 3) : rng.pick([0, 0, 0, 1, 1, 2, 3, 4, 4, 5]);
      const value = task?.value || Math.round((o.price || 20) * rng.int(4, 24));
      const days = stage === 0 ? 0 : rng.int(2, 30);
      out.push({
        id: `${a.id}:${o.id}`, accountId: a.id, account: a, offering: o, stage, stageName: R.stages[stage], value,
        days, stuck: stage >= 1 && stage <= 3 && days > 14, task, planned: !!planned,
        blockerIdx: stage >= 1 && stage <= 3 ? rng.int(0, R.notYet.length - 1) : null,
        next: NEXT_STEP[stage],
      });
      const d = out.at(-1);
      d.blocker = d.blockerIdx == null ? null : R.notYet[d.blockerIdx];
    }
  }
  ctx._deals = out;
  return out;
}

/** The deal behind a task, if the task is about an offering. */
export const dealFor = (ctx, accountId, offeringId) => deals(ctx).find((d) => d.accountId === accountId && d.offering.id === offeringId) || null;

/** The pack's talking point for a task, filled in with the task's values. */
export function talkFor(ctx, it) {
  const def = actionDef(ctx.industry, it.defId);
  const line = def?.talk?.[0];
  return line ? ctx.t(line, it.vars) : '';
}

/** Value the rep could still reach at this stop, and value agreed so far. Estimates from task values. */
export function visitMoney(ctx, accountId) {
  const tasks = topTasks(ctx, accountId);
  const yes = tasks.filter((x) => ctx.m.outcome(x.id)?.status === 'done');
  return { could: tasks.reduce((s, x) => s + (x.value || 0), 0), sofar: yes.reduce((s, x) => s + (x.value || 0), 0), yes, tasks };
}

/** Plain-words tag for how this account is supplied, shown only where delivery is physical. */
export function supplyTag(ctx) {
  const plain = { dsd: 'Delivered off the truck', non_dsd: 'Ships from the warehouse', distributor: 'Goes through the distributor', direct: 'Sold direct', eb2b: 'Orders online' };
  // The demo defaults to delivery off the truck; that is only plausible for packs that resell physical goods.
  const set = ctx.app?.config?.rtm || ctx.rtm;
  if (!set || !plain[set] || !(ctx.industry.execution?.fulfillment?.physical ?? true)) return '';
  if (set === 'dsd' && !repOf(ctx.industry).resale) return '';
  return plain[set];
}
