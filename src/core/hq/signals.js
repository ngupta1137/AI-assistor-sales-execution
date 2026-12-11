// Ground truth captured by reps in the visit: one tap per brand for the front and back stock level,
// and one tap per blocker. Kept in this browser, keyed by territory, so the head office view
// picks it up on the next render. No photos, no free text, no location.

const KEY = 'aia-field-signals-v1';

export const LEVELS = [
  { id: 'out', label: 'Out' },
  { id: 'low', label: 'Low' },
  { id: 'ok', label: 'Adequate' },
  { id: 'full', label: 'Full' },
];
export const levelLabel = (id) => LEVELS.find((l) => l.id === id)?.label || id;

/** Blocker reasons. Labels use tokens resolved by the head office words of the pack. */
export const BLOCKERS = [
  { id: 'refused', label: '{Account} refused' },
  { id: 'backfull', label: '{Back} full' },
  { id: 'alloc', label: 'Allocation cut' },
  { id: 'price', label: 'Price or promo issue' },
  { id: 'competitor', label: 'Competitor display blocking' },
];

function readAll() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}
function writeAll(all) {
  try { localStorage.setItem(KEY, JSON.stringify(all)); return true; } catch { return false; }
}

/** Every capture for one territory, oldest first. */
export function loadCaptures(seedKey) { return readAll()[seedKey] || []; }

/** Latest capture per account and brand, merged so a later tap only replaces what it sets. */
export function latestFor(seedKey, accountId) {
  const out = {};
  for (const c of loadCaptures(seedKey).filter((x) => x.accountId === accountId)) {
    const cur = (out[c.brand] ||= { blockers: [] });
    if (c.front) cur.front = c.front;
    if (c.back) cur.back = c.back;
    if (c.blocker && !cur.blockers.includes(c.blocker)) cur.blockers.push(c.blocker);
    cur.at = c.at;
  }
  return out;
}

/** Records one tap. Tapping the same level again clears it, so a wrong tap is one tap to undo. */
export function capture(seedKey, { accountId, brand, field, value, at = Date.now() }) {
  const all = readAll();
  const list = (all[seedKey] ||= []);
  const prev = latestFor(seedKey, accountId)[brand] || { blockers: [] };
  if (field === 'blocker') {
    if (prev.blockers.includes(value)) all[seedKey] = list.filter((c) => !(c.accountId === accountId && c.brand === brand && c.blocker === value));
    else list.push({ accountId, brand, blocker: value, at });
  } else if (prev[field] === value) {
    all[seedKey] = list.filter((c) => !(c.accountId === accountId && c.brand === brand && c[field] === value));
  } else {
    list.push({ accountId, brand, [field]: value, at });
  }
  writeAll(all);
  return latestFor(seedKey, accountId)[brand] || { blockers: [] };
}

export function clearCaptures(seedKey) {
  const all = readAll();
  delete all[seedKey];
  writeAll(all);
}

/** A version stamp, so cached head office data is rebuilt after a tap. */
export function capturesVersion(seedKey) {
  const l = loadCaptures(seedKey);
  return `${l.length}|${l.length ? l[l.length - 1].at : 0}`;
}
