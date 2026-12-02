// R5 Order or proposal builder: suggested lines with reasons, adjustable quantities,
// approval rules and prerequisites from the pack, evaluated live and re-checked on submit.
// No ERP connection: a submitted {order} is saved on the phone and leaves as an email or a CSV file.

import { esc, icon, pill, agentTag } from '../ui.js';
import { loadSettings, downloadText } from '../data/pilot-settings.js';
import { orderMailto, ordersCsv, orderSummaryText } from '../rep/order-export.js';

const recipientName = (t, route) => t(route === 'kam' ? '{kam}' : '{manager}');

export function render(ctx, [accountId]) {
  const { t, fmt, data, m } = ctx;
  const a = data.byId[accountId] || data.byId[data.planned[0].accountId];
  const st = m.orderState(a.id);
  const lines = m.orderLines(a.id);
  const total = lines.reduce((s, l) => s + l.total, 0);
  const humanPriced = lines.some((l) => l.unitPrice == null && l.qty > 0);
  const rules = m.orderRules(a.id);
  const blocking = rules.filter((r) => r.triggered && r.blocks);
  const approval = rules.filter((r) => r.triggered && !r.blocks && r.kind !== 'info');
  const stopped = m.agentStopped('order');
  const route = st.submitted ? st.route : m.approvalRoute(a.id);
  const vars = (r) => ({ limit: r.detail.limit != null ? fmt.money(r.detail.limit) : '', max: r.max ?? '', lines: (r.detail.lines || []).join(', ') });

  const rows = lines.map((l) => `<li class="line${l.changed ? ' changed' : ''}" data-line="${l.offeringId}" data-unit="${l.unitPrice ?? ''}">
      <b class="row-main" style="font-size:16px">${esc(t(l.offering.name))}</b>
      <small>${esc(t(l.offering.category))} · ${l.unitPrice == null ? esc(t('Price set by people, not the agent')) : l.unitPrice === 0 ? 'No charge' : `${esc(fmt.price(l.unitPrice))} per ${esc(t(l.offering.unit))}`}</small>
      <span class="reason">${icon('agent', 14)}<span>${esc(t(l.reason, l.vars))}</span></span>
      <div class="line-foot"><div class="stepper" role="group" aria-label="${esc(`Quantity of ${t(l.offering.name)}`)}">
          <button class="step" data-act="qty" data-id="${a.id}" data-o="${l.offeringId}" data-d="-1" aria-label="Less" ${st.submitted || l.qty === 0 ? 'disabled' : ''}>−</button>
          <span class="qty" data-qty="${l.offeringId}">${l.qty}</span>
          <button class="step" data-act="qty" data-id="${a.id}" data-o="${l.offeringId}" data-d="1" aria-label="More" ${st.submitted ? 'disabled' : ''}>+</button>
        </div>
        <span class="small">${l.changed ? `<span class="info-text">Changed from ${l.suggested}</span> · ` : ''}<b class="money">${l.unitPrice ? esc(fmt.money(l.total)) : ''}</b></span>
      </div></li>`).join('');

  const ruleRows = rules.map((r) => {
    const tone = r.kind === 'info' ? 'muted' : r.triggered ? (r.blocks ? 'bad' : 'warn') : 'good';
    const label = r.kind === 'info' ? 'Rule'
      : r.kind === 'prerequisite' ? (r.triggered ? 'Missing' : r.detail.applies ? 'Done' : 'Not needed')
        : r.triggered ? (r.blocks ? 'Blocked' : 'Needs approval') : 'Within limit';
    const link = r.kind === 'prerequisite' && r.triggered && r.detail.actionId ? `<a class="btn secondary sm" href="#/action/${r.detail.actionId}">Open the action that completes this</a>` : '';
    return `<li class="rule" data-rule="${r.kind}" data-triggered="${r.triggered}"><span>${pill(label, tone)}</span><span>${esc(t(r.text, vars(r)))}</span>${link}</li>`;
  }).join('');

  const S = loadSettings();
  const hasQty = lines.some((l) => l.qty > 0);
  const fromFile = lines.some((l) => l.priceSource === 'file');
  const catalog = ctx.data.catalogOfferings || ctx.industry.offerings || [];
  const lineIds = new Set(lines.map((l) => l.offeringId));
  const q = String(ctx.ui?.orderSearch || '').trim().toLowerCase();
  const addable = catalog.filter((o) => !lineIds.has(o.id) && (!q || t(o.name).toLowerCase().includes(q) || String(o.id).toLowerCase().includes(q))).slice(0, 12);
  const peerRecs = (m.actionsOf(a.id) || []).filter((x) => x.vars?.product && !lines.some((l) => t(l.offering.name).toLowerCase() === String(x.vars.product).toLowerCase()));
  const totalUnits = lines.reduce((s, l) => s + (l.qty || 0), 0);
  const showScheme = (Number(S.schemeMinQty) > 0 && Number(S.schemeDiscountPct) > 0) || (!ctx.data.imported && ctx.industry.execution?.rep?.resale && ctx.industry.execution?.offers?.mode !== 'off');
  const minUnits = Number(S.schemeMinQty) > 0 ? Number(S.schemeMinQty) : 20;
  const pctOff = Number(S.schemeDiscountPct) > 0 ? Number(S.schemeDiscountPct) : 5;
  const schemeMet = totalUnits >= minUnits;
  const discountPreview = schemeMet ? total * (pctOff / 100) : 0;
  let dock;
  if (st.submitted) {
    dock = `<div class="total-line"><span class="small muted">${humanPriced ? 'Priced lines total' : 'Total'}</span><b id="order-total">${esc(fmt.money(total))}</b></div>
      <div class="notice ${st.needsApproval ? 'warn' : 'good'}" id="order-status">${icon(st.needsApproval ? 'clock' : 'check', 18)}<span>${st.needsApproval
  ? esc(t(`Pending approval with your ${recipientName(t, st.route)}. Acknowledgement shows in their queue.`))
  : esc(t('{Order} saved on this phone.'))} ${esc(t('It is not in your ERP yet. Send it to the branch.'))}</span></div>
      ${ctx.ui?.orderCopyToast ? `<p class="small good-text">${esc(ctx.ui.orderCopyToast)}</p>` : ''}
      ${ctx.ui?.orderCopyToast ? `<p class="small good-text">${esc(ctx.ui.orderCopyToast)}</p>` : ''}
      ${ctx.ui?.orderServerToast ? `<p class="small ${ctx.ui.orderServerOk ? 'good-text' : 'warn-text'}">${esc(ctx.ui.orderServerToast)}</p>` : ''}
      <div class="btn-row" id="order-send">
        <a class="btn secondary sm" id="order-email" style="flex:1" href="${esc(orderMailto(ctx, a.id, S.orderEmail))}">${icon('note', 16)} ${esc(S.orderEmail ? t('Email to {to}', { to: S.orderEmail }) : t('Email the {order}'))}</a>
        <button class="btn secondary sm" style="flex:1" data-act="order-csv" data-id="${a.id}" id="order-csv">${icon('note', 16)} ${esc(t('Download file'))}</button>
        <button class="btn secondary sm" style="flex:1" data-act="order-copy" data-id="${a.id}" id="order-copy">${icon('ask', 16)} ${esc(t('Share / Copy'))}</button>
        ${S.serverUrl ? `<button class="btn secondary sm" style="flex:1" data-act="order-push-server" data-id="${a.id}" id="order-push-server">${icon('sync', 16)} ${esc(t('Sync to server'))}</button>` : ''}
      </div>
      ${ctx.app.offline ? `<p class="small muted">${esc(t('Offline: the email opens when you have signal. The file works now.'))}</p>` : ''}
      <a class="btn primary block" href="#/complete/${a.id}">${esc(t('Finish {visit}'))}</a>`;
  } else {
    const why = stopped ? 'Order agent stopped. You can edit this draft. Submission is paused.'
      : blocking.length ? (blocking[0].kind === 'prerequisite' ? 'A required step is missing. See the rules above.' : 'Fix the blocked line before submitting.')
        : !hasQty ? 'Add at least one line to send an {order}.' : '';
    dock = `<div class="total-line"><span class="small muted">${humanPriced ? 'Priced lines total' : 'Total'}</span><b id="order-total">${esc(fmt.money(total))}</b></div>
      ${why ? `<p class="small warn-text">${esc(t(why))}</p>` : approval.length ? `<p class="small muted">${esc(t(`Goes to your ${recipientName(t, route)} for approval.`))}</p>` : ''}
      <button class="btn primary block" data-act="submit-order" data-id="${a.id}" id="submit-order" ${blocking.length || stopped || !hasQty ? 'disabled' : ''}>
        ${approval.length ? 'Send for approval' : esc(t('Submit {order}'))}</button>`;
  }

  const html = `
  <a class="back" href="#/brief/${a.id}">${icon('back', 18)} ${esc(t('{Visit} brief'))}</a>
  <section class="page-head">
    <span class="eyebrow">${esc(t('{Order}'))}</span>
    <h1>${esc(a.name)}</h1>
    <p style="margin-top:8px">${agentTag('order')}</p>
    <p class="small muted" style="margin-top:8px">${esc(lines.length ? t(`Draft with ${lines.length} suggested lines. Change any quantity. Nothing is sent until you submit.`) : t('No lines yet for this {account}. Use Add {offering} below to build the draft.'))}</p>
  </section>
  ${stopped && !st.submitted ? `<div class="notice warn">${icon('stop', 18)}<span>${esc(t('Order agent stopped. You can edit this draft. Submission is paused.'))}</span></div>` : ''}
  ${!st.submitted && peerRecs.length ? `<section class="card tight" id="order-peer-rec">
    <div class="section-head"><b>${esc(t('Gap suggestions not on the {order} yet'))}</b></div>
    <ul class="group list">${peerRecs.map((x) => `<li class="row"><span class="row-main"><b>${esc(x.vars.product)}</b><small>${esc(t(x.compared, x.vars))}</small></span>
      <button class="btn secondary sm" data-act="order-add-name" data-id="${a.id}" data-name="${esc(x.vars.product)}" data-price="${x.value ? Math.round((x.value / 4) * 100) / 100 : ''}" style="min-height:44px;min-width:44px">${icon('cart', 14)} ${esc(t('Add'))}</button></li>`).join('')}</ul>
  </section>` : ''}
  ${lines.length ? `<h2 style="margin-top:12px">Suggested lines</h2><ul class="group">${rows}</ul>` : ''}
  ${!st.submitted ? `<section class="card tight" id="order-add-box" style="margin-top:12px">
    <div class="section-head"><b>${esc(t('Add more {offerings}'))}</b>
      <button class="btn secondary sm" data-act="order-add-toggle" id="order-add-toggle" style="min-height:44px;min-width:44px">${ctx.ui?.orderAddOpen ? esc(t('Hide catalog')) : esc(t('Browse catalog'))}</button>
    </div>
    ${ctx.ui?.orderAddOpen ? `<div style="margin-top:8px;display:flex;flex-direction:column;gap:8px" id="order-add-panel">
      <input class="input" id="order-add-search" type="search" value="${esc(ctx.ui?.orderSearch || '')}" data-input="order-add-search" placeholder="${esc(t('Search {offerings} by name or code'))}" style="min-height:44px">
      <ul class="group list">${addable.map((o) => `<li class="row"><span class="row-main"><b>${esc(t(o.name))}</b><small>${esc(t(o.category))}${o.price != null ? ` · ${esc(fmt.price(o.price))}` : ''}</small></span>
        <button class="btn primary sm" data-act="order-add-line" data-id="${a.id}" data-o="${esc(o.id)}" style="min-height:44px;min-width:44px">${esc(t('Add'))}</button></li>`).join('') || `<li class="empty">${esc(t('No more matching {offerings}.'))}</li>`}</ul>
    </div>` : ''}
  </section>` : ''}
  ${showScheme && lines.length ? `<details class="fold" id="order-scheme"><summary>${esc(t('Volume allowance check'))}<span class="sum-end">${schemeMet ? pill(t('{pct}% off ({units} units)', { pct: pctOff, units: totalUnits }), 'good') : pill(t('{n} more for {pct}% off', { n: Math.max(0, minUnits - totalUnits), pct: pctOff }), 'info')}</span></summary>
    <div class="fold-body">
      <div class="facts">
        <div><small>${esc(t('Units in draft'))}</small><b>${totalUnits}</b></div>
        <div><small>${esc(t('Threshold'))}</small><b>${minUnits} units</b></div>
        <div><small>${esc(t('Est. invoice net'))}</small><b class="money">${esc(fmt.money(Math.max(0, total - discountPreview)))}</b></div>
      </div>
      <p class="small muted">${esc(Number(S.schemeDiscountPct) > 0 ? t('Calculated from your Admin Pilot settings ({pct}% at {min}+ units). Final invoice terms are confirmed by the branch.', { pct: pctOff, min: minUnits }) : t('Sample tier check ({pct}% at {min}+ units). Final invoice terms are confirmed by the branch.', { pct: pctOff, min: minUnits }))}</p>
    </div></details>` : ''}
  <section><h2>Rules</h2><ul class="group rules" style="margin-top:12px">${ruleRows}</ul></section>
  <p class="foot-note" id="price-note">${esc(fromFile
    ? t('Prices are what this {account} paid on recent {orders} in your file. The branch confirms the price. No tax, discount or delivery date is worked out here.')
    : t('Prices are sample list prices. The branch confirms the price. No tax, discount or delivery date is worked out here.'))}</p>`;
  return { html, dock };
}

export const actions = {
  qty: ({ ctx, data }) => {
    const line = ctx.m.orderLines(data.id).find((l) => l.offeringId === data.o);
    if (line) ctx.m.setQty(data.id, data.o, line.qty + Number(data.d));
  },
  'order-add-toggle': ({ ctx }) => { (ctx.ui ||= {}).orderAddOpen = !ctx.ui.orderAddOpen; },
  'order-add-search': ({ ctx, el }) => { (ctx.ui ||= {}).orderSearch = el.value; },
  'order-add-line': ({ ctx, data }) => {
    ctx.m.addOrderLine(data.id, data.o, 1);
    const cat = ctx.data.catalogOfferings || ctx.industry.offerings || [];
    const item = cat.find((x) => x.id === data.o);
    ctx.m.logAudit(ctx.data.rep.name, ctx.t('Added {name} to {order}', { name: item ? ctx.t(item.name) : data.o }));
  },
  'order-add-name': ({ ctx, data }) => {
    const p = data.price ? Number(data.price) : null;
    ctx.m.addOrderProductByName(data.id, data.name, 1, p);
    ctx.m.logAudit(ctx.data.rep.name, ctx.t('Added {name} to {order}', { name: data.name }));
  },
  'submit-order': ({ ctx, data }) => { ctx.m.submitOrder(data.id); },
  'order-csv': ({ ctx, data }) => {
    const a = ctx.data.byId[data.id];
    downloadText(`order-${a.id}-${new Date().toISOString().slice(0, 10)}.csv`, ordersCsv(ctx, a.id));
    ctx.m.logAudit(ctx.data.rep.name, ctx.t('Downloaded the {order} file for {name}', { name: a.name }));
    return false;
  },
  'order-copy': ({ ctx, data, api }) => {
    const text = orderSummaryText(ctx, data.id);
    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator.share({ title: ctx.t('{Order}'), text }).catch(() => {});
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => { (ctx.ui ||= {}).orderCopyToast = ctx.t('Summary copied. Ready to paste in email or chat.'); api.render(); }).catch(() => {});
      return false;
    }
    (ctx.ui ||= {}).orderCopyToast = ctx.t('Summary ready to share.');
  },
  'order-push-server': ({ ctx, data, api }) => {
    const S = loadSettings();
    const base = S.serverUrl;
    if (!base) return false;
    const a = ctx.data.byId[data.id];
    const st = ctx.m.orderState(a.id);
    const lines = ctx.m.orderLines(a.id).filter((l) => l.qty > 0);
    const total = lines.reduce((s, l) => s + l.total, 0);
    const headers = { 'Content-Type': 'application/json', ...(S.syncToken ? { Authorization: `Bearer ${S.syncToken}` } : { 'X-Tenant-ID': ctx.app.config.industryId || 'default' }) };
    fetch(`${base}/api/v1/orders`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        accountId: a.id,
        accountName: a.name,
        rep: ctx.data.rep.name,
        status: st.needsApproval ? 'pending_approval' : 'submitted',
        total,
        lines: lines.map((l) => ({ offeringId: l.offeringId, name: ctx.t(l.offering.name), qty: l.qty, unitPrice: l.unitPrice, lineTotal: l.total })),
      }),
    }).then((r) => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(() => {
      (ctx.ui ||= {}).orderServerOk = true;
      ctx.ui.orderServerToast = ctx.t('Synced to server.');
      ctx.m.logAudit(ctx.data.rep.name, ctx.t('Synced {order} for {name} to server', { name: a.name }));
      api.render();
    }).catch(() => {
      (ctx.ui ||= {}).orderServerOk = false;
      ctx.ui.orderServerToast = ctx.t('Could not reach sync server. File download still works.');
      api.render();
    });
    return false;
  },
};
