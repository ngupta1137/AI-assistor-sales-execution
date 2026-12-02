// Gets submitted {orders} off the phone without a server: a CSV file and an email draft to the branch.
// The app has no ERP connection. This is the honest hand-off: a person at the branch keys or imports it.

import { csvCell } from '../data/pilot-settings.js';

const HEAD = ['submitted_at', 'rep', 'customer_id', 'customer', 'product', 'quantity', 'unit_price', 'price_source', 'line_total', 'needs_approval'];

/** Accounts with a submitted {order} in this session, oldest first. */
export function submittedOrders(ctx) {
  const { data, m } = ctx;
  return data.accounts
    .map((a) => ({ a, st: m.orderState(a.id) }))
    .filter((x) => x.st.submitted)
    .sort((x, y) => (x.st.submittedAt || 0) - (y.st.submittedAt || 0));
}

function rowsFor(ctx, a, st) {
  const when = st.submittedAt ? new Date(st.submittedAt).toISOString() : '';
  return ctx.m.orderLines(a.id).filter((l) => l.qty > 0).map((l) => [
    when, ctx.data.rep.name, a.id, a.name, ctx.t(l.offering.name), l.qty,
    l.unitPrice == null ? '' : l.unitPrice.toFixed(2), l.unitPrice == null ? 'set by people' : l.priceSource === 'file' ? 'last price paid' : 'list price (sample)',
    l.unitPrice == null ? '' : l.total.toFixed(2), st.needsApproval ? 'yes' : 'no',
  ]);
}

/** CSV of one {order}, or of every submitted {order} when accountId is omitted. */
export function ordersCsv(ctx, accountId) {
  const list = submittedOrders(ctx).filter((x) => !accountId || x.a.id === accountId);
  const rows = list.flatMap(({ a, st }) => rowsFor(ctx, a, st));
  return [HEAD, ...rows].map((r) => r.map(csvCell).join(',')).join('\n') + '\n';
}

/** End-of-shift CSV combining route orders total and logged collections/returns. */
export function shiftCsv(ctx, shift) {
  const { data } = ctx;
  const head = ['date', 'rep', 'orders_sent', 'orders_total', 'cash_collected', 'digital_or_check', 'credit_extended', 'returns_count', 'deposit_ref', 'settled'];
  const row = [
    new Date().toISOString().slice(0, 10),
    data.rep?.name || 'Rep',
    shift.ordersSent || 0,
    Number(shift.ordersTotal || 0).toFixed(2),
    Number(shift.cash || 0).toFixed(2),
    Number(shift.digital || 0).toFixed(2),
    Number(shift.credit || 0).toFixed(2),
    shift.returns || 0,
    shift.depositRef || '',
    shift.closed ? 'yes' : 'no',
  ];
  return [head, row].map((r) => r.map(csvCell).join(',')).join('\n') + '\n';
}

/** Plain-text {order} summary shared by email and mobile share/copy hand-off. */
export function orderSummaryText(ctx, accountId) {
  const { t, fmt, data, m } = ctx;
  const a = data.byId[accountId];
  const lines = m.orderLines(accountId).filter((l) => l.qty > 0);
  const total = lines.reduce((s, l) => s + l.total, 0);
  const st = m.orderState(accountId);
  return [
    t('{Order} from {rep} for {name} ({id}).', { rep: data.rep.name, name: a.name, id: a.id }),
    '',
    ...lines.map((l) => `${l.qty} x ${t(l.offering.name)}${l.unitPrice == null ? ` (${t('price set by people')})` : ` @ ${fmt.price(l.unitPrice)}`}`),
    '',
    `${t('Total')}: ${fmt.money(total)}`,
    st.needsApproval ? t('This {order} needs approval before it is keyed.') : '',
    t('Prices are a guide for the branch to confirm. Sent from AI Assistor; not entered in the ERP.'),
  ].filter((x) => x !== null && x !== '').join('\n');
}

/** mailto: link with the {order} in the body, for the branch inbox the admin set. */
export function orderMailto(ctx, accountId, to) {
  const { t, data } = ctx;
  const a = data.byId[accountId];
  const subject = t('{Order} for {name} ({id})', { name: a.name, id: a.id });
  const body = orderSummaryText(ctx, accountId);
  return `mailto:${encodeURIComponent(to || '')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
