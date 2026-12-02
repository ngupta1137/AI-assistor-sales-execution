// In the visit: one task at a time. "Said yes" or "Not yet" with a one-tap reason.
// Said yes approves the AI's suggestion and records it done (with a photo first when the task needs one).
// Not yet records the customer's reason, which feeds the "why deals stall" view. "Doesn't fit" opens the
// full review, where the rep can adjust or override with a reason routed to the manager.

import { esc, icon, pill } from '../ui.js';
import { topTasks, taskLabel, talkFor, visitMoney, repOf, repState, contactWindow, firstName } from '../rep/insights.js';

export function render(ctx, [accountId]) {
  const { t, fmt, data, m, industry } = ctx;
  const a = data.byId[accountId] || data.byId[data.planned[0].accountId];
  const R = repOf(industry);
  const st = repState(ctx);
  const w = contactWindow(ctx, a);
  const who = firstName(w.contact.name);
  const money = visitMoney(ctx, a.id);
  const tasks = topTasks(ctx, a.id);
  const status = (x) => m.outcome(x.id)?.status;
  const now = tasks.find((x) => !status(x) || ctx.ui?.notYetOpen === x.id || ctx.ui?.photoFor === x.id);
  const started = st.visitStart[a.id];
  const mins = started ? Math.max(1, Math.round((Date.now() - started) / 60000)) : 0;
  const open = ctx.ui?.notYetOpen;
  const note = st.notes[a.id] || '';

  const row = (x) => {
    const s = status(x);
    const o = m.outcome(x.id) || {};
    if (s === 'done') return `<li class="task-row yes" data-task="${x.id}">${icon('check', 18)}<span>${esc(taskLabel(ctx, x))}</span><b class="money tnum">${esc(fmt.moneyShort(x.value || 0))}</b></li>`;
    if (s === 'not_done') return `<li class="task-row no" data-task="${x.id}">${icon('clock', 18)}<span>${esc(taskLabel(ctx, x))}<small>${esc(t('Not yet: {reason}', { reason: o.reason || '' }))}</small></span><button class="link-btn" data-act="task-reopen" data-id="${x.id}">${esc(t('Undo'))}</button></li>`;
    return `<li class="task-row todo" data-task="${x.id}"><span class="ring"></span><span>${esc(taskLabel(ctx, x))}</span><b class="money tnum">${esc(fmt.moneyShort(x.value || 0))}</b></li>`;
  };

  const nowCard = now ? `<section class="now-card" id="task-now" data-task="${now.id}">
    <div class="now-top"><span class="eyebrow accent-text">${esc(t('Now'))}</span><b class="money tnum">${esc(fmt.moneyShort(now.value || 0))}</b></div>
    <h2>${esc(taskLabel(ctx, now))}</h2>
    ${talkFor(ctx, now) ? `<p>${esc(talkFor(ctx, now))}</p>` : ''}
    ${now.defId === 'sample' || /sample|trial|drop/i.test(String(now.title || '')) ? `<div style="margin:6px 0"><a class="btn secondary sm" href="#/sample-log/${a.id}" style="min-height:44px">${icon('box', 14)} ${esc(t('Log sample drop & lot'))}</a></div>` : ''}
    ${now.vars?.product && (now.offeringId || now.defId === 'd-peer') && !m.orderState(a.id).submitted ? `<div style="margin:6px 0"><button class="btn secondary sm" data-act="visit-add-order" data-acc="${a.id}" data-off="${esc(now.offeringId || '')}" data-name="${esc(now.vars.product)}" style="min-height:44px">${icon('cart', 14)} ${esc(t('Add {p} to {order}', { p: now.vars.product }))}</button></div>` : ''}
    ${ctx.ui?.visitOrderToast ? `<p class="small good-text">${esc(ctx.ui.visitOrderToast)}</p>` : ''}
    ${ctx.ui?.photoFor === now.id ? `<div class="photo-step"><p class="small"><b>${esc(t('{name} said yes.', { name: who }))}</b> ${esc(t('This task needs a photo as proof.'))}</p>
      <button class="btn primary block" data-act="task-photo" data-id="${now.id}" id="task-photo">${icon('camera', 18)} ${esc(t('Take the photo'))}</button></div>` : `
    <div class="btn-row two">
      <button class="btn primary lg" data-act="task-yes" data-id="${now.id}" id="said-yes">${esc(t('{name} said yes', { name: who }))}</button>
      <button class="btn secondary lg" data-act="task-notyet" data-id="${now.id}" id="not-yet" aria-expanded="${open === now.id}">${esc(t('Not yet'))}</button>
    </div>
    ${open === now.id ? `<p class="small muted">${esc(t('Tap why. It helps the next {visit}.'))}</p>
      <div class="chip-wrap">${R.notYet.map((r, i) => `<button class="choice-chip" data-act="task-reason" data-id="${now.id}" data-idx="${i}" data-reason="${esc(t(r, { Contact: who }))}">${esc(t(r, { Contact: who }))}</button>`).join('')}</div>` : ''}`}
    <a class="small muted-link" href="#/brief/${a.id}">${esc(t("Doesn't fit this {account}? Change or override it"))}</a>
  </section>` : `<div class="notice good">${icon('check', 18)}<span>${esc(t('All three tasks covered. Finish the {visit} to check the {order}.'))}</span></div>`;

  return `
  <section class="visit-head">
    <div><span class="eyebrow">${esc(t('At {name}', { name: a.name }))}</span><h1>${esc(t('Your {visit}'))}</h1></div>
    <span class="time-pill tnum">${mins ? esc(t('{n} of {total} min', { n: mins, total: a.visitMinutes })) : esc(t('{total} min planned', { total: a.visitMinutes }))}</span>
  </section>
  <section class="money-card">
    <div><small>${esc(t('Agreed so far'))}</small><b class="tnum">${esc(fmt.moneyShort(money.sofar))}</b></div>
    <div class="right"><small>${esc(t('Could reach'))}</small><b class="tnum accent-text">${esc(fmt.moneyShort(money.could))}</b></div>
  </section>
  <ol class="task-list">${tasks.filter((x) => x !== now && status(x)).map(row).join('')}</ol>
  ${nowCard}
  <ol class="task-list">${tasks.filter((x) => x !== now && !status(x)).map(row).join('')}</ol>
  ${ctx.ui?.noteOpen ? `<section class="card" id="voice-note"><label class="small" for="visit-note"><b>${esc(t('Note'))}</b> ${esc(t('Type it, or use the microphone on your keyboard.'))}</label>
    <textarea id="visit-note" data-change="visit-note" data-id="${a.id}" rows="3">${esc(note)}</textarea></section>` : ''}
  <p class="foot-note">${esc(t('Values are estimates worked out by rules. Only booked {orders} count toward your goal.'))}</p>
  <div class="visit-bar">
    ${R.space ? `<a class="bar-btn" href="#/spot/${a.id}" id="space-check">${icon('camera', 20)}<span>${esc(t('{space} check', { space: R.spaceWord.replace(/^./, (ch) => ch.toUpperCase()) }))}</span></a>` : `<button class="bar-btn" data-act="visit-photo" data-id="${a.id}">${icon('camera', 20)}<span>${esc(t('Photo'))}</span></button>`}
    <button class="bar-btn" data-act="visit-note-open">${icon('note', 20)}<span>${esc(t('Note'))}</span></button>
    <a class="bar-btn primary" href="#/wrap/${a.id}" id="finish-visit">${icon('check', 20)}<span>${esc(t('Finish {visit}'))}</span></a>
  </div>`;
}

const ensureApproved = (ctx, id) => { if (!ctx.m.decision(id)) ctx.m.decide(id, { status: 'approved' }, { persona: ctx.persona, screen: 'visit' }); };

export const actions = {
  'task-yes': ({ ctx, data }) => {
    const it = ctx.m.findAction(data.id);
    ensureApproved(ctx, data.id);
    if (it?.evidence === 'photo' && !ctx.m.outcome(data.id)?.evidence) { (ctx.ui ||= {}).photoFor = data.id; return; }
    ctx.m.setEvidence(data.id, { type: 'note', text: ctx.t('Agreed in the {visit}') });
    ctx.m.recordOutcome(data.id, { status: 'done' });
    if (ctx.ui) ctx.ui.notYetOpen = null;
  },
  'task-photo': ({ ctx, data }) => {
    ctx.m.setEvidence(data.id, { type: 'photo', text: ctx.t('Photo taken in the {visit}') });
    ctx.m.recordOutcome(data.id, { status: 'done' });
    ctx.ui.photoFor = null;
  },
  'task-notyet': ({ ctx, data }) => { const u = (ctx.ui ||= {}); u.notYetOpen = u.notYetOpen === data.id ? null : data.id; },
  'task-reason': ({ ctx, data }) => {
    ensureApproved(ctx, data.id);
    ctx.m.recordOutcome(data.id, { status: 'not_done', reason: data.reason, notYet: true });
    const it = ctx.m.findAction(data.id);
    repState(ctx).notYet.push({ idx: Number(data.idx), reason: data.reason, accountId: it?.accountId, taskId: data.id });
    ctx.ui.notYetOpen = null;
  },
  'task-reopen': ({ ctx, data }) => {
    delete ctx.m.session.outcomes[data.id];
    const st = repState(ctx);
    st.notYet = st.notYet.filter((x) => x.taskId !== data.id);
  },
  'visit-note-open': ({ ctx }) => { const u = (ctx.ui ||= {}); u.noteOpen = !u.noteOpen; },
  'visit-note': ({ ctx, data, el }) => { repState(ctx).notes[data.id] = el.value; return false; },
  'visit-photo': ({ ctx, data }) => { repState(ctx).photos[data.id] = (repState(ctx).photos[data.id] || 0) + 1; (ctx.ui ||= {}).todayToast = ctx.t('Photo saved to the {visit} record.'); },
  'visit-add-order': ({ ctx, data }) => {
    const ok = data.off ? ctx.m.addOrderLine(data.acc, data.off, 1) : ctx.m.addOrderProductByName(data.acc, data.name, 1);
    (ctx.ui ||= {}).visitOrderToast = ok ? ctx.t('Added {p} to the {order}.', { p: data.name }) : ctx.t('Could not add line.');
  },
};
