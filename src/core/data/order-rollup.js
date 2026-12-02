// Consolidates rep order CSV exports into one branch order summary.
// Reads the exact CSV format written by ordersCsv() in order-export.js. Pure browser logic.

import { parseCSV } from './import.js';
import { csvCell } from './pilot-settings.js';

const NUM = (v) => {
  const n = Number(String(v ?? '').replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

/**
 * Parses one or more rep order CSV files into normalized rows + summary by rep.
 * @param {{ name: string, text: string }[]} files
 */
export function rollupOrderCsvs(files) {
  const rows = [];
  const warnings = [];
  for (const f of files || []) {
    const parsed = parseCSV(f.text || '');
    if (!parsed.headers.length) { warnings.push(`${f.name}: empty file.`); continue; }
    const idx = Object.fromEntries(parsed.headers.map((h, i) => [h.trim().toLowerCase(), i]));
    if (idx.customer_id == null || idx.product == null || idx.quantity == null) {
      warnings.push(`${f.name}: does not look like an exported order file.`);
      continue;
    }
    for (const r of parsed.rows) {
      const submittedAt = String(r[idx.submitted_at] || '').trim();
      const rep = String(r[idx.rep] || 'Unknown').trim();
      const customerId = String(r[idx.customer_id] || '').trim();
      const customer = String(r[idx.customer] || customerId).trim();
      const product = String(r[idx.product] || '').trim();
      const qty = NUM(r[idx.quantity]);
      if (!customerId || !product || qty <= 0) continue;
      rows.push({
        sourceFile: f.name,
        submittedAt,
        rep,
        customerId,
        customer,
        product,
        quantity: qty,
        unitPrice: r[idx.unit_price] === '' || r[idx.unit_price] == null ? null : NUM(r[idx.unit_price]),
        priceSource: String(r[idx.price_source] || '').trim(),
        lineTotal: NUM(r[idx.line_total]),
        needsApproval: String(r[idx.needs_approval] || '').toLowerCase() === 'yes',
      });
    }
  }
  const byRep = {};
  const orderKeys = new Set();
  for (const r of rows) {
    const oKey = `${r.rep}|${r.customerId}|${r.submittedAt}`;
    orderKeys.add(oKey);
    const b = (byRep[r.rep] ||= { rep: r.rep, orderKeys: new Set(), lines: 0, total: 0, approvals: 0 });
    b.orderKeys.add(oKey);
    b.lines += 1;
    b.total += r.lineTotal;
    if (r.needsApproval) b.approvals += 1;
  }
  const reps = Object.values(byRep).map((b) => ({
    rep: b.rep, orders: b.orderKeys.size, lines: b.lines, total: b.total, approvals: b.approvals,
  })).sort((a, b) => b.total - a.total);
  return {
    rows,
    reps,
    totalOrders: orderKeys.size,
    totalLines: rows.length,
    totalValue: rows.reduce((s, r) => s + r.lineTotal, 0),
    approvalsNeeded: rows.filter((r) => r.needsApproval).length,
    warnings,
  };
}

/** Consolidated branch export CSV ready for ERP entry. */
export function rollupCsvText(rollup) {
  const head = ['submitted_at', 'rep', 'customer_id', 'customer', 'product', 'quantity', 'unit_price', 'price_source', 'line_total', 'needs_approval'];
  const lines = (rollup?.rows || []).map((r) => [
    r.submittedAt, r.rep, r.customerId, r.customer, r.product, r.quantity,
    r.unitPrice == null ? '' : r.unitPrice.toFixed(2), r.priceSource, r.lineTotal.toFixed(2), r.needsApproval ? 'yes' : 'no',
  ]);
  return [head, ...lines].map((row) => row.map(csvCell).join(',')).join('\n') + '\n';
}
