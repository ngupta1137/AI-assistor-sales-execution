// Bring-your-own-data import for pilots. Pure functions, no network.
// Reads two CSV exports (customers, orders) as plain text, matches columns by forgiving aliases,
// validates every row and returns a normalised dataset plus a plain-language report.
// The data stays in the browser. Nothing here sends it anywhere.

const KEY = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

import { SCHEMA } from '../../packs/import-schema.js';

export { SCHEMA };

/** Template files the admin can download. Fictional sample rows only. */
export const TEMPLATES = {
  customers: 'customer_id,name,segment,address,city,lat,lng,opens,closes,contact_name,contact_role,phone,last_visit,rep\n'
    + 'C001,Sample Builders Supply,,100 Main St,Chicago,41.88,-87.63,07:00,17:00,Pat Lee,Branch manager,+1 312 555 0100,2026-11-12,Alex Rivera\n',
  orders: 'customer_id,order_id,date,product,quantity,value\n'
    + 'C001,SO-1001,2026-11-12,Sample product,10,1250.00\n',
  products: 'product_id,name,category,unit,price\n'
    + 'P001,Sample product,Core range,unit,125.00\n',
};

/** RFC 4180 style CSV parser: quotes, escaped quotes, CRLF, BOM, and comma, semicolon or tab delimiters. */
export function parseCSV(text) {
  const src = String(text || '').replace(/^﻿/, '');
  const firstLine = src.split(/\r?\n/, 1)[0] || '';
  const counts = { ',': 0, ';': 0, '\t': 0 };
  let inQ = false;
  for (const ch of firstLine) { if (ch === '"') inQ = !inQ; else if (!inQ && ch in counts) counts[ch]++; }
  const delim = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][1] > 0 ? Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0] : ',';
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === '"') { if (src[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((v) => v.trim() !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((v) => v.trim() !== '')) rows.push(row);
  const headers = (rows.shift() || []).map((h) => h.trim());
  return { headers, rows, delimiter: delim };
}

/** Maps file headers to schema fields. Returns { map: field -> column index, missing, unused }. */
export function matchColumns(kind, headers) {
  const spec = SCHEMA[kind];
  const keys = headers.map(KEY);
  const map = {};
  for (const [field, aliases] of Object.entries(spec.columns)) {
    const names = [KEY(field), ...aliases];
    const idx = keys.findIndex((k) => names.includes(k));
    if (idx >= 0 && !Object.values(map).includes(idx)) map[field] = idx;
  }
  const missing = spec.required.filter((f) => map[f] == null);
  const used = new Set(Object.values(map));
  const unused = headers.filter((_, i) => !used.has(i));
  return { map, missing, unused };
}

/** Numbers from exports: currency symbols, thousands separators, European decimals, brackets for negatives. */
export function parseNumber(v) {
  let s = String(v ?? '').trim();
  if (!s) return null;
  const neg = /^\(.*\)$/.test(s) || /^-/.test(s);
  s = s.replace(/[()\s]/g, '').replace(/^-/, '').replace(/[^\d.,]/g, '');
  if (!s) return null;
  const lastDot = s.lastIndexOf('.'), lastComma = s.lastIndexOf(',');
  if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = Number(s);
  return Number.isFinite(n) ? (neg ? -n : n) : null;
}

/** Dates: 2026-11-12, 2026/11/12, 11/12/2026 (US), 12.11.2026 (EU), and 20261112. Returns a local Date or null. */
export function parseDate(v, { dayFirst = false } = {}) {
  const s = String(v ?? '').trim();
  let m;
  if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s))) return mk(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(s))) return mk(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(s))) return mk(+m[3], +m[2], +m[1]);
  if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(s))) {
    const y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
    const a = +m[1], b = +m[2];
    const first = a > 12 || dayFirst;
    return first ? mk(y, b, a) : mk(y, a, b);
  }
  return null;
  function mk(y, mo, d) {
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    const dt = new Date(y, mo - 1, d);
    return dt.getMonth() === mo - 1 ? dt : null;
  }
}

/** Clock times like 07:30, 7:30 am, 1730. Returns minutes after midnight or null. */
export function parseClock(v) {
  const s = String(v ?? '').trim().toLowerCase();
  const m = /^(\d{1,2})(?::?(\d{2}))?\s*(am|pm)?$/.exec(s);
  if (!m) return null;
  let h = +m[1]; const min = m[2] ? +m[2] : 0;
  if (m[3] === 'pm' && h < 12) h += 12;
  if (m[3] === 'am' && h === 12) h = 0;
  return h < 24 && min < 60 ? h * 60 + min : null;
}

const MAX_ROW_ERRORS = 8;

export function normaliseProducts(productsText) {
  const src = String(productsText || '').trim();
  if (!src) return { ok: true, products: [], warnings: [], columns: null };
  const parsed = parseCSV(src);
  const pm = matchColumns('products', parsed.headers);
  const warnings = [];
  if (pm.missing.length) {
    warnings.push(`Products file is missing: ${pm.missing.join(', ')}. Using names from orders instead.`);
    return { ok: false, products: [], warnings, columns: pm };
  }
  const get = (row, map, f) => (map[f] == null ? '' : String(row[map[f]] ?? '').trim());
  const products = [];
  const seen = new Set();
  parsed.rows.forEach((row, i) => {
    const name = get(row, pm.map, 'name');
    if (!name) return;
    const key = KEY(name);
    if (seen.has(key)) return;
    seen.add(key);
    const rawPrice = parseNumber(get(row, pm.map, 'price'));
    products.push({
      id: get(row, pm.map, 'product_id') || `CAT-${i + 1}`,
      name,
      category: get(row, pm.map, 'category') || 'Catalog',
      unit: get(row, pm.map, 'unit') || 'unit',
      price: rawPrice != null && rawPrice >= 0 ? rawPrice : null,
      status: 'core',
      fromFile: true,
    });
  });
  return { ok: true, products, warnings, columns: pm };
}

/**
 * Validates and normalises customers, orders and optional products files. Never throws on bad data.
 * Returns { ok, customers, orders, products, report } where report has errors, warnings and stats.
 */
export function normaliseImport(customersText, ordersText, { dayFirst = false, productsText = '' } = {}) {
  const errors = [], warnings = [];
  const cParsed = parseCSV(customersText);
  const oParsed = parseCSV(ordersText);
  const cm = matchColumns('customers', cParsed.headers);
  const om = matchColumns('orders', oParsed.headers);
  if (!cParsed.headers.length) errors.push('The customers file is empty.');
  if (!oParsed.headers.length) errors.push('The orders file is empty.');
  if (cm.missing.length && cParsed.headers.length) errors.push(`Customers file is missing: ${cm.missing.join(', ')}.`);
  if (om.missing.length && oParsed.headers.length) errors.push(`Orders file is missing: ${om.missing.join(', ')}.`);
  if (errors.length) return { ok: false, customers: [], orders: [], products: [], report: { errors, warnings, stats: {}, columns: { customers: cm, orders: om } } };

  const get = (row, map, f) => (map[f] == null ? '' : String(row[map[f]] ?? '').trim());
  const customers = [];
  const seen = new Set();
  let badC = 0;
  cParsed.rows.forEach((row, i) => {
    const id = get(row, cm.map, 'customer_id');
    const name = get(row, cm.map, 'name');
    if (!id || !name) { badC++; if (badC <= MAX_ROW_ERRORS) warnings.push(`Customers row ${i + 2}: no ${!id ? 'customer_id' : 'name'}, skipped.`); return; }
    if (seen.has(id)) { warnings.push(`Customers row ${i + 2}: duplicate customer_id ${id}, kept the first.`); return; }
    seen.add(id);
    const lat = parseNumber(get(row, cm.map, 'lat'));
    const lng = parseNumber(get(row, cm.map, 'lng'));
    const geoOk = lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
    customers.push({
      id, name,
      segment: get(row, cm.map, 'segment'),
      address: get(row, cm.map, 'address'),
      city: get(row, cm.map, 'city'),
      geo: geoOk ? { lat, lng } : null,
      opens: parseClock(get(row, cm.map, 'opens')),
      closes: parseClock(get(row, cm.map, 'closes')),
      contactName: get(row, cm.map, 'contact_name'),
      contactRole: get(row, cm.map, 'contact_role'),
      phone: get(row, cm.map, 'phone'),
      lastVisit: parseDate(get(row, cm.map, 'last_visit'), { dayFirst }),
      rep: get(row, cm.map, 'rep'),
    });
  });

  const orders = [];
  let badO = 0, unknown = 0;
  const unknownIds = new Set();
  oParsed.rows.forEach((row, i) => {
    const cid = get(row, om.map, 'customer_id');
    const date = parseDate(get(row, om.map, 'date'), { dayFirst });
    const value = parseNumber(get(row, om.map, 'value'));
    if (!cid || !date || value == null) {
      badO++;
      if (badO <= MAX_ROW_ERRORS) warnings.push(`Orders row ${i + 2}: ${!cid ? 'no customer_id' : !date ? 'date not understood' : 'value not a number'}, skipped.`);
      return;
    }
    if (!seen.has(cid)) { unknown++; unknownIds.add(cid); return; }
    orders.push({
      customerId: cid,
      orderId: get(row, om.map, 'order_id') || `${cid}|${date.toISOString().slice(0, 10)}`,
      date, value,
      product: get(row, om.map, 'product'),
      quantity: parseNumber(get(row, om.map, 'quantity')),
    });
  });
  if (badC > MAX_ROW_ERRORS) warnings.push(`${badC - MAX_ROW_ERRORS} more customer rows skipped for the same reasons.`);
  if (badO > MAX_ROW_ERRORS) warnings.push(`${badO - MAX_ROW_ERRORS} more order rows skipped for the same reasons.`);
  if (unknown) warnings.push(`${unknown} order rows name ${unknownIds.size} customer IDs that are not in the customers file. Skipped.`);
  const noGeo = customers.filter((c) => !c.geo).length;
  if (noGeo) warnings.push(`${noGeo} of ${customers.length} customers have no map position. Their route uses an estimated position until lat and lng are added.`);
  if (cm.unused.length) warnings.push(`Customers columns not used: ${cm.unused.slice(0, 6).join(', ')}${cm.unused.length > 6 ? '…' : ''}.`);
  if (om.unused.length) warnings.push(`Orders columns not used: ${om.unused.slice(0, 6).join(', ')}${om.unused.length > 6 ? '…' : ''}.`);

  const prod = normaliseProducts(productsText);
  if (prod.warnings.length) warnings.push(...prod.warnings);

  const withOrders = new Set(orders.map((o) => o.customerId));
  if (customers.length && withOrders.size < customers.length) warnings.push(`${customers.length - withOrders.size} customers have no orders in the file. They count as new customers with no history.`);
  if (customers.length < 6) errors.push('At least 6 customers are needed to plan a day.');
  if (!orders.length) errors.push('No usable order rows were found.');

  const dates = orders.map((o) => o.date.getTime());
  const asOf = dates.length ? new Date(Math.max(...dates)) : null;
  const from = dates.length ? new Date(Math.min(...dates)) : null;
  const orderCount = new Set(orders.map((o) => o.orderId)).size;
  const reps = [...new Set(customers.map((c) => c.rep).filter(Boolean))].sort();
  return {
    ok: errors.length === 0,
    customers, orders, products: prod.products,
    report: {
      errors, warnings,
      stats: { customers: customers.length, orderLines: orders.length, orders: orderCount, products: prod.products.length, reps: reps.length, from, asOf, withGeo: customers.length - noGeo, skippedCustomers: badC, skippedOrders: badO + unknown },
      columns: { customers: cm, orders: om, products: prod.columns },
    },
  };
}
