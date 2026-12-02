// Competitors and the right to win, for the territory. The shelf check for one account lives in shelf.js.
// Shelf packs show who owns the shelf; other packs show who wins the spend. Rival names are fictional.

import { esc, icon, pill } from '../ui.js';
import { repOf } from '../rep/insights.js';
import { territoryShare, priceCheck, rivalMoves, rightToWin, whereToWin } from '../rep/competition.js';

export function priceTable(ctx, pc) {
  const { t, fmt } = ctx;
  if (!pc) return '';
  const keeps = pc.rows[0].keeps != null;
  return `<div class="table-scroll"><table class="data-table"><thead><tr><th>${esc(t('Brand'))}</th><th>${esc(t('Price per {u}', { u: t(pc.unit) }))}</th>${keeps ? `<th>${esc(t('{Account} keeps'))}</th>` : ''}<th>${esc(t('Moves a week'))}</th></tr></thead>
    <tbody>${pc.rows.map((r) => `<tr${r.ours ? ' class="ours"' : ''}><td>${esc(r.label)}${r.ours ? ` <small class="muted">${esc(t('(ours)'))}</small>` : ''}</td><td class="tnum">${esc(fmt.price(r.price))}</td>${keeps ? `<td class="tnum">${esc(fmt.price(r.keeps))}</td>` : ''}<td class="tnum">${r.moves.toFixed(1)}</td></tr>`).join('')}</tbody></table></div>`;
}

export function rightToWinCard(ctx, accountId, ask) {
  const { t } = ctx;
  const lines = rightToWin(ctx, accountId);
  return `<section class="dark-card" id="right-to-win"><span class="eyebrow">${esc(t('Your right to win: say these {n} things', { n: lines.length }))}</span>
    <ol class="rtw">${lines.map((l) => `<li><b>${esc(l.h)}</b> ${esc(l.b)}</li>`).join('')}</ol>
    ${ask ? `<div class="ask-for"><b>${esc(t('Ask for:'))}</b> ${esc(ask)}</div>` : ''}</section>`;
}

export function render(ctx) {
  const { t, fmt, data, industry } = ctx;
  const R = repOf(industry);
  const share = territoryShare(ctx);
  const pc = priceCheck(ctx);
  const moves = rivalMoves(ctx);
  const win = whereToWin(ctx);
  const best = data.accounts.slice().sort((a, b) => b.potential - a.potential)[0];
  const COLORS = { us: 'c-us', r1: 'c-r1', r2: 'c-r2', own: 'c-own', other: 'c-other' };

  return `
  <section class="page-head"><span class="eyebrow">${esc(R.space ? t('Your {n} {accounts} · from {space} photos this month', { n: data.accounts.length, space: R.spaceWord }) : t('Your {n} {accounts} · share of what they spend', { n: data.accounts.length }))}</span>
    <h1>${esc(t('Competitors and your right to win'))}</h1></section>
  <div class="adaptive-grid two-col">
    <section class="card" id="share"><h2>${esc(R.space ? t('Who owns the {space}', { space: R.spaceWord }) : t('Who wins the spend'))}</h2>
      <div class="split-bar">${share.map((s) => `<span class="${COLORS[s.key]}" style="flex:${s.pct}"></span>`).join('')}</div>
      <div class="share-legend">${share.map((s) => `<div><b class="tnum ${COLORS[s.key]}-text">${s.pct}%</b><small>${esc(t(s.label))}</small></div>`).join('')}</div>
      <p class="small muted">${esc(t('Our share comes from how much of each {account}\'s potential we already capture. Rival splits are sample data.'))}</p>
    </section>
    ${pc ? `<section class="card" id="price-check"><h2>${esc(t('Price check: {p}', { p: pc.offering.name }))}</h2>${priceTable(ctx, pc)}<p class="small muted">${esc(t('Sample prices. The agent never changes a price.'))}</p></section>` : `<section class="card" id="price-check"><h2>${esc(t('Price'))}</h2><p class="small">${esc(t('Price comparison is off for {industry}. Prices and terms come from the approved list only.', { industry: industry.name }))}</p></section>`}
  </div>
  <div class="adaptive-grid two-col">
    ${rightToWinCard(ctx, best.id, '')}
    <section class="card" id="moves"><h2>${esc(t('Competitor moves this week'))}</h2>${moves.map((x) => `<div class="move"><b>${esc(x.title)}</b><p class="small muted">${esc(x.text)}</p></div>`).join('')}</section>
  </div>
  <section class="card" id="where-win"><h2>${esc(R.space ? t('Where to win more {space}', { space: R.spaceWord }) : t('Where to win more spend'))}</h2>
    <div class="table-scroll"><table class="data-table"><thead><tr><th>${esc(t('{Account}'))}</th><th>${esc(t('Our share'))}</th><th>${esc(t('Up against'))}</th><th>${esc(t('Extra a month'))}</th></tr></thead>
    <tbody>${win.map((w) => `<tr><td><a href="${R.space ? `#/spot/${w.account.id}` : `#/stop/${w.account.id}`}">${esc(w.account.name)}</a></td><td class="tnum">${w.share}%</td><td>${esc(w.swap)}</td><td class="tnum money good-text">+${esc(fmt.moneyShort(w.extra))}</td></tr>`).join('')}</tbody></table></div>
  </section>
  <p class="foot-note">${esc(t('Sample numbers. {a}, {b} and {c} are made-up names.', { a: R.rivals[0], b: R.rivals[1], c: R.ownLabel }))}</p>`;
}
