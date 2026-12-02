// New products: how far each account has got with the newest offering, the biggest gap, where to go next,
// what is working and what customers push back on. Counts come from the deal sample.

import { esc, icon, pill } from '../ui.js';
import { deals, repOf, lowerFirst } from '../rep/insights.js';
import { stallReasons } from './numbers.js';

export function render(ctx, [offeringId]) {
  const { t, fmt, data, industry } = ctx;
  const R = repOf(industry);
  const news = (industry.offerings || []).filter((o) => o.status === 'new' || o.status === 'focus');
  const D = deals(ctx);
  const o = news.find((x) => x.id === offeringId) || news.slice().sort((a, b) => D.filter((d) => d.offering.id === b.id).length - D.filter((d) => d.offering.id === a.id).length)[0];
  if (!o) return `<section class="page-head"><h1>${esc(t('New {offerings}'))}</h1></section><p>${esc(t('No new {offerings} in this pack.'))}</p>`;
  const mine = D.filter((d) => d.offering.id === o.id);
  const notYet = data.accounts.length - mine.length;
  const counts = R.stages.map((_, i) => (i === 0 ? mine.filter((d) => d.stage === 0).length + notYet : mine.filter((d) => d.stage >= i).length));
  const max = Math.max(1, ...counts);
  let gapAt = 0, gapSize = -1;
  for (let i = 0; i < counts.length - 1; i++) { const drop = counts[i] - counts[i + 1]; if (drop > gapSize) { gapSize = drop; gapAt = i; } }
  const best = mine.filter((d) => d.stage <= 3).sort((a, b) => b.value - a.value).slice(0, 5);
  const stalls = stallReasons(ctx).slice(0, 3);
  const ANSWERS = [
    'Agree what comes out to make room, or start with one line.',
    R.resale ? 'Show what they keep per unit, not what it costs.' : 'Share the approved price list and terms. The field cannot change them.',
    'Ask for two minutes and leave the one-page sheet.',
    'Show what is different, using their own numbers.',
    'Start small and agree a date to check together.',
  ];
  const idxOf = (reason) => R.notYet.findIndex((r) => t(r, { Contact: t('{Contact}') }) === reason);
  const triedToYes = counts[2] ? Math.round((counts[3] / counts[2]) * 100) : 0;

  return `
  <section class="page-head"><span class="eyebrow">${esc(t('New {offering} · your {n} {accounts}', { n: data.accounts.length }))}</span><h1>${esc(o.name)}</h1>
    ${news.length > 1 ? `<div class="seg-ctl">${news.map((x) => `<a class="seg ${x.id === o.id ? 'on' : ''}" href="#/products/${x.id}">${esc(x.name)}</a>`).join('')}</div>` : ''}</section>
  <section class="card" id="funnel"><h2>${esc(t('How far each {account} has got'))}</h2>
    <div class="funnel">${counts.map((c, i) => `<div class="f-col"><span class="f-bar" style="height:${Math.max(4, Math.round((c / max) * 100))}%"></span><b class="tnum">${c}</b><small>${esc(t(i === 0 ? 'Not pitched yet' : R.stages[i]))}</small></div>`).join('')}</div>
    <div class="tip-box warn"><b>${esc(t('The biggest gap:'))}</b> ${esc(t('{n} {accounts} stop between "{a}" and "{b}". Start there.', { n: gapSize, a: t(gapAt === 0 ? 'Not pitched yet' : R.stages[gapAt]), b: t(R.stages[gapAt + 1]) }))}</div>
  </section>
  <div class="adaptive-grid two-col">
    <section class="card" id="best-next"><h2>${esc(t('Best next {accounts} for it'))}</h2>
      <ul class="group list">${best.map((d) => `<li><a class="row" href="#/stop/${d.accountId}"><span class="row-main"><b>${esc(d.account.name)}</b><small>${esc(t('In the way: {x}', { x: d.blocker ? lowerFirst(t(d.blocker, { Contact: t('{contact}') })) : t('not pitched') }))} · ${esc(t('Next: {n}', { n: lowerFirst(t(d.next)) }))}</small></span><b class="money tnum">${esc(fmt.moneyShort(d.value))}</b></a></li>`).join('')}</ul></section>
    <section class="card" id="working"><h2>${esc(t("What's working"))}</h2>
      <p class="small">${esc(t('{pct}% of {accounts} who tried it said yes.', { pct: triedToYes }))}</p>
      <p class="small">${esc(t('{n} {accounts} already have it live.', { n: counts[4] || 0 }))}</p>
      <h3 class="sub">${esc(t('What {contacts} push back on'))}</h3>
      <ul class="qa-list">${stalls.map((s) => `<li><b>"${esc(s.reason)}"</b><small>${esc(t(ANSWERS[Math.max(0, idxOf(s.reason))]))}</small></li>`).join('')}</ul></section>
  </div>
  <p class="foot-note">${esc(t('Sample deals for this demo.'))}</p>`;
}
