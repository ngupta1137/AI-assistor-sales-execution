// Keeps one imported dataset in this browser so it survives a reload and works offline.
// localStorage only: nothing leaves the device. Storage can be blocked or full; every call is guarded.

const STORE_KEY = 'aia-import-v1';
let cached;

const revive = (d) => (d ? new Date(d) : null);

/** The saved import, with dates restored, or null. */
export function loadImport() {
  if (cached !== undefined) return cached;
  cached = null;
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORE_KEY) : null;
    if (raw) {
      const d = JSON.parse(raw);
      d.customers.forEach((c) => { c.lastVisit = revive(c.lastVisit); });
      d.orders.forEach((o) => { o.date = revive(o.date); });
      cached = d;
    }
  } catch { cached = null; }
  return cached;
}

/** Saves a normalised import for one industry and country. Returns { ok, reason }. */
export function saveImport({ customers, orders, products, report }, { industryId, countryId, label }) {
  const record = {
    id: `${Date.now().toString(36)}`,
    label: label || 'Your data',
    industryId, countryId,
    savedAt: new Date().toISOString(),
    stats: report?.stats || {},
    warnings: (report?.warnings || []).slice(0, 12),
    customers, orders, products: products || [],
  };
  cached = record;
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(record));
    return { ok: true, record };
  } catch {
    // Kept for this session even if the browser will not store it.
    return { ok: false, record, reason: 'This browser would not save the data (blocked or full). It is used for this session only.' };
  }
}

/** Saves a record as it is (from a team file), keeping its id so every phone shares one dataset. */
export function saveRecord(record) {
  cached = record;
  try { localStorage.setItem(STORE_KEY, JSON.stringify(record)); return { ok: true, record }; } catch {
    return { ok: false, record, reason: 'This browser would not save the data (blocked or full). It is used for this session only.' };
  }
}

export function clearImport() {
  cached = null;
  try { localStorage.removeItem(STORE_KEY); } catch { /* storage blocked */ }
}

/** The import to use for this industry and country, or null. */
export function activeImport(industryId, countryId) {
  const d = loadImport();
  return d && d.industryId === industryId && d.countryId === countryId ? d : null;
}

/** For tests: forget the in-memory copy. */
export function resetImportCache() { cached = undefined; }
