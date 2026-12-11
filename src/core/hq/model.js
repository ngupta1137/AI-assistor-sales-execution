// Head office model: one store state, generated once per territory seed, that every head office
// view reads. Push orders, fulfillment gaps and field signals all come from the same state, so
// the views tell one story. Rep captures from the visit override the generated levels.
//
// Sample data only. Rules, not a trained model: every recommendation shows the numbers it used.

import { createRng, hashString } from '../rng.js';
import { capturesVersion, latestFor, loadCaptures, BLOCKERS } from './signals.js';

const DAY = 86400000;
const WEEKS = 8;
export const REASONS = {
  launch: 'New product allocation',
  promo: 'National promotion',
  topoff: 'HQ top-off',
};
export const CATEGORIES = {
  refused: '{Account} refused', backfull: '{Back} full', alloc: 'Allocation cut', price: 'Price or promo issue',
  competitor: 'Competitor display blocking', out: 'Out on the {front}',
};
/** Variance reasons between ordered and shipped. The fill-rate label comes from the pack. */
export const varianceLabel = (hq, id) => ({ allocation: 'Allocation cut', warehouse: 'Warehouse short', cfr: hq.H.cfrLabel }[id] || '');

export const hasHq = (industry) => !!industry?.hq;

/** Text function with the head office words of the pack ({chain}, {front}, {back}, {unit}, {push}). */
export function hqText(ctx) {
  const w = ctx.industry.hq?.words || {};
  return (s, vars = {}) => ctx.t(s, { ...w, ...vars });
}

/** Stock level from units against capacity. */
export function levelOf(units, cap) {
  if (units <= 0) return 'out';
  const r = units / Math.max(1, cap);
  if (r < 0.35) return 'low';
  if (r < 0.9) return 'ok';
  return 'full';
}

/** Brands: the first word of each sellable product name, up to five. */
function brandsOf(industry) {
  const out = [];
  for (const o of industry.offerings) {
    if (o.kind === 'demo' || o.kind === 'equipment' || !o.price) continue;
    const name = o.name.split(' ')[0];
    let b = out.find((x) => x.name === name);
    if (!b) { if (out.length >= 5) continue; b = { id: name.toLowerCase(), name, offerings: [] }; out.push(b); }
    b.offerings.push(o);
  }
  for (const b of out) b.price = b.offerings.reduce((s, o) => s + o.price, 0) / b.offerings.length;
  return out;
}

/** Point stock state into units on the front and in the back for a target level. */
function unitsFor(level, cap, rng) {
  if (level === 'out') return 0;
  if (level === 'low') return Math.max(1, Math.round(cap * rng.float(0.12, 0.3)));
  if (level === 'ok') return Math.round(cap * rng.float(0.45, 0.8));
  return cap;
}

function build(ctx) {
  const { industry, country, data, fmt } = ctx;
  const H = industry.hq;
  const today = fmt.today instanceof Date ? fmt.today : new Date();
  const rng = createRng(`hq|${data.seedKey}`);
  const brands = brandsOf(industry);
  const repCity = data.imported ? null : data.city?.name;
  const territories = country.cities.map((c) => ({ id: c.name, name: c.name, areas: c.areas, rep: c.name === repCity }));
  const chains = H.chains;

  // Reporters per territory: the rep's own team where the rep works, generated names elsewhere.
  const usedNames = new Set((data.reps || []).map((r) => r.name || r));
  const genName = () => {
    for (let i = 0; i < 40; i++) {
      const n = `${rng.pick(country.firstNames)} ${rng.pick(country.lastNames)}`;
      if (!usedNames.has(n)) { usedNames.add(n); return n; }
    }
    return `${rng.pick(country.firstNames)} ${rng.pick(country.lastNames)}`;
  };
  for (const tr of territories) tr.reps = tr.rep ? (data.reps || [data.rep]).map((r) => r.name || r) : [genName(), genName(), genName()];

  // Stores.
  const stores = [];
  for (const tr of territories) {
    if (tr.rep) {
      for (const a of data.accounts.filter((x) => H.chainSegments.includes(x.segmentId))) {
        const ch = chains[hashString(a.id) % chains.length];
        stores.push({ id: `S-${a.id}`, accountId: a.id, name: a.name, area: a.area, territory: tr.id, chain: ch.id, size: a.key ? 'large' : 'small' });
      }
    } else {
      chains.forEach((ch, ci) => {
        for (let k = 0; k < 3; k++) {
          const area = tr.areas[(ci + k * 2) % tr.areas.length];
          stores.push({ id: `S-${hashString(`${tr.id}|${ch.id}|${k}`).toString(36)}`, name: `${ch.short} ${area}`, area, territory: tr.id, chain: ch.id, size: k === 0 || rng.chance(0.35) ? 'large' : 'small' });
        }
      });
    }
  }
  stores.forEach((s, i) => { const reps = territories.find((t) => t.id === s.territory).reps; s.reporter = reps[i % reps.length]; });

  // Stock state per store and brand.
  for (const s of stores) {
    s.brands = {};
    for (const b of brands) {
      const [lo, hi] = H.rate[s.size];
      const rate = rng.int(lo, hi);
      const frontCap = Math.max(2, Math.round(rate * rng.float(1, 1.5)));
      const backCap = Math.max(3, Math.round(rate * rng.float(2.5, 3.5)));
      const fl = rng.chance(0.04) ? 'out' : rng.chance(0.08) ? 'low' : rng.chance(0.15) ? 'full' : 'ok';
      const bl = rng.chance(0.15) ? 'low' : 'ok';
      s.brands[b.id] = { rate, frontCap, backCap, front: unitsFor(fl, frontCap, rng), back: unitsFor(bl, backCap, rng) };
    }
  }

  // Scenarios, assigned so the story is always present.
  //   A: supply shortfall, late backorder, then an HQ top-off into a full back room.
  //   B: supply shortfall still open, HQ top-off is justified.
  //   C: uniform launch allocation into a small store that cannot hold it.
  //   D: national promotion into a large store that can.
  //   F: rep orders below sales, HQ top-off is justified and the gap is ordering.
  //   P: demo store in the rep's own route: shortfall, top-off planned, back room not yet reported.
  const order = rng.shuffle(stores);
  const firstStop = data.imported ? null : (data.planned || []).map((p) => stores.find((s) => s.accountId === p.accountId)).find(Boolean);
  if (firstStop) firstStop.scenario = 'P';
  const assign = (tag, n, pred) => { const list = order.filter((s) => !s.scenario && pred(s)).slice(0, n); list.forEach((s) => { s.scenario = tag; }); };
  const N = stores.length;
  assign('A', Math.max(4, Math.round(N * 0.18)), () => true);
  assign('B', Math.max(3, Math.round(N * 0.1)), () => true);
  assign('C', Math.max(4, Math.round(N * 0.12)), (s) => s.size === 'small');
  assign('D', Math.max(4, Math.round(N * 0.12)), (s) => s.size === 'large');
  assign('F', 2, () => true);
  for (const s of stores) s.scenario ||= 'N';

  // Weeks: 0 is the oldest, 7 is the last seven days.
  const weekStart = (w) => new Date(today.getTime() - (WEEKS - w) * 7 * DAY);
  const launch = brands.flatMap((b) => b.offerings.filter((o) => o.status === 'new').map((o) => ({ o, b })))[0] || { o: brands[0].offerings[0], b: brands[0] };
  const promo = brands.flatMap((b) => b.offerings.filter((o) => o.status === 'focus').map((o) => ({ o, b })))[0] || { o: brands[0].offerings[0], b: brands[0] };

  // Allocation cuts hit one chain, warehouse shortages one territory: causes are shared, not per store.
  const cutChain = chains[hashString(`${data.seedKey}|cut`) % chains.length].id;
  const shortTerr = territories[hashString(`${data.seedKey}|wh`) % territories.length].id;
  const reasonFor = (s) => (s.chain === cutChain ? 'allocation' : s.territory === shortTerr ? 'warehouse' : rng.chance(0.5) ? 'allocation' : 'warehouse');

  const pushes = [];
  const signals = [];
  const sig = (s, brand, category, text, daysAgo, extra = {}) => signals.push({
    id: `F${signals.length + 1}`, storeId: s.id, chain: s.chain, territory: s.territory, brand, category, text,
    date: new Date(today.getTime() - daysAgo * DAY), reporter: s.reporter, source: 'sample', ...extra,
  });
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const dayInMonth = (lo, hi) => {
    const d = new Date(monthStart.getTime() + rng.int(lo, hi) * DAY);
    return d;
  };

  for (const s of stores) {
    const focus = s.scenario === 'C' ? launch.b : s.scenario === 'D' ? promo.b : rng.pick(brands);
    s.focus = focus.id;
    const st = s.brands[focus.id];
    const demand = brands.reduce((sum, b) => sum + s.brands[b.id].rate, 0);
    // Weekly ordered, shipped and received.
    let backlog = 0;
    s.weeks = [];
    for (let w = 0; w < WEEKS; w++) {
      const underOrder = s.scenario === 'F' && w >= 3;
      let ordered = Math.round(demand * rng.float(0.92, 1.1) * (underOrder ? rng.float(0.55, 0.68) : 1));
      let fill = rng.float(0.95, 1);
      let reason = fill < 0.985 ? 'cfr' : null;
      const short = ['A', 'B', 'P'].includes(s.scenario) && w >= 3 && w <= 5;
      const stillShort = s.scenario === 'B' && w >= 6;
      if (short || stillShort) { fill = rng.float(0.55, 0.72); reason = reasonFor(s); }
      let shipped = short || stillShort ? Math.floor(ordered * fill) : Math.round(ordered * fill);
      let late = 0;
      if (s.scenario === 'A' && w === 7) { late = Math.round(backlog * 0.85); backlog = 0; }
      else backlog += ordered - shipped;
      shipped += late;
      const received = shipped - (rng.chance(0.08) ? 1 : 0);
      s.weeks.push({ w, start: weekStart(w), ordered, shipped, received, reason: shipped - late < ordered ? reason : null, late });
    }
    s.demand = demand;

    // Current stock state for the focus brand follows the scenario.
    if (s.scenario === 'A') { st.back = st.backCap; st.front = st.frontCap; }
    if (s.scenario === 'B') { st.back = 0; st.front = 0; }
    if (s.scenario === 'P') { st.back = Math.round(st.backCap * 0.6); st.front = Math.round(st.frontCap * 0.7); }
    if (s.scenario === 'F') { st.back = 0; st.front = Math.round(st.frontCap * 0.25); }

    // Push orders this month.
    const mk = (reason, offering, qty, date) => pushes.push({
      id: `N${String(pushes.length + 1).padStart(3, '0')}`, storeId: s.id, chain: s.chain, territory: s.territory,
      reason, brand: focus.id, offering: offering.id, offeringName: offering.name, qty, date, shipped: date <= today,
    });
    const anyOffer = focus.offerings[0];
    // A: the rep reports the full back room first; the top-off lands after it (shipped or about to).
    const aFull = rng.int(4, 8);
    if (s.scenario === 'A') mk('topoff', anyOffer, Math.round(st.rate * rng.float(2.2, 3.2)), new Date(today.getTime() + (rng.chance(0.5) ? -rng.int(0, aFull - 2) : rng.int(1, 6)) * DAY));
    if (s.scenario === 'B') mk('topoff', anyOffer, Math.round(st.rate * rng.float(1.6, 2.2)), dayInMonth(2, 9));
    if (s.scenario === 'F') mk('topoff', anyOffer, Math.round(st.rate * rng.float(1.5, 2)), dayInMonth(1, 8));
    if (s.scenario === 'P') mk('topoff', anyOffer, Math.round(st.rate * rng.float(1.6, 2.2)), new Date(today.getTime() + 3 * DAY));
    if (s.scenario === 'C') mk('launch', launch.o, H.launchQty, dayInMonth(4, 14));
    if (s.scenario === 'D') mk('promo', promo.o, Math.round(st.rate * rng.float(1.2, 1.8)), dayInMonth(8, 18));
    if (s.scenario === 'N' && rng.chance(0.25)) mk('promo', promo.o, Math.max(1, Math.round(s.brands[promo.b.id].rate * 1.2)), dayInMonth(8, 18));
    if (s.scenario === 'N' && s.size === 'large' && rng.chance(0.3)) mk('launch', launch.o, H.launchQty, dayInMonth(4, 14));

    // Field signals, from the same state.
    const sumW = (a, b, k) => s.weeks.slice(a, b + 1).reduce((x, y) => x + y[k], 0);
    if (['A', 'B', 'P'].includes(s.scenario)) {
      sig(s, focus.id, 'alloc', `Ordered {o}, received {r}. ${s.weeks[4].reason === 'warehouse' ? 'Warehouse short.' : 'Allocation cut.'}`, rng.int(18, 26), { vars: { o: sumW(3, 5, 'ordered'), r: sumW(3, 5, 'received') } });
    }
    if (s.scenario === 'A') {
      sig(s, focus.id, 'backfull', '{Back} full. Late backorder arrived this week.', aFull, { back: 'full' });
      if (rng.chance(0.55)) sig(s, focus.id, 'refused', '{Account} refused extra {units} of {brand}. {Back} full.', rng.int(0, aFull - 1));
    }
    if (s.scenario === 'B') sig(s, focus.id, 'out', '{Brand} out on the {front}. Facings expanded to cover the gap, not restored.', rng.int(1, 5), { front: 'out' });
    if (s.scenario === 'C' && rng.chance(0.6)) sig(s, launch.b.id, 'competitor', 'No {front} space for the new line. Competitor display holds the end.', rng.int(1, 9));
    if (s.scenario === 'C' && rng.chance(0.4)) sig(s, launch.b.id, 'backfull', '{Back} has no room for a full launch allocation.', rng.int(1, 9), { back: 'full' });
    if (s.scenario === 'D' && rng.chance(0.35)) sig(s, promo.b.id, 'price', 'Promo price not loaded in the {account} system yet.', rng.int(0, 6));
    if (s.scenario === 'N' && rng.chance(0.08)) sig(s, rng.pick(brands).id, 'price', '{Front} price does not match the promotion.', rng.int(3, 20));
  }

  return { H, brands, territories, chains, stores, pushes, signals, today, weekStart, cutChain, shortTerr, launch, promo };
}

/** Head office data for this territory seed, rebuilt only when a rep capture changes. */
export function hqFor(ctx) {
  const ver = capturesVersion(ctx.data.seedKey);
  const cache = (ctx.data._hq ||= {});
  if (cache.ver === ver && cache.val) return cache.val;
  const base = cache.base || (cache.base = build(ctx));
  const val = applyCaptures(ctx, base);
  cache.ver = ver; cache.val = val;
  return val;
}

/** Rep captures replace generated levels for that store and brand, and join the feed as new signals. */
function applyCaptures(ctx, base) {
  const caps = loadCaptures(ctx.data.seedKey);
  if (!caps.length) return base;
  const stores = base.stores.map((s) => ({ ...s, brands: Object.fromEntries(Object.entries(s.brands).map(([k, v]) => [k, { ...v }])) }));
  const byAcc = Object.fromEntries(stores.filter((s) => s.accountId).map((s) => [s.accountId, s]));
  const signals = base.signals.slice();
  const repName = ctx.data.rep?.name;
  for (const c of caps) {
    const s = byAcc[c.accountId];
    if (!s) continue;
    const date = new Date(c.at);
    if (c.blocker) {
      const b = BLOCKERS.find((x) => x.id === c.blocker);
      signals.push({ id: `L${signals.length}`, storeId: s.id, chain: s.chain, territory: s.territory, brand: c.brand, category: c.blocker, text: b ? b.label : c.blocker, date, reporter: repName, source: 'live' });
    }
    if (c.front || c.back) {
      const field = c.front ? 'front' : 'back';
      const level = c[field];
      signals.push({ id: `L${signals.length}`, storeId: s.id, chain: s.chain, territory: s.territory, brand: c.brand, category: level === 'out' && field === 'front' ? 'out' : level === 'full' && field === 'back' ? 'backfull' : 'level', text: `{${field === 'front' ? 'Front' : 'Back'}}: {level}`, vars: { level }, date, reporter: repName, source: 'live', [field]: level });
    }
  }
  // Latest capture per brand sets the level used by recommendations.
  for (const s of stores.filter((x) => x.accountId)) {
    const latest = latestFor(ctx.data.seedKey, s.accountId);
    for (const [brand, v] of Object.entries(latest)) {
      const st = s.brands[brand];
      if (!st) continue;
      if (v.front) { st.front = repLevelUnits(v.front, st.frontCap); st.frontReported = v.front; }
      if (v.back) { st.back = repLevelUnits(v.back, st.backCap); st.backReported = v.back; st.backReportedAt = v.at; }
    }
  }
  return { ...base, stores, signals };
}
const repLevelUnits = (level, cap) => ({ out: 0, low: Math.max(1, Math.round(cap * 0.2)), ok: Math.round(cap * 0.6), full: cap }[level]);

/** Latest back level a rep reported for this store and brand before a date, from the feed. */
export function repBackReport(hq, store, brand, before) {
  const st = store.brands[brand];
  if (st?.backReported) return { level: st.backReported, date: new Date(st.backReportedAt), live: true };
  const hit = hq.signals.filter((x) => x.storeId === store.id && x.brand === brand && x.back && x.date <= before)
    .sort((a, b) => b.date - a.date)[0];
  return hit ? { level: hit.back, date: hit.date, live: false } : null;
}

/**
 * The recommendation for one push order. Rules, with every number shown:
 *   room   = free space on the front and in the back
 *   ceiling = weekly sales x the weeks-of-supply ceiling, less stock on hand
 *   absorb = the smaller of room and ceiling
 *   A rep report of a full back room holds the push, whatever the numbers say.
 */
export function recommend(hq, push, qtyOverride) {
  const s = hq.stores.find((x) => x.id === push.storeId);
  const st = s.brands[push.brand];
  const qty = qtyOverride == null ? push.qty : qtyOverride;
  const onHand = st.front + st.back;
  const room = Math.max(0, st.frontCap - st.front) + Math.max(0, st.backCap - st.back);
  const ceiling = Math.max(0, Math.round(st.rate * hq.H.maxWeeks) - onHand);
  const absorb = Math.min(room, ceiling);
  const report = repBackReport(hq, s, push.brand, push.shipped ? push.date : new Date(hq.today.getTime() + 86400000));
  const repFull = report?.level === 'full';
  let action; let cut = 0;
  if (repFull || absorb <= 0) action = 'hold';
  else if (qty <= absorb) action = 'push';
  else if (absorb >= Math.max(1, qty * 0.25)) { action = 'reduce'; cut = qty - absorb; }
  else action = 'hold';
  const keep = action === 'push' ? qty : action === 'reduce' ? absorb : 0;
  const excess = Math.max(0, qty - (repFull ? 0 : absorb));
  const brand = hq.brands.find((b) => b.id === push.brand);
  const unitPrice = brand.offerings.find((o) => o.id === push.offering)?.price || brand.price;
  const projected = onHand + qty;
  return {
    store: s, st, qty, onHand, room, ceiling, absorb, report, repFull, action, cut, keep, excess,
    risk: excess * unitPrice * hq.H.returnShare, unitPrice,
    conflict: repFull, projected, weeks: st.rate ? projected / st.rate : 0, weeksNow: st.rate ? onHand / st.rate : 0,
  };
}

/** Store fulfillment over the last n weeks, with the main variance reason. */
export function fillFor(store, weeks = 8) {
  const ws = store.weeks.slice(-weeks);
  const ordered = ws.reduce((a, w) => a + w.ordered, 0);
  const shipped = ws.reduce((a, w) => a + w.shipped, 0);
  const received = ws.reduce((a, w) => a + w.received, 0);
  const counts = {};
  for (const w of ws) if (w.reason) counts[w.reason] = (counts[w.reason] || 0) + (w.ordered - (w.shipped - w.late));
  const reason = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  return { ordered, shipped, received, rate: ordered ? received / ordered : 1, reason, late: ws.reduce((a, w) => a + w.late, 0) };
}

/**
 * Why a top-off followed: supply shortfall (three weeks below 80% fill, rep orders at or above 90%
 * of sales) or rep orders below sales. Null when no top-off was pushed.
 */
export function topoffCause(hq, store) {
  const top = hq.pushes.find((p) => p.storeId === store.id && p.reason === 'topoff');
  if (!top) return null;
  const ws = store.weeks.slice(2, 7);
  let run = 0; let best = 0;
  for (const w of ws) { run = w.received / Math.max(1, w.ordered) < 0.8 ? run + 1 : 0; best = Math.max(best, run); }
  const orderedVsDemand = ws.reduce((a, w) => a + w.ordered, 0) / (store.demand * ws.length);
  if (best >= 2 && orderedVsDemand >= 0.9) return { kind: 'supply', push: top, orderedVsDemand };
  if (orderedVsDemand < 0.8) return { kind: 'ordering', push: top, orderedVsDemand };
  return { kind: 'other', push: top, orderedVsDemand };
}

/** Filter helpers shared by the views. */
export function scope(hq, { chain = 'all', territory = 'all' } = {}) {
  const inScope = (x) => (chain === 'all' || x.chain === chain) && (territory === 'all' || x.territory === territory);
  return { stores: hq.stores.filter(inScope), pushes: hq.pushes.filter(inScope), signals: hq.signals.filter(inScope) };
}

/** Headline measures for a scope. Visits are planned weekly for large stores, every two weeks for small. */
export function kpis(hq, sc, seed) {
  const rng = createRng(`hqv|${seed}`);
  let planned = 0; let done = 0; let visitedStores = 0;
  for (const s of hq.stores) {
    const p = s.size === 'large' ? 4 : 2;
    const miss = s.scenario === 'N' ? (rng.chance(0.25) ? 1 : 0) : rng.chance(0.4) ? 1 : 0;
    const gone = s.size === 'small' && rng.chance(0.06) ? p : 0;
    s.visitsPlanned = p; s.visitsDone = Math.max(0, p - miss - gone);
  }
  for (const s of sc.stores) { planned += s.visitsPlanned; done += s.visitsDone; if (s.visitsDone > 0) visitedStores++; }
  const last4 = sc.stores.map((s) => fillFor(s, 4));
  const ordered = last4.reduce((a, f) => a + f.ordered, 0);
  const received = last4.reduce((a, f) => a + f.received, 0);
  const cells = sc.stores.flatMap((s) => Object.values(s.brands));
  const out = cells.filter((c) => c.front <= 0).length;
  const month = hq.today.getMonth();
  return {
    planned, done, coverage: sc.stores.length ? visitedStores / sc.stores.length : 0, count: sc.stores.length,
    ordered, received, fillRate: ordered ? received / ordered : 0, oosRate: cells.length ? out / cells.length : 0,
    pushed: sc.pushes.filter((p) => p.date.getMonth() === month).reduce((a, p) => a + p.qty, 0),
    pushCount: sc.pushes.length,
  };
}

/** Weekly ordered and received for a scope, for the trend chart. */
export function weekly(hq, sc) {
  return Array.from({ length: WEEKS }, (_, w) => ({
    start: hq.weekStart(w),
    ordered: sc.stores.reduce((a, s) => a + s.weeks[w].ordered, 0),
    received: sc.stores.reduce((a, s) => a + s.weeks[w].received, 0),
  }));
}

export const chainName = (hq, id) => hq.chains.find((c) => c.id === id)?.name || id;
export const brandName = (hq, id) => hq.brands.find((b) => b.id === id)?.name || id;
export const storeOf = (hq, id) => hq.stores.find((s) => s.id === id);
