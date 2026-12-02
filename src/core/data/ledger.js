// Suggested against ordered: a frozen, timestamped list of what the app flagged, checked later against
// the next {orders} export. Kept in this browser. Nothing is matched after the fact: the list is saved first.
//
// Fairness rules:
//   - A snapshot is saved before any later {order} is loaded, with its own as-of date.
//   - Holdout {accounts} (chosen by a fixed hash of the id) are flagged but never shown to reps,
//     so "flagged and shown" can be compared with "flagged and not shown".
//   - The success bar is saved with the snapshot, so it cannot be moved after the results arrive.

import { csvCell } from './pilot-settings.js';

const KEY = 'aia-ledger-v1';
const DAY = 86400000;

/** Stable 0 to 99 bucket for an id, so the holdout never changes between reloads or devices. */
export function bucketOf(id) {
  let h = 2166136261;
  for (const ch of String(id)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return (h >>> 0) % 100;
}
export const isHoldout = (id, pct) => pct > 0 && bucketOf(id) < pct;

export function loadLedger() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveLedger(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch { return false; }
}

/**
 * Freezes the current flags. items: [{ customerId, customer, kind, product, estimate, holdout }].
 * Returns the saved snapshot.
 */
export function saveSnapshot({ asOf, importId, items, holdoutPct, successBar, windowDays }) {
  const snap = {
    id: `S${Date.now().toString(36)}`, savedAt: new Date().toISOString(), asOf: new Date(asOf).toISOString(), importId,
    holdoutPct, successBar, windowDays, items,
  };
  const list = loadLedger();
  list.unshift(snap);
  const ok = saveLedger(list.slice(0, 12));
  return { ok, snap };
}

export function clearLedger() { try { localStorage.removeItem(KEY); } catch { /* storage blocked */ } }

/**
 * Checks a snapshot against {orders} dated after its as-of date, within its window.
 * A flag "converted" when the {account} ordered at all (reorder, win back, drop) or ordered the product (product gap).
 * Returns null when the loaded file does not reach past the snapshot date.
 */
export function scoreSnapshot(snap, orders) {
  const from = +new Date(snap.asOf);
  const to = from + (snap.windowDays || 30) * DAY;
  const after = orders.filter((o) => +o.date > from && +o.date <= to);
  const fileEnd = orders.length ? Math.max(...orders.map((o) => +o.date)) : 0;
  if (fileEnd <= from) return null;
  const by = {};
  for (const o of after) (by[o.customerId] ||= []).push(o);
  const rows = snap.items.map((it) => {
    const list = by[it.customerId] || [];
    const hit = it.product ? list.filter((o) => o.product === it.product) : list;
    return { ...it, converted: hit.length > 0, booked: hit.reduce((s, o) => s + o.value, 0) };
  });
  const group = (h) => {
    const g = rows.filter((r) => !!r.holdout === h);
    const conv = g.filter((r) => r.converted).length;
    return { n: g.length, converted: conv, rate: g.length ? conv / g.length : null, booked: g.reduce((s, r) => s + r.booked, 0) };
  };
  const shown = group(false), held = group(true);
  const liftPts = shown.rate != null && held.rate != null ? Math.round((shown.rate - held.rate) * 100) : null;
  const daysCovered = Math.min(snap.windowDays || 30, Math.round((fileEnd - from) / DAY));
  return { rows, shown, held, liftPts, daysCovered, complete: daysCovered >= (snap.windowDays || 30), met: liftPts != null && snap.successBar != null ? liftPts >= snap.successBar : null };
}

export function ledgerCsv(snap, score) {
  const head = ['snapshot', 'saved_at', 'as_of', 'customer_id', 'customer', 'flag', 'product', 'estimate', 'holdout', 'converted', 'booked'];
  const rows = (score ? score.rows : snap.items).map((r) => [snap.id, snap.savedAt, snap.asOf, r.customerId, r.customer, r.kind, r.product || '', Math.round(r.estimate), r.holdout ? 'yes' : 'no', score ? (r.converted ? 'yes' : 'no') : '', score ? r.booked.toFixed(2) : '']);
  return [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\n') + '\n';
}
