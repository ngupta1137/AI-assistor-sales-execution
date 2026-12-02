// Builds accounts from a customer's own export instead of sample data.
// Called by generate() when options.imported is set. Rules, not models:
//   current   = sales in the 12 months before the latest order date in the file (the as-of date)
//   potential = the 75th percentile of current sales among customers in the same segment,
//               or current plus 15% for customers already above it (an assumption, shown as such)
//   score     = rank of potential within the file, 34 to 97, so tiers follow the same thresholds as sample data
//   last visit = the later of the last visit date and the last order date, counted back from the as-of date
// Order drafts reuse the customer's own recent products when product names match the pack's catalogue.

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
export function buildImportedAccounts(industry, country, imported, { rng, person, city, nice, today, fmt }) {
  const { customers, orders } = imported;
  const asOf = new Date(Math.max(...orders.map((o) => +o.date)));
  const yearAgo = +asOf - 365 * DAY;
  const byCustomer = {};
  for (const o of orders) (byCustomer[o.customerId] ||= []).push(o);

  const segOf = (c, current) => {
    const want = KEY(c.segment);
    if (want) {
      const hit = industry.segments.find((s) => KEY(s.id) === want || KEY(s.name) === want || s.types.some((t) => KEY(t.type) === want));
      if (hit) return hit;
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
    return { c, current, grouped, lastOrder, last, seg: segOf(c, current) };
  });

  // Pass 2: potential from segment peers, score from rank.
  const bySeg = {};
  for (const r of rows) (bySeg[r.seg.id] ||= []).push(r.current);
  for (const k of Object.keys(bySeg)) bySeg[k].sort((a, b) => a - b);
  for (const r of rows) {
    const p75 = quantile(bySeg[r.seg.id], 0.75);
    r.potential = Math.max(r.current * 1.15, p75, 1);
  }
  const ranked = rows.slice().sort((a, b) => a.potential - b.potential);
  ranked.forEach((r, i) => { r.score = Math.round(34 + (63 * (ranked.length === 1 ? 1 : i / (ranked.length - 1)))); });

  const offerings = industry.offerings || [];
  const matchOffering = (product) => {
    const k = KEY(product);
    if (!k) return null;
    return offerings.find((o) => KEY(o.id) === k || KEY(o.name) === k) || offerings.find((o) => k.length > 3 && (KEY(o.name).includes(k) || k.includes(KEY(o.name)))) || null;
  };

  const accounts = rows.map((r) => {
    const { c, seg } = r;
    const type = seg.types.find((t) => KEY(t.type) === KEY(c.segment)) || seg.types[0];
    const roleDef = typeof seg.roles[0] === 'string' ? { role: seg.roles[0] } : seg.roles[0];
    const p = person();
    const contacts = [{
      name: c.contactName || p.name, role: c.contactRole || roleDef.role, primary: true,
      phone: c.phone || '', preference: '', lastContactDays: r.last ? Math.max(0, Math.round((+asOf - +r.last) / DAY)) : 60,
      fromFile: !!c.contactName,
    }];
    const kpis = {};
    for (const k of industry.kpis) if (!k.segments || k.segments.includes(seg.id)) kpis[k.id] = rng.int(k.range[0], k.range[1]);
    const lastVisitDays = r.last ? Math.max(0, Math.round((+asOf - +r.last) / DAY)) : 90;
    const hours = [c.opens ?? seg.hours[0], c.closes ?? seg.hours[1]];
    if (hours[1] <= hours[0]) { hours[0] = seg.hours[0]; hours[1] = seg.hours[1]; }
    // Deterministic offset for customers with no map position, so routes are stable between reloads.
    const geo = c.geo || { lat: city.lat + rng.float(-0.06, 0.06), lng: city.lng + rng.float(-0.07, 0.07) };
    const orderHistory = r.grouped.slice(0, 3).map((g) => ({ daysAgo: Math.max(0, Math.round((+asOf - +g.date) / DAY)), total: Math.round(g.total), lines: g.lines }));
    while (orderHistory.length < 3) orderHistory.push({ daysAgo: (orderHistory.at(-1)?.daysAgo ?? lastVisitDays) + 30, total: 0, lines: 0 });
    // Products the customer actually ordered recently, mapped to the pack catalogue where names match.
    const recent = r.grouped.slice(0, 3).flatMap((g) => g.items);
    const qtyBy = {};
    for (const it of recent) {
      const o = matchOffering(it.product);
      if (!o) continue;
      (qtyBy[o.id] ||= []).push(it.quantity || 1);
    }
    const importedLines = Object.entries(qtyBy).map(([offeringId, q]) => ({ offeringId, avg: Math.max(1, Math.round(q.reduce((s, x) => s + x, 0) / q.length)) }));
    const potential = nice(r.potential);
    const current = Math.round(r.current);
    return {
      id: c.id, segmentId: seg.id, segment: seg.name, type: type.type, key: !!seg.key,
      name: c.name, area: c.city || city.name, city: c.city || city.name, geo, geoEstimated: !c.geo,
      address: c.address || c.city || '',
      hours, score: r.score, tier: r.score >= 75 ? 'A' : r.score >= 52 ? 'B' : 'C',
      potential, current, whiteSpace: Math.max(0, potential - current),
      lastVisitDays, contacts, kpis,
      visitMinutes: Math.round((seg.visitMinutes[0] + seg.visitMinutes[1]) / 2),
      history: r.lastOrder ? [{ daysAgo: Math.round((+asOf - +r.lastOrder) / DAY), note: 'Last {order} on file: {amount}.', vars: { amount: fmt ? fmt.money(Math.round(r.grouped[0].total)) : String(Math.round(r.grouped[0].total)) } }] : [{ daysAgo: lastVisitDays, note: 'No {orders} on file yet.', vars: {} }],
      orderHistory, importedLines, fromImport: true,
    };
  });
  accounts.sort((a, b) => b.score - a.score);

  const matched = accounts.filter((a) => a.importedLines.length).length;
  return {
    accounts,
    meta: {
      asOf, customers: customers.length, orderLines: orders.length,
      withGeo: customers.filter((c) => c.geo).length, productMatched: matched,
      daysOld: Math.max(0, Math.round((+today - +asOf) / DAY)),
    },
  };
}
