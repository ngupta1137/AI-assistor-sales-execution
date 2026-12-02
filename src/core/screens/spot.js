// Shelf check for one account: a simulated photo read into a grid, price on the shelf, a competitor move
// and the right to win, with one ask the rep can take into the pitch. Simulated and labelled so.

import { esc, icon } from '../ui.js';
import { repOf, repState } from '../rep/insights.js';
import { spaceOf, priceCheck, rivalMoves, leadOffering } from '../rep/competition.js';
import { priceTable, rightToWinCard } from './competitors.js';

export function render(ctx, [accountId]) {
  const { t, fmt, data, industry } = ctx;
  const a = data.byId[accountId] || data.byId[data.planned[0].accountId];
  const R = repOf(industry);
  if (!R.space) return `<a class="back" href="#/visit/${a.id}">${icon('back', 18)} ${esc(t('Back'))}</a><section class="page-head"><h1>${esc(t('Competitors'))}</h1></section><p>${esc(t('{industry} has no display space to photograph. See Competitors for share of spend.', { industry: industry.name }))}</p><a class="btn secondary" href="#/competitors">${esc(t('Competitors'))}</a>`;
  const retake = repState(ctx).photos[`space:${a.id}`] || 0;
  const S = spaceOf(ctx, a.id, retake);
  const pc = priceCheck(ctx);
  const move = rivalMoves(ctx)[0];
  const lead = leadOffering(ctx);
  const ask = t("{rival}'s {n} slowest spots for {product}.", { rival: R.rivals[0], n: Math.max(1, Math.min(2, S.r1 - 8)), product: lead.name });
  const pctOf = (n) => Math.round((n / S.cells.length) * 100);

  return `
  <a class="back" href="#/visit/${a.id}">${icon('back', 18)} ${esc(t('Back to the {visit}'))}</a>
  <section class="page-head"><h1>${esc(t('{s} check', { s: R.spaceWord.replace(/^./, (c) => c.toUpperCase()) }))}</h1><p class="head-meta">${esc(a.name)} · ${esc(t('photo at {time}', { time: fmt.time(S.takenAt) }))}</p></section>
  <section class="card" id="space-grid"><div class="space-grid">${[0, 1, 2].map((r) => `<div class="space-row">${S.cells.slice(r * 8, r * 8 + 8).map((c) => `<span class="cell c-${c}"></span>`).join('')}</div>`).join('')}</div>
    <div class="share-legend inline"><span><i class="c-us"></i>${esc(t('Ours'))}</span><span><i class="c-r1"></i>${esc(R.rivals[0])}</span><span><i class="c-own"></i>${esc(R.ownLabel)}</span><span><i class="c-empty"></i>${esc(t('Empty'))}</span></div></section>
  <div class="stat-tiles">
    <div><b class="tnum good-text">${pctOf(S.us)}%</b><small>${esc(t('is ours ({n} of {m})', { n: S.us, m: S.cells.length }))}</small></div>
    <div><b class="tnum warn-text">${pctOf(S.r1)}%</b><small>${esc(t('is {r}', { r: R.rivals[0] }))}</small></div>
    <div><b class="tnum bad-text">${S.empty}</b><small>${esc(t('empty spots, {n} of them ours', { n: S.emptyOurs }))}</small></div>
  </div>
  ${pc ? `<section class="card"><h2>${esc(t('Price on the {space} today', { space: R.spaceWord }))}</h2>${priceTable(ctx, pc)}</section>` : ''}
  <div class="notice warn"><span><b>${esc(t('Competitor move:'))}</b> ${esc(move.title)}.</span></div>
  ${rightToWinCard(ctx, a.id, ask)}
  <p class="foot-note">${esc(t('Simulated photo reading. Sample numbers and made-up brand names.'))}</p>
  <div class="sticky-actions"><button class="btn secondary" data-act="space-retake" data-id="${a.id}">${esc(t('Retake photo'))}</button><button class="btn primary" data-act="space-use" data-id="${a.id}" data-ask="${esc(ask)}">${esc(t('Use in my pitch'))}</button></div>`;
}

export const actions = {
  'space-retake': ({ ctx, data }) => { const p = repState(ctx).photos; const k = `space:${data.id}`; p[k] = (p[k] || 0) + 1; },
  'space-use': ({ ctx, data, api }) => {
    const st = repState(ctx);
    st.notes[data.id] = `${st.notes[data.id] ? `${st.notes[data.id]} ` : ''}${ctx.t('Ask for:')} ${data.ask}`;
    ctx.m.logAudit(ctx.data.rep.name, ctx.t('Space check added to the pitch at {name}', { name: ctx.data.byId[data.id].name }));
    (ctx.ui ||= {}).noteOpen = true;
    api.navigate(`#/visit/${data.id}`);
    return false;
  },
};
