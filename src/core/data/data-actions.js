// Actions that come from a customer's own {order} history, used instead of the pack's playbook
// when real data is loaded. Each one needs only the two import files (customers and {orders}),
// so every number it shows can be checked against the file. Rules, not models. No random values.

export const DATA_ACTIONS = [
  {
    id: 'd-reorder', type: 'Ask for the usual {order}', agent: 'order', effort: 8, evidence: 'note', uses: 'none', value: [0, 0],
    title: 'Ask for the usual {order}, {overdue} days past its usual gap',
    saw: 'Last {order} was {days} days ago. This {account} usually orders every {gap} days.',
    compared: 'Its own last {n} {orders} in your file.',
    why: ['An {order} past its usual gap is often the easiest sale of the day.', 'The amount is the average of its last three {orders}: an estimate.'],
    talk: ['Ask whether they need the usual {order} before stock runs low.'],
  },
  {
    id: 'd-drop', type: 'Find out why {orders} dropped', agent: 'gap', effort: 12, evidence: 'note', uses: 'none', value: [0, 0],
    title: 'Find out why {orders} dropped {pct}%',
    saw: '{Orders} in the last 90 days are {pct}% below the 90 days before ({recent} against {prior}).',
    compared: 'Its own {order} history in your file.',
    why: ['A drop this size usually has a reason: a new supplier, fewer jobs or a problem with an {order}.', 'The amount is a third of the drop, about one month: an estimate.'],
    talk: ['Ask what changed in the last three months. Listen before offering anything.'],
  },
  {
    id: 'd-lapsed', type: 'Win back a quiet {account}', agent: 'gap', effort: 12, evidence: 'note', uses: 'none', value: [0, 0],
    title: 'Win back a quiet {account}: no {order} for {days} days',
    saw: 'No {order} for {days} days. Before that it ordered about every {gap} days.',
    compared: 'Its own {order} history in your file.',
    why: ['A long silence from a regular {account} often means another supplier.', 'The amount is one month of its sales over the last year: an estimate.'],
    talk: ['Ask how business is and whether anything went wrong on the last {order}.'],
  },
  {
    id: 'd-peer', type: 'Offer a product similar {accounts} buy', agent: 'gap', effort: 10, evidence: 'note', uses: 'none', value: [0, 0],
    title: 'Offer {product}',
    saw: '{product} is not in the {orders} for this {account} in your file.',
    compared: '{share}% of similar {accounts} buy it ({peers} of {total}).',
    why: ['Similar {accounts} buy it, so it probably fits here too.', 'The amount is what a similar {account} spends on it in a month: an estimate.'],
    talk: ['Show {product} and ask whether they sell or use something like it today.'],
  },
  {
    id: 'd-first', type: 'Get a first {order}', agent: 'gap', effort: 12, evidence: 'note', uses: 'none', value: [0, 0],
    title: 'Get a first {order}',
    saw: 'No {orders} for this {account} in your file.',
    compared: 'What similar {accounts} spend in a month.',
    why: ['A first small {order} opens the account.', 'The amount is a similar {account}\'s monthly spend: an estimate.'],
    talk: ['Ask what they buy today and from whom.'],
  },
];

/** The definition behind an action id: the pack's playbook first, then the data actions. */
export const actionDef = (industry, id) => (industry.actions || []).find((d) => d.id === id) || DATA_ACTIONS.find((d) => d.id === id) || null;

const DAY = 86400000;
const median = (xs) => {
  if (!xs.length) return 0;
  const s = xs.slice().sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Per-customer facts from the file. `grouped` is the customer's {orders} newest first: { date, total, items }.
 * Every field here is computed from the file and nothing else.
 */
export function fileStats(grouped, asOf) {
  const dates = grouped.map((g) => +g.date);
  const gaps = [];
  for (let i = 0; i + 1 < dates.length; i++) gaps.push((dates[i] - dates[i + 1]) / DAY);
  const inWindow = (from, to) => grouped.filter((g) => +g.date > +asOf - from * DAY && +g.date <= +asOf - to * DAY).reduce((s, g) => s + g.total, 0);
  const last3 = grouped.slice(0, 3);
  return {
    orderCount: grouped.length,
    daysSince: dates.length ? Math.max(0, Math.round((+asOf - dates[0]) / DAY)) : null,
    gapDays: gaps.length >= 2 ? Math.max(1, Math.round(median(gaps.slice(0, 8)))) : null,
    recent90: inWindow(90, 0),
    prior90: inWindow(180, 90),
    year: inWindow(365, 0),
    avgOrder: last3.length ? last3.reduce((s, g) => s + g.total, 0) / last3.length : 0,
    products: [...new Set(grouped.flatMap((g) => g.items.map((it) => it.product)).filter(Boolean))],
  };
}

/**
 * Builds the data actions for one imported account. `peer` gives product take-up in the same segment:
 * { total, products: [{ name, buyers, monthly }] } sorted by buyers. `nice` rounds money.
 */
export function dataActionsFor(a, peer, { nice, fmt }) {
  const f = a.file;
  const out = [];
  const item = (defId, value, confidence, vars) => {
    const def = DATA_ACTIONS.find((d) => d.id === defId);
    const v = nice(Math.max(0, value));
    return {
      id: `${a.id}-${defId}${vars.key ? `-${vars.key}` : ''}`, kind: 'action', accountId: a.id, defId, agent: def.agent, type: def.type,
      title: def.title, saw: def.saw, compared: def.compared, evidence: def.evidence, effort: def.effort,
      value: v, confidence, offeringId: null, fromData: true,
      vars: { ...vars, amount: fmt.money(v), person: a.contacts[0]?.name || '', area: a.area, city: a.city },
      score: (v / def.effort) * confidence,
    };
  };
  if (!f.orderCount) {
    out.push(item('d-first', peer.monthlyAll || 0, 0.4, {}));
    return out;
  }
  const confidence = f.orderCount >= 6 ? 0.8 : 0.6;
  if (f.gapDays && f.daysSince > f.gapDays * 2.5 && f.daysSince >= 45) {
    out.push(item('d-lapsed', f.year / 12, confidence, { days: f.daysSince, gap: f.gapDays }));
  } else if (f.gapDays && f.daysSince >= f.gapDays) {
    out.push(item('d-reorder', f.avgOrder, confidence, { days: f.daysSince, gap: f.gapDays, overdue: f.daysSince - f.gapDays, n: Math.min(f.orderCount, 8) }));
  }
  // A quiet {account} is already flagged as gone quiet; counting its drop too would count the same money twice.
  const lapsed = out.some((x) => x.defId === 'd-lapsed');
  if (!lapsed && f.prior90 > 0 && f.orderCount >= 4) {
    const pct = Math.round(((f.prior90 - f.recent90) / f.prior90) * 100);
    if (pct >= 25) out.push(item('d-drop', (f.prior90 - f.recent90) / 3, confidence, { pct, recent: fmt.money(Math.round(f.recent90)), prior: fmt.money(Math.round(f.prior90)) }));
  }
  const have = new Set(f.products);
  const gaps = (peer.products || []).filter((p) => !have.has(p.name) && p.buyers / Math.max(1, peer.total) >= 0.4).slice(0, 2);
  for (const p of gaps) {
    out.push(item('d-peer', p.monthly, 0.5, { product: p.name, key: p.name.replace(/[^a-z0-9]/gi, '').slice(0, 24), share: Math.round((p.buyers / peer.total) * 100), peers: p.buyers, total: peer.total }));
  }
  out.sort((x, y) => y.score - x.score);
  let used = 0;
  out.forEach((it, i) => { it.rank = i + 1; used += it.effort; it.overBudget = i > 0 && used > a.visitMinutes; });
  return out;
}
