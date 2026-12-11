// Stock check in the visit: one tap per brand for the front and back level, one tap per blocker.
// No photos and no typing, so it fits in about ten seconds. The taps feed the head office view.
// Shown only where the pack sells through chains and only for chain accounts.

import { esc, icon } from '../ui.js';
import { hqFor, hqText } from '../hq/model.js';
import { LEVELS, BLOCKERS, latestFor, capture } from '../hq/signals.js';

export function stockCheck(ctx, a) {
  const H = ctx.industry.hq;
  if (!H || ctx.data.imported || !H.chainSegments.includes(a.segmentId)) return '';
  const h = hqText(ctx);
  const hq = hqFor(ctx);
  const open = !!ctx.ui?.stockOpen;
  const got = latestFor(ctx.data.seedKey, a.id);
  const done = Object.keys(got).filter((b) => b !== 'all' && (got[b].front || got[b].back)).length;
  const blockers = got.all?.blockers || [];
  // Brands with a head office push still to ship: the rep's tap decides these.
  const due = Object.fromEntries(hq.pushes.filter((p) => p.storeId === `S-${a.id}` && !p.shipped).map((p) => [p.brand, p]));
  const levelRow = (b, field) => `<div class="sc-line"><span class="sc-lbl">${esc(h(field === 'front' ? '{Front}' : '{Back}'))}</span><div class="sc-levels" role="group" aria-label="${esc(h(`${b.name}: {${field === 'front' ? 'Front' : 'Back'}}`))}">
    ${LEVELS.map((l) => { const on = got[b.id]?.[field] === l.id; return `<button class="sc-btn ${l.id}${on ? ' on' : ''}" data-act="stock-tap" data-acc="${a.id}" data-brand="${b.id}" data-field="${field}" data-v="${l.id}" aria-pressed="${on}">${esc(h(l.label))}</button>`; }).join('')}
  </div></div>`;
  return `<section class="card stock-check" id="stock-check">
    <button class="sc-head" data-act="stock-open" aria-expanded="${open}">
      <span>${icon('box', 18)}<b>${esc(h('Stock check'))}</b></span>
      <small class="muted">${done ? esc(h('{n} of {m} brands done', { n: done, m: hq.brands.length })) : esc(h('Optional · about 10 seconds'))}</small>
      ${icon('chevron', 16)}
    </button>
    ${open ? `<p class="small muted">${esc(h('Tap what you see. It goes to head office, so they stop pushing {units} the {account} cannot hold. Tap again to undo.'))}</p>
    <div class="sc-grid">
      <span class="sc-hd"></span><span class="eyebrow sc-hd">${esc(h('{Front}'))}</span><span class="eyebrow sc-hd">${esc(h('{Back}'))}</span>
      ${hq.brands.map((b) => `<b class="sc-brand">${esc(b.name)}${due[b.id] ? `<span class="sc-due">${esc(h('{Push} due {d}', { d: ctx.fmt.dateShort(due[b.id].date) }))}</span>` : ''}</b>${levelRow(b, 'front')}${levelRow(b, 'back')}`).join('')}
    </div>
    <p class="small"><b>${esc(h('Anything blocking?'))}</b></p>
    <div class="chip-wrap">${BLOCKERS.map((x) => { const on = blockers.includes(x.id); return `<button class="choice-chip${on ? ' on' : ''}" data-act="stock-tap" data-acc="${a.id}" data-brand="all" data-field="blocker" data-v="${x.id}" aria-pressed="${on}">${esc(h(x.label))}</button>`; }).join('')}</div>` : ''}
  </section>`;
}

export const actions = {
  'stock-open': ({ ctx }) => { const u = (ctx.ui ||= {}); u.stockOpen = !u.stockOpen; },
  'stock-tap': ({ ctx, data }) => {
    capture(ctx.data.seedKey, { accountId: data.acc, brand: data.brand, field: data.field, value: data.v });
  },
};
