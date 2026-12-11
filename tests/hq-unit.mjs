// Head office layer checks. No browser.
//  - only packs that sell through chains get the head office role and screens
//  - one story: conflicts, supply shortfalls and field signals come from the same state
//  - every recommendation follows its stated rule; a reported full back room always holds
//  - a rep tap in the visit flows to the feed and flips the recommendation for that push
//  - aggregate only: no ranking, names masked under works council rules
//  - screens read cleanly in every country: no raw tokens, gaps or long dashes
// Run: node tests/hq-unit.mjs (part of npm run test:static)

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

const { INDUSTRIES, COUNTRIES } = await import('../src/packs/index.js');
const { buildContext } = await import('../src/core/app.js');
const { personasFor } = await import('../src/core/personas.js');
const M = await import('../src/core/hq/model.js');
const { capture, clearCaptures } = await import('../src/core/hq/signals.js');
const hqScreen = await import('../src/core/screens/hq.js');
const nasScreen = await import('../src/core/screens/nas.js');
const fillScreen = await import('../src/core/screens/fill.js');
const visitScreen = await import('../src/core/screens/visit.js');

const failures = [];
let checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) failures.push(msg); };
const text = (html) => html.replace(/<[^>]+>/g, ' ');
const clean = (s, tag) => {
  ok(!/\{[A-Za-z]+\}/.test(s), `${tag}: raw token ${(s.match(/.{0,30}\{[A-Za-z]+\}.{0,20}/) || [])[0]}`);
  ok(!/undefined|NaN|\[object/.test(s), `${tag}: gap in text ${(s.match(/.{0,30}(undefined|NaN|\[object).{0,20}/) || [])[0]}`);
  ok(!/[—–]/.test(s), `${tag}: long dash`);
};

const HQ_PACKS = INDUSTRIES.filter((p) => p.hq);
ok(HQ_PACKS.map((p) => p.id).sort().join() === 'cpg,electronics', 'head office layer is on for consumer goods and electronics only');
for (const p of INDUSTRIES) ok(personasFor(p).includes('hq') === !!p.hq, `${p.id}: head office role only where the pack sells through chains`);

for (const p of INDUSTRIES.filter((x) => !x.hq)) {
  const ctx = buildContext(p.id, 'US'); ctx.persona = 'hq'; ctx.ui = {};
  ok(/does not sell through chains/.test(text(hqScreen.render(ctx))), `${p.id}: head office screen explains it is off`);
  ok(!/stock-check/.test(visitScreen.render(ctx, [ctx.data.planned[0].accountId])), `${p.id}: no stock check in the visit`);
}

for (const ind of HQ_PACKS) for (const ctry of COUNTRIES) {
  const tag = `${ind.id}x${ctry.id}`;
  const ctx = buildContext(ind.id, ctry.id); ctx.persona = 'hq'; ctx.ui = {};
  clearCaptures(ctx.data.seedKey);
  delete ctx.data._hq;
  const hq = M.hqFor(ctx);
  const again = M.hqFor({ ...ctx, data: { ...ctx.data, _hq: undefined } });
  ok(JSON.stringify(hq.pushes) === JSON.stringify(again.pushes) && JSON.stringify(hq.signals) === JSON.stringify(again.signals), `${tag}: head office data is deterministic`);

  // One story.
  const recs = hq.pushes.map((p) => ({ p, r: M.recommend(hq, p) }));
  const conflicts = recs.filter((x) => x.r.conflict);
  ok(conflicts.length >= 4, `${tag}: at least four pushes into a back room reported full (${conflicts.length})`);
  for (const { p, r } of conflicts) {
    ok(r.action === 'hold', `${tag}: ${p.id} conflict must hold`);
    const sig = hq.signals.find((s) => s.storeId === p.storeId && s.brand === p.brand && s.back === 'full');
    ok(!!sig, `${tag}: ${p.id} conflict has a field signal in the feed`);
    if (sig && p.shipped) ok(sig.date <= p.date, `${tag}: ${p.id} the full report comes before the shipped push`);
  }
  const causes = hq.stores.map((s) => M.topoffCause(hq, s)).filter(Boolean);
  ok(causes.filter((c) => c.kind === 'supply').length >= 3, `${tag}: top-offs after a supply shortfall are present`);
  ok(causes.filter((c) => c.kind === 'ordering').length >= 1, `${tag}: a top-off after low ordering is present, so the view is not one-sided`);
  for (const s of hq.stores.filter((x) => ['A', 'B'].includes(x.scenario))) {
    ok(hq.signals.some((g) => g.storeId === s.id && g.category === 'alloc'), `${tag}: shortfall store ${s.name} has an allocation signal`);
    ok(s.weeks.slice(3, 6).every((w) => w.received / w.ordered < 0.8), `${tag}: shortfall store ${s.name} shows the gap in fulfillment`);
  }
  ok(recs.some((x) => x.r.action === 'push') && recs.some((x) => x.r.action === 'reduce'), `${tag}: recommendations include push and reduce, not only hold`);

  // Rules hold for every push and a range of what-if quantities.
  for (const { p } of recs) for (const q of [0, 1, p.qty, p.qty * 2]) {
    const r = M.recommend(hq, p, q);
    if (r.repFull) ok(r.action === 'hold', `${tag}: ${p.id} reported full must hold at ${q}`);
    else if (r.action === 'push') ok(q <= r.absorb, `${tag}: ${p.id} push only within what the store absorbs`);
    else if (r.action === 'reduce') ok(r.cut === q - r.absorb && r.absorb > 0, `${tag}: ${p.id} reduce cuts to what it absorbs`);
    ok(r.risk >= 0 && Number.isFinite(r.weeks), `${tag}: ${p.id} risk and weeks are numbers`);
    ok(Math.abs(r.projected - (r.onHand + q)) < 1e-9, `${tag}: ${p.id} projected stock is on hand plus the push`);
  }

  // Measures.
  const k = M.kpis(hq, M.scope(hq), ctx.data.seedKey);
  ok(k.done <= k.planned && k.coverage >= 0 && k.coverage <= 1 && k.fillRate > 0.5 && k.fillRate < 1.1 && k.oosRate >= 0 && k.oosRate < 0.2, `${tag}: measures in range`);
  ok(k.pushed === hq.pushes.filter((x) => x.date.getMonth() === hq.today.getMonth()).reduce((a, x) => a + x.qty, 0), `${tag}: pushed this month adds up`);
  for (const ch of hq.chains) {
    const sc = M.scope(hq, { chain: ch.id });
    ok(sc.stores.length > 0 && sc.stores.every((s) => s.chain === ch.id), `${tag}: chain filter`);
  }

  // Screens, with every push opened once.
  const u = (ctx.ui.hq = { chain: 'all', territory: 'all', cat: 'all', reason: 'all', view: 'all', open: null, qty: {}, feedAll: true });
  clean(text(hqScreen.render(ctx)), `${tag} hq`);
  clean(text(fillScreen.render(ctx)), `${tag} fill`);
  for (const p of hq.pushes) { u.open = p.id; clean(text(nasScreen.render(ctx)), `${tag} nas ${p.id}`); }
  u.open = null;
  const hqTxt = text(hqScreen.render(ctx));
  ok(!/leaderboard|rank(ed|ing)? of/i.test(hqTxt.replace(/There is no ranking/, '')), `${tag}: no ranking language`);
  const masked = ['DE', 'FR'].includes(ctry.id);
  const anyName = hq.territories.flatMap((x) => x.reps).some((n) => hqTxt.includes(n));
  ok(masked ? !anyName : anyName, `${tag}: reporter names ${masked ? 'masked under works council rules' : 'shown as the source'}`);

  // Round trip: a rep tap in the visit flips the push for that store.
  const P = hq.stores.find((s) => s.scenario === 'P');
  if (P) {
    const push = hq.pushes.find((x) => x.storeId === P.id);
    ok(!M.recommend(hq, push).conflict, `${tag}: demo push starts without a conflict`);
    const vis = text(visitScreen.render({ ...ctx, persona: 'rep', ui: { stockOpen: true } }, [P.accountId]));
    ok(/Stock check/.test(vis), `${tag}: stock check shows in the visit`);
    clean(vis, `${tag} visit`);
    capture(ctx.data.seedKey, { accountId: P.accountId, brand: push.brand, field: 'back', value: 'full' });
    capture(ctx.data.seedKey, { accountId: P.accountId, brand: 'all', field: 'blocker', value: 'refused' });
    const hq2 = M.hqFor(ctx);
    const r2 = M.recommend(hq2, push);
    ok(r2.conflict && r2.action === 'hold', `${tag}: rep tap of a full back room holds the push`);
    ok(hq2.signals.filter((s) => s.source === 'live').length === 2, `${tag}: both taps reach the field voice feed`);
    clean(text(hqScreen.render(ctx)), `${tag} hq after taps`);
    capture(ctx.data.seedKey, { accountId: P.accountId, brand: push.brand, field: 'back', value: 'full' });
    ok(!M.recommend(M.hqFor(ctx), push).conflict, `${tag}: tapping again undoes it`);
    clearCaptures(ctx.data.seedKey);
  } else ok(ctx.data.imported, `${tag}: demo store in the rep route`);
}

if (failures.length) {
  console.error(`Head office checks: ${failures.length} of ${checks} failed\n`);
  for (const f of failures.slice(0, 40)) console.error(`  x ${f}`);
  process.exit(1);
}
console.log(`Head office checks: ${checks} passed (${HQ_PACKS.length} packs x ${COUNTRIES.length} countries)`);
