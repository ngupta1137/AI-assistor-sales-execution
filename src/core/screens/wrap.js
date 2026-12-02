// Wrap-up: check the order, then send it. Every order rule still applies: blocking rules stop the send,
// approval rules route it to the manager or key account lead. Month actuals never change here.

import { esc, icon, pill } from '../ui.js';
import { wording } from '../wording.js';
import { goal, visitMoney, repState, contactWindow, firstName, todayStops, lowerFirst } from '../rep/insights.js';
import { loadSettings, downloadText } from '../data/pilot-settings.js';
import { orderMailto, ordersCsv, orderSummaryText } from '../rep/order-export.js';

export function render(ctx, [accountId]) {
  const { t, fmt, data, m, industry } = ctx;
  const a = data.byId[accountId] || data.byId[data.planned[0].accountId];
  const st = repState(ctx);
  const W = wording(industry);
  const who = firstName(contactWindow(ctx, a).contact.name);
  const money = visitMoney(ctx, a.id);
  const G = goal(ctx);
  const lines = m.orderLines(a.id).filter((l) => l.qty > 0);
  const total = lines.reduce((s, l) => s + (l.total || 0), 0);
  const rules = m.orderRules(a.id).filter((r) => r.triggered);
  const blocking = rules.filter((r) => r.blocks);
  const approval = rules.filter((r) => !r.blocks && r.kind !== 'info');
  const os = m.orderState(a.id);
  const rv = (r) => ({ limit: r.detail.limit != null ? fmt.money(r.detail.limit) : '', max: r.max ?? '', lines: (r.detail.lines || []).join(', ') });
  const note = st.notes[a.id];
  const notYet = money.tasks.filter((x) => m.outcome(x.id)?.status === 'not_done');
  const follow = st.followUps[a.id];
  const stops = todayStops(ctx);
  const next = stops.find((s) => s.accountId !== a.id && !m.visitDone(s.accountId));
  const estPct = Math.min(100 - Math.min(100, G.pct), Math.round((G.agreed / G.target) * 100));
  const mins = st.visitStart[a.id] ? Math.max(1, Math.round((Date.now() - st.visitStart[a.id]) / 60000)) : a.visitMinutes;

  return `
  <section class="wrap-head">
    <span class="big-check">${icon('check', 28)}</span>
    <h1>${money.yes.length ? esc(t('{name} said yes', { name: who })) : esc(t('{Visit} wrapped up'))}</h1>
    <p class="muted">${esc(a.name)} · ${esc(t('{n} min', { n: mins }))}</p>
  </section>

  <section class="card" id="wrap-month">
    <div class="section-head"><h2>${esc(t('Your month'))}</h2>${G.agreed ? pill(t('+{pct}% agreed today (estimate)', { pct: estPct }), 'good') : ''}</div>
    <div class="goal-bar"><span class="goal-fill" style="width:${Math.min(100, G.pct)}%"></span><span class="goal-today" style="width:${Math.max(0, estPct)}%"></span></div>
    <p class="small">${esc(t('{a} of {b} · {pct}%. Booked {orders} only; today\'s yeses count once they ship.', { a: fmt.moneyShort(G.achieved), b: fmt.moneyShort(G.target), pct: G.pct }))}</p>
  </section>

  <section class="card" id="wrap-order">
    <div class="section-head"><h2>${esc(t('Check this, then send'))}</h2>${note ? `<small class="muted">${esc(t('From your note'))}</small>` : ''}</div>
    ${note ? `<blockquote class="note-quote">"${esc(note)}"</blockquote>` : ''}
    ${money.yes.length ? `<ul class="task-lines">${money.yes.map((x) => `<li><span>${icon('check', 14)} ${esc(t(x.title, x.vars))}</span><b class="money tnum">${esc(fmt.moneyShort(x.value || 0))}</b></li>`).join('')}</ul>` : ''}
    ${notYet.length ? `<p class="small muted">${esc(t('Not yet: {list}.', { list: notYet.map((x) => `${lowerFirst(t(x.type))} (${lowerFirst(m.outcome(x.id).reason || '')})`).join(', ') }))}</p>` : ''}
    <h3 class="sub">${esc(t('{Order}'))}</h3>
    ${lines.length ? `<ul class="task-lines">${lines.map((l) => `<li><span>${esc(t(l.offering.name))} · ${l.qty} ${esc(t(l.offering.unit || ''))}</span><b class="money tnum">${l.unitPrice == null ? esc(t('Priced by a person')) : esc(fmt.money(l.total))}</b></li>`).join('')}
      <li class="total"><span>${esc(t('{Order} total'))}</span><b class="money tnum accent-text">${esc(fmt.money(total))}</b></li></ul>` : `<p class="small muted">${esc(t('No {order} lines yet.'))}</p>`}
    <a class="small link-row" href="#/order/${a.id}">${esc(t('Change the {order}'))}</a>
    <p class="small muted">${esc(t('After you send it, email it to the branch or download the file. It is not entered in your ERP automatically.'))}</p>
  </section>

  ${blocking.length ? `<div class="notice bad" id="wrap-blocked">${icon('stop', 18)}<span><b>${esc(t('Cannot send yet.'))}</b> ${esc(blocking.map((r) => t(r.text, rv(r))).join(' '))}</span></div>` : ''}
  ${!blocking.length && approval.length && !os.submitted ? `<div class="notice warn">${icon('shield', 18)}<span>${esc(t('This {order} goes to your {manager} for approval first: {why}', { why: approval.map((r) => t(r.text, rv(r))).join(' ') }))}</span></div>` : ''}
  ${os.submitted ? `<div class="notice good" id="wrap-sent">${icon('check', 18)}<span>${os.needsApproval ? esc(t('Sent for approval to the {who}.', { who: os.route === 'kam' ? t('{kam}') : t('{manager}') })) : esc(t('{Order} sent.'))}</span></div>
    ${(() => {
      const S = loadSettings();
      return `<div class="btn-row" id="wrap-handoff" style="margin-bottom:8px">
        <a class="btn secondary sm" id="wrap-order-email" style="flex:1" href="${esc(orderMailto(ctx, a.id, S.orderEmail))}">${icon('note', 16)} ${esc(S.orderEmail ? t('Email to {to}', { to: S.orderEmail }) : t('Email the {order}'))}</a>
        <button class="btn secondary sm" style="flex:1" data-act="wrap-order-csv" data-id="${a.id}" id="wrap-order-csv">${icon('note', 16)} ${esc(t('Download file'))}</button>
        <button class="btn secondary sm" style="flex:1" data-act="wrap-order-copy" data-id="${a.id}" id="wrap-order-copy">${icon('ask', 16)} ${esc(t('Share / Copy'))}</button>
      </div>${ctx.ui?.wrapCopyToast ? `<p class="small good-text">${esc(ctx.ui.wrapCopyToast)}</p>` : ''}`;
    })()}` : ''}
  ${follow ? `<div class="head-item">${icon('calendar', 18)}<span><b>${esc(t('Follow-up set for {date}:', { date: fmt.dateShort(new Date(follow.at)) }))}</b> ${esc(follow.text)}</span></div>` : ''}

  <div class="sticky-actions one">
    ${os.submitted || !lines.length
      ? `<button class="btn primary block lg" data-act="wrap-finish" data-id="${a.id}" id="wrap-finish">${m.visitDone(a.id) ? esc(t('Done')) : esc(t('Close the {visit}'))}</button>`
      : `<button class="btn primary block lg" data-act="wrap-send" data-id="${a.id}" id="wrap-send"${blocking.length ? ' disabled' : ''}>${esc(t('Send {order}'))}</button>`}
    ${next ? `<a class="small muted center link-row" href="#/stop/${next.accountId}">${esc(t('Next: {name} · {n} min away', { name: next.account.name, n: next.travelMin }))}</a>` : ''}
  </div>`;
}

function setFollowUp(ctx, a) {
  const st = repState(ctx);
  const m = ctx.m;
  const tasks = m.actionsOf(a.id);
  const yes = tasks.find((x) => m.outcome(x.id)?.status === 'done' && x.vars?.product);
  const no = tasks.find((x) => m.outcome(x.id)?.status === 'not_done' && x.vars?.product);
  const pick = no || yes;
  if (!pick || st.followUps[a.id]) return;
  const at = ctx.fmt.today.getTime() + 14 * 864e5;
  st.followUps[a.id] = { at, text: no ? ctx.t('ask again about {product}.', { product: pick.vars.product }) : ctx.t('check how {product} is doing.', { product: pick.vars.product }) };
}

export const actions = {
  'wrap-send': ({ ctx, data }) => {
    const a = ctx.data.byId[data.id];
    const r = ctx.m.submitOrder(data.id);
    if (r.ok) { setFollowUp(ctx, a); if (!ctx.m.visitDone(data.id)) ctx.m.completeVisit(data.id); }
  },
  'wrap-finish': ({ ctx, data, api }) => {
    const a = ctx.data.byId[data.id];
    setFollowUp(ctx, a);
    if (!ctx.m.visitDone(data.id)) ctx.m.completeVisit(data.id);
    api.navigate('#/today');
    return false;
  },
  'wrap-order-csv': ({ ctx, data }) => {
    const a = ctx.data.byId[data.id];
    downloadText(`order-${a.id}-${new Date().toISOString().slice(0, 10)}.csv`, ordersCsv(ctx, a.id));
    ctx.m.logAudit(ctx.data.rep.name, ctx.t('Downloaded the {order} file for {name}', { name: a.name }));
    return false;
  },
  'wrap-order-copy': ({ ctx, data, api }) => {
    const text = orderSummaryText(ctx, data.id);
    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator.share({ title: ctx.t('{Order}'), text }).catch(() => {});
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => { (ctx.ui ||= {}).wrapCopyToast = ctx.t('Summary copied. Ready to paste in email or chat.'); api.render(); }).catch(() => {});
      return false;
    }
    (ctx.ui ||= {}).wrapCopyToast = ctx.t('Summary ready to share.');
  },
};
