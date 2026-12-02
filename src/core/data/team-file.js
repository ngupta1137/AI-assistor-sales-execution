// The team file: one admin's import plus the pilot settings, as a JSON file the admin sends to each rep.
// Without a server this is how every phone gets the same customers. It is checked on load; a bad file changes nothing.

const KIND = 'ai-assistor-team-file';
const VERSION = 1;

export function teamFileText(record, settings) {
  const { customers, orders, products, ...meta } = record;
  return JSON.stringify({
    kind: KIND, version: VERSION, exportedAt: new Date().toISOString(), meta,
    settings: { goal: settings.goal, growthPct: settings.growthPct, orderEmail: settings.orderEmail, holdoutPct: settings.holdoutPct, repFilter: settings.repFilter || '', schemeMinQty: settings.schemeMinQty || 0, schemeDiscountPct: settings.schemeDiscountPct || 0, serverUrl: settings.serverUrl || '' },
    customers, orders, products: products || [],
  });
}

/** Parses and checks a team file. Returns { ok, record, settings } or { ok: false, reason }. */
export function readTeamFile(text) {
  let d;
  try { d = JSON.parse(text); } catch { return { ok: false, reason: 'This is not a team file (it could not be read).' }; }
  if (!d || d.kind !== KIND) return { ok: false, reason: 'This is not a team file from AI Assistor.' };
  if (d.version !== VERSION) return { ok: false, reason: 'This team file is from another version. Ask your admin for a new one.' };
  if (!Array.isArray(d.customers) || !Array.isArray(d.orders) || !d.customers.length || !d.orders.length) return { ok: false, reason: 'The team file has no customers or orders.' };
  const revive = (v) => (v ? new Date(v) : null);
  const customers = d.customers.map((c) => ({ ...c, lastVisit: revive(c.lastVisit) }));
  const orders = d.orders.map((o) => ({ ...o, date: revive(o.date) }));
  const products = Array.isArray(d.products) ? d.products : [];
  if (orders.some((o) => !o.date || Number.isNaN(+o.date) || typeof o.value !== 'number' || !o.customerId)) return { ok: false, reason: 'Some order rows in the team file are damaged.' };
  return { ok: true, record: { ...d.meta, customers, orders, products }, settings: d.settings || {} };
}
