// Builds accounts from a customer's own export instead of sample data.
// Called by generate() when options.imported is set. Rules, not models:
//   current   = sales in the 12 months before the latest order date in the file (the as-of date)
//   potential = the 75th percentile of current sales among customers in the same segment,
//               or current plus 15% for customers already above it (an assumption, shown as such)
//   score     = rank of potential within the file, 34 to 97, so tiers follow the same thresholds as sample data
//   last contact = the later of the last visit date (if the file has one) and the last order date; the screens say which
// Order drafts reuse the customer's own recent products, at the price they last paid, when names match the catalogue.
// Nothing about a customer is invented: no contact names or roles, no KPIs, no opening hours. Where the file is
// silent, the account says so (contactKnown, hoursKnown, geoEstimated, lastSeen) and the screens show that.

import { fileStats } from '../core/data/data-actions.js';

const DAY = 86400000;
const KEY = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

function quantile(sorted, q) {
  if (!sorted.length) return 0;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/** Centre of the customers that have map positions, or null. */
export function geoCentre(customers) {
  const g = customers.filter((c) => c.geo);
  if (!g.length) return null;
  return { lat: g.reduce((s, c) => s + c.geo.lat, 0) / g.length, lng: g.reduce((s, c) => s + c.geo.lng, 0) / g.length };
}

/** Most common non-empty city name in the file. */
export function commonCity(customers) {
  const n = {};
  for (const c of customers) if (c.city) n[c.city] = (n[c.city] || 0) + 1;
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
}

/**
 * @returns {{accounts: object[], meta: object}} accounts in the same shape generate() produces.
 */
export function buildImportedAccounts(industry, country, imported, { rng, person, city, nice, today, fmt, pilot = {} }) {
  const { customers, orders, products: uploadedProducts = [] } = imported;
  const asOf = new Date(Math.max(...orders.map((o) => +o.date)));
  const yearAgo = +asOf - 365 * DAY;
  const byCustomer = {};
  for (const o of orders) (byCustomer[o.customerId] ||= []).push(o);
  const allReps = [...new Set(customers.map((c) => c.rep).filter(Boolean))].sort();
  const activeRep = pilot?.repFilter && allReps.includes(pilot.repFilter) ? pilot.repFilter : '';

  const segOf = (c, current) => {
    const want = KEY(c.segment);
    if (want) {
      const hit = industry.segments.find((s) => KEY(s.id) === want || KEY(s.name) === want || s.types.some((t) => KEY(t.type) === want));
      if (hit) return { ...hit, fromFile: true };
    }
    // No usable segment: the one whose typical annual value is closest to this customer's sales.
    return industry.segments.slice().sort((x, y) => {
      const mid = (s) => ((s.annualValue[0] + s.annualValue[1]) / 2) * country.priceFactor;
      return Math.abs(Math.log((mid(x) || 1) / (current || 1))) - Math.abs(Math.log((mid(y) || 1) / (current || 1)));
    })[0];
  };

  // Pass 1: sales, segment, history.
  const rows = customers.map((c) => {
    const list = (byCustomer[c.id] || []).slice().sort((a, b) => b.date - a.date);
    const current = list.filter((o) => +o.date > yearAgo).reduce((s, o) => s + o.value, 0);
    // Group lines into orders so "last three orders" means orders, not lines.
    const ordersById = {};
    for (const o of list) {
      const g = (ordersById[o.orderId] ||= { date: o.date, total: 0, lines: 0, items: [] });
      g.total += o.value; g.lines += 1; g.items.push(o);
      if (o.date > g.date) g.date = o.date;
    }
    const grouped = Object.values(ordersById).sort((a, b) => b.date - a.date);
    const lastOrder = grouped[0]?.date || null;
    const last = [lastOrder, c.lastVisit].filter(Boolean).sort((a, b) => b - a)[0] || null;
    const lastSeen = !last ? 'none' : c.lastVisit && +c.lastVisit >= +(lastOrder || 0) ? 'visit' : 'order';
    // Spend per product over the last year, for peer comparisons.
    const spend = {};
    for (const o of list) if (+o.date > yearAgo && o.product) spend[o.product] = (spend[o.product] || 0) + o.value;
    return { c, current, grouped, lastOrder, last, lastSeen, spend, file: fileStats(grouped, asOf), seg: segOf(c, current) };
  });

  // Pass 2: potential from segment peers, score from rank.
  const bySeg = {};
  for (const r of rows) (bySeg[r.seg.id] ||= []).push(r.current);
  for (const k of Object.keys(bySeg)) bySeg[k].sort((a, b) => a - b);
  for (const r of rows) {
    const p75 = quantile(bySeg[r.seg.id], 0.75);
    r.potential = Math.max(r.current * 1.15, p75, 1);
  }
  // Product take-up among customers in the same segment: how many buy it and what a buyer spends in a month.
  const peers = {};
  for (const [segId, list] of Object.entries(rows.reduce((m, r) => ((m[r.seg.id] ||= []).push(r), m), {}))) {
    const by = {};
    for (const r of list) for (const [name, v] of Object.entries(r.spend)) (by[name] ||= []).push(v);
    const monthly = (xs) => quantile(xs.slice().sort((a, b) => a - b), 0.5) / 12;
    const all = list.map((r) => r.current).filter((v) => v > 0);
    peers[segId] = {
      total: list.length,
      monthlyAll: all.length ? monthly(all) : 0,
      products: Object.entries(by).map(([name, xs]) => ({ name, buyers: xs.length, monthly: monthly(xs) })).sort((a, b) => b.buyers - a.buyers),
    };
  }
  const ranked = rows.slice().sort((a, b) => a.potential - b.potential);
  ranked.forEach((r, i) => { r.score = Math.round(34 + (63 * (ranked.length === 1 ? 1 : i / (ranked.length - 1)))); });

  // Combined catalog: pack offerings + uploaded catalog CSV + auto-extracted unmatched products from orders.csv
  const baseCatalog = [...(industry.offerings || [])];
  const findIn = (list, product) => {
    const k = KEY(product);
    if (!k) return null;
    return list.find((o) => KEY(o.id) === k || KEY(o.name) === k)
      || list.find((o) => k.length > 3 && (KEY(o.name).includes(k) || k.includes(KEY(o.name))))
      || null;
  };
  for (const p of uploadedProducts) {
    if (!findIn(baseCatalog, p.name)) baseCatalog.push(p);
  }
  const filePricePool = {};
  for (const o of orders) {
    if (!o.product) continue;
    const u = o.quantity > 0 && o.value > 0 ? o.value / o.quantity : null;
    if (u != null) (filePricePool[o.product] ||= []).push(u);
  }
  const fileProductsSeen = new Set();
  let fileIdx = 1;
  for (const o of orders) {
    const name = String(o.product || '').trim();
    if (!name || fileProductsSeen.has(KEY(name))) continue;
    fileProductsSeen.add(KEY(name));
    if (!findIn(baseCatalog, name)) {
      const prices = filePricePool[name] || [];
      const avgUnit = prices.length ? Math.round((prices.reduce((a, b) => a + b, 0) / prices.length) * 100) / 100 : null;
      baseCatalog.push({
        id: `FILE-${fileIdx++}`,
        name,
        category: 'From your file',
        unit: 'unit',
        price: avgUnit,
        status: 'core',
        fromFile: true,
      });
    }
  }
  const matchOffering = (product) => findIn(baseCatalog, product);

  const accounts = rows.map((r) => {
    const { c, seg } = r;
    const type = seg.types.find((t) => KEY(t.type) === KEY(c.segment)) || seg.types[0];
    // No name in the file: a role word, never an invented person. firstName() keeps "the ..." whole.
    const contacts = [{
      name: c.contactName || `the ${industry.vocab?.contact || 'contact'}`, role: c.contactRole || '', primary: true,
      phone: c.phone || '', preference: '', lastContactDays: r.last ? Math.max(0, Math.round((+asOf - +r.last) / DAY)) : null,
      fromFile: !!c.contactName,
    }];
    const kpis = {};
    const lastVisitDays = r.last ? Math.max(0, Math.round((+asOf - +r.last) / DAY)) : 90;
    // Hours from the file; otherwise the segment's usual hours, used only to plan the route and labelled as assumed.
    const hoursKnown = c.opens != null && c.closes != null && c.closes > c.opens;
    const hours = hoursKnown ? [c.opens, c.closes] : [seg.hours[0], seg.hours[1]];
    // Deterministic offset for customers with no map position, so routes are stable between reloads.
    const geo = c.geo || { lat: city.lat + rng.float(-0.06, 0.06), lng: city.lng + rng.float(-0.07, 0.07) };
    const orderHistory = r.grouped.slice(0, 3).map((g) => ({ daysAgo: Math.max(0, Math.round((+asOf - +g.date) / DAY)), total: Math.round(g.total), lines: g.lines }));
    while (orderHistory.length < 3) orderHistory.push({ daysAgo: (orderHistory.at(-1)?.daysAgo ?? lastVisitDays) + 30, total: 0, lines: 0, none: true });
    // Products the customer actually ordered recently, mapped to the catalog or synthesized from the file.
    const recent = r.grouped.slice(0, 3).flatMap((g) => g.items);
    const qtyBy = {};
    for (const it of recent) {
      const o = matchOffering(it.product);
      if (!o) continue;
      (qtyBy[o.id] ||= []).push(it);
    }
    const importedLines = Object.entries(qtyBy).map(([offeringId, its]) => {
      const q = its.map((it) => it.quantity || 1);
      const priced = its.filter((it) => it.quantity > 0 && it.value > 0);
      const unit = priced.length ? priced.reduce((s, it) => s + it.value, 0) / priced.reduce((s, it) => s + it.quantity, 0) : null;
      // Average per {order} across the last three (an {order} without the product counts as zero).
      const nOrders = Math.max(1, Math.min(3, r.grouped.length));
      return { offeringId, avg: Math.max(1, Math.round(q.reduce((s, x) => s + x, 0) / nOrders)), filePrice: unit == null ? null : Math.round(unit * 100) / 100 };
    });
    const potential = nice(r.potential);
    const current = Math.round(r.current);
    return {
      id: c.id, segmentId: seg.id, segment: seg.name, type: type.type, key: !!seg.key,
      name: c.name, area: c.city || city.name, city: c.city || city.name, geo, geoEstimated: !c.geo,
      address: c.address || c.city || '', repName: c.rep || '',
      hours, score: r.score, tier: r.score >= 75 ? 'A' : r.score >= 52 ? 'B' : 'C',
      potential, current, whiteSpace: Math.max(0, potential - current),
      segmentFromFile: !!r.seg.fromFile,
      lastVisitDays, lastSeen: r.lastSeen, contacts, kpis, hoursKnown, contactKnown: !!c.contactName,
      file: r.file, peer: peers[seg.id],
      visitMinutes: Math.round((seg.visitMinutes[0] + seg.visitMinutes[1]) / 2),
      history: r.lastOrder ? [{ daysAgo: Math.round((+asOf - +r.lastOrder) / DAY), note: 'Last {order} on file: {amount}.', vars: { amount: fmt ? fmt.money(Math.round(r.grouped[0].total)) : String(Math.round(r.grouped[0].total)) } }] : [{ daysAgo: lastVisitDays, note: 'No {orders} on file yet.', vars: {} }],
      orderHistory, importedLines, fromImport: true,
    };
  });
  accounts.sort((a, b) => b.score - a.score);
  const visibleAccounts = activeRep ? accounts.filter((a) => a.repName === activeRep) : accounts;

  const matched = visibleAccounts.filter((a) => a.importedLines.length).length;
  const visibleIds = new Set(visibleAccounts.map((a) => a.id));
  const monthly = {};
  for (const o of orders) {
    if (activeRep && !visibleIds.has(o.customerId)) continue;
    const k = `${o.date.getFullYear()}-${o.date.getMonth()}`;
    monthly[k] = (monthly[k] || 0) + o.value;
  }
  return {
    accounts: visibleAccounts,
    meta: {
      asOf, customers: visibleAccounts.length, totalCustomers: customers.length, orderLines: orders.length,
      withGeo: visibleAccounts.filter((c) => c.geo).length, productMatched: matched, monthly,
      daysOld: Math.max(0, Math.round((+today - +asOf) / DAY)),
      reps: allReps, activeRep, catalogOfferings: baseCatalog, visibleIds,
    },
  };
}
