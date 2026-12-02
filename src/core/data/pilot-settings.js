// Pilot settings an admin sets once: the month goal, where orders are emailed, and the holdout.
// Kept in this browser (localStorage), guarded like the import cache. Nothing is sent anywhere.

const KEY = 'aia-pilot-settings-v1';
const DEFAULTS = { goal: null, growthPct: 0, orderEmail: '', holdoutPct: 0, repFilter: '', schemeMinQty: 0, schemeDiscountPct: 0, serverUrl: '', syncEmail: '', syncToken: '', syncConnector: 'erp_json' };
let cached;

export function loadSettings() {
  if (cached) return cached;
  cached = { ...DEFAULTS };
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (raw) cached = { ...DEFAULTS, ...JSON.parse(raw) };
  } catch { /* storage blocked: defaults for this session */ }
  return cached;
}

export function saveSettings(patch) {
  cached = { ...loadSettings(), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(cached)); return true; } catch { return false; }
}

export function resetSettingsCache() { cached = undefined; }

/** A plain email check. Enough to catch typos; the mail app does the rest. */
export const validEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || '').trim());

/** CSV-safe cell. */
export const csvCell = (v) => {
  const s = String(v ?? '');
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Starts a file download in the browser. Returns false outside a browser. */
export function downloadText(name, text, type = 'text/csv;charset=utf-8') {
  if (typeof document === 'undefined') return false;
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url; link.download = name;
  document.body.appendChild(link); link.click(); document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
