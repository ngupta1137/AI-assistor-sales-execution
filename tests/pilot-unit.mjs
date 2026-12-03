// Pilot honesty checks (council round 3). No browser.
//  - one sold figure: the team list shows the same number as Today, for every industry x country
//  - real data invents nothing: contacts, roles, KPIs, hours, governance states, deal stages
//  - goal and month to date come from the file or the admin; pace waits three work days
//  - suggested-against-ordered ledger, holdout and team file behave as documented
// Run: node tests/pilot-unit.mjs (part of npm run test:static)

import { readFileSync } from 'node:fs';
import { INDUSTRIES, COUNTRIES } from '../src/packs/index.js';
import { buildContext } from '../src/core/app.js';
import { resetSessions } from '../src/core/state.js';
import { goal } from '../src/core/rep/insights.js';
import { teamRows } from '../src/core/screens/team.js';
import { normaliseImport } from '../src/core/data/import.js';
import { generate, goalFromFile, monthProgress } from '../src/data/generate.js';
import { createFormat } from '../src/core/format.js';
import { DATA_ACTIONS, actionDef } from '../src/core/data/data-actions.js';
import { bucketOf, isHoldout, scoreSnapshot } from '../src/core/data/ledger.js';
import { teamFileText, readTeamFile } from '../src/core/data/team-file.js';
import { render as renderOverview } from '../src/core/screens/overview.js';

const failures = [];
let checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) failures.push(msg); };

// 1. One sold figure, every pack and country.
for (const ind of INDUSTRIES) for (const ctry of COUNTRIES) {
  resetSessions();
  const ctx = buildContext(ind.id, ctry.id);
  const G = goal(ctx);
  const self = teamRows(ctx).find((r) => r.self);
  ok(self && self.achieved === G.achieved, `${ind.id}x${ctry.id}: team list shows ${self?.achieved} but Today shows ${G.achieved}`);
  ok(G.achieved === ctx.data.territory.achieved, `${ind.id}x${ctry.id}: goal achieved is the territory figure`);
}

// 2. Real data invents nothing.
const C = readFileSync(new URL('../samples/fictional-building-us-customers.csv', import.meta.url), 'utf8');
const O = readFileSync(new URL('../samples/fictional-building-us-orders.csv', import.meta.url), 'utf8');
const n = normaliseImport(C, O);
const noName = { ...n, customers: n.customers.map((c, i) => (i % 2 ? { ...c, contactName: '', contactRole: '', opens: null, closes: null } : c)), id: 'unit' };
const US = COUNTRIES.find((c) => c.id === 'US');
const today = new Date(2026, 11, 2);
for (const ind of INDUSTRIES.filter((x) => ['building', 'pharma', 'agri', 'finserv', 'cpg'].includes(x.id))) {
  const d = generate(ind, US, { fmt: createFormat(US, today), today, imported: noName, pilot: {} });
  const tag = `${ind.id}`;
  ok(d.accounts.every((a) => a.contactKnown || /^the /.test(a.contacts[0].name)), `${tag}: no invented contact names`);
  ok(d.accounts.every((a) => a.contactKnown || a.contacts[0].role === ''), `${tag}: no invented roles`);
  ok(d.accounts.every((a) => a.hoursKnown === (noName.customers.find((c) => c.id === a.id).opens != null)), `${tag}: hours flagged when not in the file`);
  ok(d.reps.length === 1 && d.exceptions.length === 0, `${tag}: no sample team or sample exceptions on real data`);
  ok(d.territory.source === 'file' && ['admin', 'lastYear', 'average'].includes(d.territory.goalSource), `${tag}: goal source from the file`);
  const dec = n.orders.filter((o) => o.date.getFullYear() === 2026 && o.date.getMonth() === 11).reduce((s, o) => s + o.value, 0);
  ok(d.territory.achieved === Math.round(dec), `${tag}: month to date is the file's December orders (${d.territory.achieved} vs ${Math.round(dec)})`);
  ok(d.accounts.every((a) => !(a.flags || []).some((f) => f.defId === 'd-lapsed') || !(a.flags || []).some((f) => f.defId === 'd-drop')), `${tag}: a quiet customer is not also counted as a drop`);
  ok(d.planned.every((p) => p.order.every((l) => l.filePrice == null || l.filePrice > 0)), `${tag}: order prices come from the file`);
  ok(d.planned.flatMap((p) => p.actions).every((x) => !/\{(?!order|orders|account|accounts|Order|Orders|Account|Accounts|offering|offerings|Offerings|rep|reps)\w+\}/.test(x.saw.replace(/\{(days|gap|overdue|n|pct|recent|prior|product|share|peers|total)\}/g, ''))), `${tag}: data action text only uses known tokens`);
}
ok(DATA_ACTIONS.every((d) => actionDef(INDUSTRIES[0], d.id) === d), 'data actions resolve through actionDef');

// 3. Goal from the file.
const orders = [{ date: new Date(2025, 11, 5), value: 1000 }, { date: new Date(2025, 11, 20), value: 500 }, { date: new Date(2026, 11, 1), value: 200 }, { date: new Date(2026, 5, 1), value: 1200 }];
ok(goalFromFile(orders, today, { goal: 9000 }).target === 9000 && goalFromFile(orders, today, { goal: 9000 }).source === 'admin', 'goal: admin figure wins');
const ly = goalFromFile(orders, today, { growthPct: 10 });
ok(ly.source === 'lastYear' && ly.target === 1650 && ly.achieved === 200, `goal: same month last year plus growth (${ly.target}, ${ly.achieved})`);
const avg = goalFromFile(orders.filter((o) => o.date.getMonth() !== 11 || o.date.getFullYear() !== 2025), today, {});
ok(avg.source === 'average' && avg.target === Math.round(1400 / 12), `goal: average month when last year is missing (${avg.target})`);

// 4. Pace waits three work days.
for (const ctry of COUNTRIES) {
  const day2 = new Date(2026, 11, 2);
  resetSessions();
  const ctx = buildContext('building', ctry.id);
  ctx.fmt.today = day2;
  const P = monthProgress(ctry, day2);
  const G = goal(ctx);
  ok(P.done >= 3 || G.pace === 'Too early to call', `${ctry.id}: pace says too early on day 2 (got ${G.pace})`);
}

// 5. Ledger.
ok(bucketOf('CU10001') === bucketOf('CU10001') && bucketOf('CU10001') >= 0 && bucketOf('CU10001') < 100, 'holdout bucket is stable and 0 to 99');
const share = n.customers.filter((c) => isHoldout(c.id, 20)).length / n.customers.length;
ok(share > 0.1 && share < 0.3, `holdout near 20% (${Math.round(share * 100)}%)`);
const held = generate(INDUSTRIES.find((x) => x.id === 'building'), US, { fmt: createFormat(US, today), today, imported: { ...n, id: 'h' }, pilot: { holdoutPct: 20 } });
ok(held.planned.every((p) => !held.byId[p.accountId].holdout), 'holdout customers never reach the day plan');
const snap = { asOf: new Date(2026, 10, 26).toISOString(), windowDays: 30, successBar: 5, items: [
  { customerId: 'A', kind: 'd-reorder', estimate: 100, holdout: false }, { customerId: 'B', kind: 'd-reorder', estimate: 100, holdout: false },
  { customerId: 'C', kind: 'd-peer', product: 'P1', estimate: 50, holdout: false }, { customerId: 'D', kind: 'd-reorder', estimate: 100, holdout: true },
  { customerId: 'E', kind: 'd-reorder', estimate: 100, holdout: true }] };
ok(scoreSnapshot(snap, [{ customerId: 'A', date: new Date(2026, 10, 20), value: 10 }]) === null, 'ledger waits for a file that reaches past the snapshot');
const later = [
  { customerId: 'A', date: new Date(2026, 11, 3), value: 300 }, { customerId: 'C', date: new Date(2026, 11, 4), value: 80, product: 'P2' },
  { customerId: 'D', date: new Date(2026, 11, 9), value: 90 }, { customerId: 'B', date: new Date(2027, 1, 1), value: 999 },
];
const sc = scoreSnapshot(snap, later);
ok(sc.shown.n === 3 && sc.shown.converted === 1 && sc.held.n === 2 && sc.held.converted === 1, `ledger counts (${sc.shown.converted}/${sc.shown.n}, ${sc.held.converted}/${sc.held.n})`);
ok(sc.liftPts === Math.round((1 / 3 - 1 / 2) * 100) && sc.met === false && sc.shown.booked === 300, `ledger lift and booked (${sc.liftPts}, ${sc.shown.booked})`);

// 6. Team file.
const rec = { id: 'x1', industryId: 'building', countryId: 'US', stats: {}, customers: n.customers.slice(0, 8), orders: n.orders.slice(0, 40) };
const back = readTeamFile(teamFileText(rec, { goal: 5000, growthPct: 3, orderEmail: 'a@b.example', holdoutPct: 10 }));
ok(back.ok && back.record.id === 'x1' && back.record.orders[0].date instanceof Date && back.settings.holdoutPct === 10, 'team file round trip keeps id, dates and settings');
ok(!readTeamFile('{"kind":"other"}').ok && !readTeamFile('not json').ok, 'team file rejects other files');

// 7. Product overview reads cleanly in every industry, country and role: no raw tokens, no gaps.
for (const ind of INDUSTRIES) for (const ctry of COUNTRIES) for (const p of ['rep', 'manager', 'admin']) {
  const ctx = buildContext(ind.id, ctry.id); ctx.persona = p;
  const txt = renderOverview(ctx).replace(/<[^>]+>/g, ' ');
  ok(!/\{[A-Za-z]+\}/.test(txt) && !/undefined|NaN/.test(txt) && !/\u2014/.test(txt), `${ind.id}x${ctry.id}x${p}: overview text has a raw token, a gap or a long dash`);
  ok(/Why/.test(txt) && /How it works/.test(txt) && /A day in the life/.test(txt) && /Value/.test(txt), `${ind.id}x${ctry.id}x${p}: overview sections present`);
}

if (failures.length) {
  console.error(`Pilot unit checks: ${failures.length} failures (${checks} checks)`);
  for (const f of failures.slice(0, 40)) console.error('  x ' + f);
  process.exit(1);
}
console.log(`Pilot unit checks: ${checks} passed`);
