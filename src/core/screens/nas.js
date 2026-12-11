// Push order reconciliation: every head office push checked against the store's state before it
// ships. Rules, not a trained model: each recommendation shows the numbers behind it, and a planner
// can move the quantity to see what the store would hold.

import { esc, icon } from '../ui.js';
import { hasHq, hqFor, hqText, scope, recommend, REASONS, chainName, brandName, levelOf } from '../hq/model.js';
import { hqUi, filterBar, levelBadge, recBadge, fillSpark, reporterLabel, hqActions } from '../hq/views.js';
import { notInPack } from './hq.js';

const ORDER = { hold: 0, reduce: 1, push: 2 };

function whatIf(ctx, hq, p, r) {
  const h = hqText(ctx);
  const max = Math.max(p.qty * 2, r.absorb + 4);
  const ceil = hq.H.maxWeeks;
  const pct = Math.min(100, (r.weeks / (ceil * 1.6)) * 100);
  return `<div class="whatif" data-whatif="${p.id}">
    <label class="small" for="q-${p.id}"><b>${esc(h('What if'))}</b> ${esc(h('Move the quantity to see what the {account} would hold.'))}</label>
    <div class="wi-row"><input type="range" id="q-${p.id}" min="0" max="${max}" step="1" value="${r.qty}" data-input="nas-qty" data-id="${p.id}" aria-describedby="wi-out-${p.id}">
      <b class="tnum" data-wi="qty">${esc(ctx.fmt.number(r.qty))}</b></div>
    <div class="wi-out" id="wi-out-${p.id}" aria-live="polite">
      <div><small>${esc(h('Projected stock'))}</small><b class="tnum" data-wi="proj">${esc(h('{n} {units}', { n: ctx.fmt.number(r.projected) }))}</b></div>
      <div><small>${esc(h('Weeks of supply'))}</small><b class="tnum" data-wi="wos">${esc(r.weeks.toFixed(1))}</b></div>
      <div><small>${esc(h('Ceiling'))}</small><b class="tnum">${esc(h('{n} weeks', { n: ceil }))}</b></div>
    </div>
    <div class="wos-bar" aria-hidden="true"><span data-wi="bar" class="${r.weeks > ceil ? 'over' : ''}" style="width:${pct.toFixed(1)}%"></span><i style="left:${((ceil / (ceil * 1.6)) * 100).toFixed(1)}%"></i></div>
    <p class="small" data-wi="verdict">${recBadge(ctx, r)}</p>
  </div>`;
}

function detail(ctx, hq, p, r) {
  const h = hqText(ctx);
  const { fmt } = ctx;
  const s = r.store;
  const st = r.st;
  const last = s.weeks[s.weeks.length - 1];
  const why = r.repFull
    ? h('{Rep} reported the {back} full on {d}. A reported full {back} holds the {push}, whatever the numbers say.', { d: fmt.dateShort(r.report.date) })
    : r.action === 'push'
      ? h('The {account} has room for {a} {units} within {w} weeks of supply. The {push} fits.', { a: fmt.number(r.absorb), w: hq.H.maxWeeks })
      : r.action === 'reduce'
        ? h('Room for {a} of {q} {units} within {w} weeks of supply. Send {a}.', { a: fmt.number(r.absorb), q: fmt.number(r.qty), w: hq.H.maxWeeks })
        : h('Room for {a} {units} at most. Too little for a delivery.', { a: fmt.number(r.absorb) });
  const visitsToday = !s.accountId ? false : (ctx.data.planned || []).some((x) => x.accountId === s.accountId);
  return `<div class="nas-detail">
    <h3 class="small">${esc(h('The {account} before the push'))}</h3>
    <div class="nas-state">
      ${levelBadge(ctx, st.frontReported || levelOf(st.front, st.frontCap), '{Front}')}
      ${levelBadge(ctx, st.backReported || levelOf(st.back, st.backCap), '{Back}')}
      <span class="lvl">${icon('box', 14)}<span>${esc(h('On hand {n} {units}, sells {r} a week', { n: fmt.number(r.onHand), r: fmt.number(st.rate) }))}</span></span>
      <span class="lvl">${icon('note', 14)}<span>${esc(h('Last {rep} {order}, all brands: {n} {units}, week of {d}', { n: fmt.number(last.ordered), d: fmt.dateShort(last.start) }))}</span></span>
    </div>
    <div class="nas-fill"><small class="muted">${esc(h('Fulfillment, last 8 weeks'))}</small>${fillSpark(ctx, s)}</div>
    ${r.report ? `<p class="small muted">${esc(h('Latest {back} report: {l}, {d}. {who}.', { l: h(r.report.level === 'full' ? 'Full' : r.report.level === 'ok' ? 'Adequate' : r.report.level === 'low' ? 'Low' : 'Out'), d: r.report.live ? h('today') : fmt.dateShort(r.report.date), who: reporterLabel(ctx, r.report.live ? ctx.data.rep?.name : s.reporter, s.territory) }))}</p>` : ''}
    ${visitsToday && !p.shipped ? `<p class="notice">${icon('route', 16)}<span>${esc(h('A {rep} visits this {account} today. Their stock check updates this card.'))}</span></p>` : ''}
    <p class="small"><b>${esc(h('Why'))}</b> ${esc(why)}</p>
    ${r.excess > 0 ? `<p class="small">${esc(h('{e} {units} the {account} cannot absorb x {p} x {s}% = {v} estimated return or markdown risk.', { e: fmt.number(r.excess), p: fmt.price(r.unitPrice), s: Math.round(hq.H.returnShare * 100), v: fmt.money(r.risk) }))} <span class="muted">${esc(h('The {s}% share is a sample assumption.', { s: Math.round(hq.H.returnShare * 100) }))}</span></p>` : ''}
    ${p.shipped && r.action !== 'push' ? `<p class="small muted">${esc(h('Already shipped. The choice now is a return, a transfer to a nearby {account}, or a smaller next {push}.'))}</p>` : ''}
    ${whatIf(ctx, hq, p, r)}
    <p class="small muted">${esc(h('Brand: {b}. Rules: room on the {front} and in the {back}, a {w}-week supply ceiling, and any {back} reported full.', { b: brandName(hq, p.brand), w: hq.H.maxWeeks }))}</p>
  </div>`;
}

export function render(ctx) {
  if (!hasHq(ctx.industry)) return notInPack(ctx);
  const h = hqText(ctx);
  const { fmt } = ctx;
  const hq = hqFor(ctx);
  const u = hqUi(ctx);
  const sc = scope(hq, u);
  let rows = sc.pushes.map((p) => ({ p, r: recommend(hq, p, u.qty[p.id]) }));
  const base = sc.pushes.map((p) => ({ p, r: recommend(hq, p) }));
  const conflicts = base.filter((x) => x.r.conflict);
  const risk = base.reduce((a, x) => a + x.r.risk, 0);
  const cut = base.reduce((a, x) => a + (x.r.action === 'hold' ? x.r.qty : x.r.cut), 0);
  if (u.reason !== 'all') rows = rows.filter((x) => x.p.reason === u.reason);
  if (u.view === 'conflicts') rows = rows.filter((x) => x.r.conflict);
  rows.sort((a, b) => (b.r.conflict - a.r.conflict) || ORDER[a.r.action] - ORDER[b.r.action] || a.p.date - b.p.date);

  const chip = (k, v, label) => `<button class="chip ${u[k] === v ? 'on' : ''}" data-act="hq-set" data-k="${k}" data-v="${v}" aria-pressed="${u[k] === v}">${esc(label)}</button>`;
  const item = ({ p, r }) => {
    const s = r.store;
    const open = u.open === p.id;
    return `<li class="nas-item${r.conflict ? ' conflict' : ''}" data-push="${p.id}">
      <button class="nas-row" data-act="hq-open" data-id="${p.id}" aria-expanded="${open}">
        <span class="nas-main"><b>${esc(s.name)}</b><small class="muted">${esc(`${chainName(hq, s.chain)} · ${s.territory}`)}</small>
          <small>${esc(h(p.offeringName))} · ${esc(h('{n} {units}', { n: fmt.number(p.qty) }))} · ${esc(p.shipped ? h('Shipped {d}', { d: fmt.dateShort(p.date) }) : h('Planned {d}', { d: fmt.dateShort(p.date) }))}</small></span>
        <span class="nas-side"><span class="tag">${esc(h(REASONS[p.reason]))}</span>${recBadge(ctx, r)}${r.conflict ? `<span class="rec bad">${icon('flag', 14)}<span>${esc(h('Conflict'))}</span></span>` : ''}</span>
      </button>
      ${open ? detail(ctx, hq, p, r) : ''}
    </li>`;
  };

  return `
  <section class="screen-head">
    <span class="eyebrow">${esc(h('Head office · sample data'))}</span>
    <h1>${esc(h('{Pushes} vs what the {account} can hold'))}</h1>
    <p class="muted">${esc(h('Each {push} is checked against the latest {front} and {back} levels, recent {orders} and fulfillment.'))}</p>
  </section>
  ${filterBar(ctx, hq)}
  <section class="hq-kpis three" aria-label="${esc(h('Summary'))}">
    <div class="hq-kpi"><small>${esc(h('{Pushes} this month'))}</small><b class="tnum">${esc(fmt.number(base.length))}</b><span class="muted small">${esc(h('{n} {units}', { n: fmt.number(base.reduce((a, x) => a + x.p.qty, 0)) }))}</span></div>
    <div class="hq-kpi${conflicts.length ? ' bad' : ''}" id="nas-conflicts"><small>${esc(h('Into a {back} reported full'))}</small><b class="tnum">${esc(fmt.number(conflicts.length))}</b><span class="muted small">${esc(h('Conflicts'))}</span></div>
    <div class="hq-kpi"><small>${esc(h('Estimated return or markdown risk'))}</small><b class="tnum">${esc(fmt.moneyShort(risk))}</b><span class="muted small">${esc(h('{n} {units} to hold or cut', { n: fmt.number(cut) }))}</span></div>
  </section>
  <div class="chip-bar" role="toolbar" aria-label="${esc(h('Reason'))}">${chip('reason', 'all', h('All reasons'))}${Object.entries(REASONS).map(([k, v]) => chip('reason', k, h(v))).join('')}<span class="chip-sep"></span>${chip('view', 'all', h('All'))}${chip('view', 'conflicts', h('Conflicts only'))}</div>
  <ul class="nas-list" id="nas-list">${rows.map(item).join('') || `<li class="empty">${esc(h('No {pushes} in this view.'))}</li>`}</ul>
  <p class="foot-note">${esc(h('Sample data. Recommendations come from stated rules. A planner decides; nothing is changed in the order system.'))}</p>`;
}

export const actions = {
  ...hqActions,
  'nas-qty': ({ ctx, data, el }) => {
    const hq = hqFor(ctx);
    const p = hq.pushes.find((x) => x.id === data.id);
    if (!p) return false;
    const q = Math.max(0, Math.round(Number(el.value) || 0));
    hqUi(ctx).qty[p.id] = q;
    const r = recommend(hq, p, q);
    const box = el.closest('[data-whatif]');
    const h = hqText(ctx);
    const set = (k, v) => { const n = box?.querySelector(`[data-wi="${k}"]`); if (n) n.textContent = v; };
    set('qty', ctx.fmt.number(q));
    set('proj', h('{n} {units}', { n: ctx.fmt.number(r.projected) }));
    set('wos', r.weeks.toFixed(1));
    const ceil = hq.H.maxWeeks;
    const bar = box?.querySelector('[data-wi="bar"]');
    if (bar) { bar.style.width = `${Math.min(100, (r.weeks / (ceil * 1.6)) * 100).toFixed(1)}%`; bar.classList.toggle('over', r.weeks > ceil); }
    const v = box?.querySelector('[data-wi="verdict"]');
    if (v) v.innerHTML = recBadge(ctx, r);
    return false;
  },
};
