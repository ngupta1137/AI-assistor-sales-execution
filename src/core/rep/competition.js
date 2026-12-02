// Competition: who wins the account's space or spend, price on the shelf, competitor moves and the right to win.
// Share of spend uses the account's captured share of potential (sample data). Rival names are fictional.
// Regulated packs (no price compare) never show prices; right-to-win lines never make product claims.

import { createRng } from '../rng.js';
import { localPrice } from '../../data/generate.js';
import { signals } from '../execution/model.js';
import { wording } from '../wording.js';
import { repOf, deals, lowerFirst } from './insights.js';

const CELLS = 24;

/** Shelf or display grid for one account, from a simulated photo. retake changes the sample. */
export function spaceOf(ctx, accountId, retake = 0) {
  const { data } = ctx;
  const sg = signals(ctx)[accountId];
  const rng = createRng(`space|${data.seedKey}|${accountId}|${retake}`);
  const gaps = ctx.m.actionsOf(accountId).filter((x) => /oos|stock|gap/.test(`${x.defId} ${x.type}`.toLowerCase())).length;
  const us = Math.max(3, Math.min(12, Math.round((CELLS * sg.captured) / 100 * 0.55) + rng.int(-1, 2)));
  const empty = Math.min(4, gaps + rng.int(0, 1));
  const own = rng.int(3, 5);
  const r1 = CELLS - us - empty - own;
  const cells = [...Array(us).fill('us'), ...Array(Math.max(0, r1)).fill('r1'), ...Array(own).fill('own'), ...Array(empty).fill('empty')];
  return { cells, us, r1: Math.max(0, r1), own, empty, emptyOurs: Math.min(empty, gaps), takenAt: 9 * 60 + 41 + retake * 7 };
}

/** Territory view of who wins the space (shelf packs) or the spend (others). */
export function territoryShare(ctx) {
  const { data } = ctx;
  const sg = signals(ctx);
  const R = repOf(ctx.industry);
  const ours = Math.round(data.accounts.reduce((s, a) => s + sg[a.id].captured, 0) / data.accounts.length * (R.space ? 0.55 : 0.6));
  const rng = createRng(`share|${data.seedKey}`);
  const r1 = rng.int(30, 44);
  const r2 = R.space ? 0 : rng.int(8, 16);
  const own = R.space ? rng.int(12, 20) : 0;
  const other = Math.max(0, 100 - ours - r1 - r2 - own);
  return [
    { key: 'us', label: 'Us', pct: ours },
    { key: 'r1', label: R.rivals[0], pct: r1 },
    ...(R.space ? [{ key: 'own', label: R.ownLabel, pct: own }] : [{ key: 'r2', label: R.rivals[1], pct: r2 }]),
    { key: 'other', label: R.space ? 'Others' : R.ownLabel, pct: other },
  ];
}

/** The product the rep is pushing: the newest offering with the most open deals. */
export function leadOffering(ctx) {
  const offs = (ctx.industry.offerings || []).filter((o) => o.status === 'new');
  const D = deals(ctx);
  return offs.sort((a, b) => D.filter((d) => d.offering.id === b.id).length - D.filter((d) => d.offering.id === a.id).length)[0] || ctx.industry.offerings[0];
}

/** Sample price check against two rivals and the own label. Only where the pack allows price comparison. */
export function priceCheck(ctx) {
  const R = repOf(ctx.industry);
  if (!R.priceCompare) return null;
  const o = leadOffering(ctx);
  const ours = localPrice(o.price, ctx.country);
  if (ours == null) return null;
  const rng = createRng(`price|${ctx.data.seedKey}|${o.id}`);
  const rows = [
    { label: `${o.name}`, ours: true, price: ours, keeps: R.resale ? ours * rng.float(0.32, 0.38) : null, moves: rng.float(8, 11) },
    { label: `${R.rivals[0]}`, price: ours * rng.float(0.86, 0.95), keeps: R.resale ? ours * rng.float(0.24, 0.3) : null, moves: rng.float(4.5, 6.5) },
    { label: `${R.ownLabel}`, price: ours * rng.float(0.66, 0.74), keeps: R.resale ? ours * rng.float(0.2, 0.26) : null, moves: rng.float(3, 4.5) },
  ];
  return { offering: o, unit: o.unit, rows };
}

/** Competitor moves this week. Sample events with fictional rivals. */
export function rivalMoves(ctx) {
  const { data, t } = ctx;
  const R = repOf(ctx.industry);
  const rng = createRng(`moves|${data.seedKey}`);
  const acc = rng.shuffle ? rng.shuffle(data.accounts) : data.accounts;
  const n = rng.int(3, 7);
  const out = [
    { title: t('{rival} price offer at {n} of your {accounts}', { rival: R.rivals[0], n }), text: t('Starts this week. {a} and {b} are most at risk. Ask your {manager} before matching anything.', { a: acc[0].name, b: acc[1].name }) },
    { title: t('New from {rival}', { rival: R.rivals[1] }), text: t('A lower-priced {offering} showed up at {n} {accounts}. Watch whether it takes their space or ours.', { n: rng.int(2, 4) }) },
  ];
  if (R.space) out.push({ title: t('{rival} branded unit in {account}', { rival: R.rivals[0], account: acc[2].name }), text: t('It only holds their range. Ask for one {space} in the main area instead.', { space: R.spaceWord }) });
  return out;
}

/** Right-to-win lines, computed from the pack's chosen kinds. No product performance claims. */
export function rightToWin(ctx, accountId) {
  const { t, fmt, data } = ctx;
  const R = repOf(ctx.industry);
  const W = wording(ctx.industry);
  const sg = signals(ctx);
  const pc = priceCheck(ctx);
  const D = deals(ctx);
  const lead = leadOffering(ctx);
  const a = data.byId[accountId] || data.accounts[0];
  const live = D.filter((d) => d.offering.id === lead.id && d.stage >= 4);
  const proof = live.map((d) => ({ d, s: sg[d.accountId] })).sort((x, y) => y.s.trend - x.s.trend)[0];
  const lines = [];
  for (const k of R.rightToWin) {
    if (k === 'margin' && pc && pc.rows[0].keeps != null) lines.push({ h: t('The {account} keeps more.'), b: t('{diff} more per {unit} than with {rival}.', { diff: fmt.price(pc.rows[0].keeps - pc.rows[1].keeps), unit: t(pc.unit), rival: R.rivals[0] }) });
    if (k === 'velocity') { const same = D.filter((d) => d.offering.id === lead.id && d.account.segmentId === a.segmentId); const won = same.filter((d) => d.stage >= 4).length; if (same.length) lines.push({ h: t('It is moving in similar {accounts}.'), b: t('{won} of {n} similar {accounts} already have {product}.', { won, n: same.length, product: lead.name }) }); }
    if (k === 'service') lines.push({ h: t('We are quick to fix gaps.'), b: W.physical ? t('{Orders} sent before the {cutoff} make the next {runner}.', { cutoff: lowerFirst(t(W.cutoff)), runner: lowerFirst(t(W.runner)) }) : t('Every request gets an answer from a named person, with a date.') });
    if (k === 'support') lines.push({ h: t('A named {rep}, on a set rhythm.'), b: t('Tier {tier} {accounts} get a {visit} every {n} days.', { tier: a.tier, n: sg[a.id].cycle }) });
    if (k === 'proof' && proof) lines.push({ h: t('Proof nearby.'), b: t('{account} took {product} and its {orders} are {dir} {pct}% across the last three.', { account: proof.d.account.name, product: lead.name, dir: proof.s.trend >= 0 ? t('up') : t('down'), pct: Math.abs(proof.s.trend) }) });
    if (k === 'compliance') lines.push({ h: t('No surprises.'), b: t('Everything we say comes from the approved list, and every {order} is checked against the rules first.') });
    if (k === 'access') lines.push({ h: t('Steady supply.'), b: t('Every {order} is confirmed with a date before you leave.') });
  }
  return lines.slice(0, 4);
}

/** Where to win more space or spend: lowest share, highest potential. */
export function whereToWin(ctx, n = 4) {
  const { data } = ctx;
  const sg = signals(ctx);
  const R = repOf(ctx.industry);
  const lead = leadOffering(ctx);
  return data.accounts.filter((a) => sg[a.id].captured < 60).sort((x, y) => (y.potential - y.current) - (x.potential - x.current)).slice(0, n).map((a) => {
    const rng = createRng(`win|${data.seedKey}|${a.id}`);
    return { account: a, share: Math.round(sg[a.id].captured * (R.space ? 0.55 : 0.6)), swap: R.space ? R.rivals[rng.int(0, 1)] : R.rivals[rng.int(0, 1)], ask: lead.name, extra: Math.round(((a.potential - a.current) / 12) * rng.float(0.08, 0.18)) };
  });
}
