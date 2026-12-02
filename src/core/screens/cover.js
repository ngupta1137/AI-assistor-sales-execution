// Cover a territory: pick up a colleague's route at the last minute. What you need to know in 30 seconds,
// promises due today, and their notes stop by stop. Built from the colleague's accounts (sample data).

import { esc, icon } from '../ui.js';
import { createRng } from '../rng.js';
import { scheduleVisits } from '../../data/generate.js';
import { contactWindow, deals, firstName, lowerFirst } from '../rep/insights.js';

export function render(ctx) {
  const { t, fmt, data, industry, country } = ctx;
  const mate = (data.reps || []).find((r) => !r.self) || { name: 'A colleague', first: 'A colleague', area: data.city.name };
  const rng = createRng(`cover|${data.seedKey}`);
  const pool = data.accounts.filter((a) => !data.planned.some((p) => p.accountId === a.id));
  const pick = rng.shuffle(pool).slice(0, 5).map((a) => a.id);
  const { stops } = scheduleVisits(pick, data.byId, data.city, country);
  const D = deals(ctx);
  const rows = stops.map((s) => {
    const a = data.byId[s.accountId];
    const w = contactWindow(ctx, a);
    const value = Math.round(a.orderHistory.reduce((x, o) => x + o.total, 0) / Math.max(1, a.orderHistory.length));
    return { s, a, w, value, note: a.history[0] ? t(a.history[0].note, a.history[0].vars) : '' };
  });
  const total = rows.reduce((x, r) => x + r.value, 0);
  const d1 = D.find((d) => pick.includes(d.accountId) && d.stage >= 1 && d.stage <= 3);
  const promises = [
    d1 ? t('{account}: an answer on {product}.', { account: d1.account.name, product: d1.offering.name }) : null,
    rows[1] ? t('{account}: drop off the material {name} promised last time.', { account: rows[1].a.name, name: mate.first }) : null,
  ].filter(Boolean);
  const tomorrow = new Date(fmt.today.getTime() + 864e5);

  return `
  <section class="page-head"><h1>${esc(t('Covering for {name}', { name: mate.first }))}</h1><p class="head-meta">${esc(fmt.weekday(tomorrow))} ${esc(fmt.dateShort(tomorrow))} · ${esc(t('their {area} route', { area: mate.area || data.city.name }))}</p></section>
  <section class="dark-card" id="cover-30s"><span class="eyebrow">${esc(t('What you need to know in 30 seconds'))}</span>
    <p>${esc(t('{n} stops, {v} on the table. {k} promises {name} made are due. Sales count to {name}\'s {territory}; the cover is logged under your name.', { n: rows.length, v: fmt.moneyShort(total), k: promises.length, name: mate.first }))}</p></section>
  ${promises.length ? `<section class="card bad-soft" id="promises"><h2>${esc(t('Promises due'))}</h2>${promises.map((p) => `<p class="small">${esc(p)}</p>`).join('')}</section>` : ''}
  <h2>${esc(t("{name}'s notes, stop by stop", { name: mate.first }))}</h2>
  ${rows.map((r) => `<section class="card cover-stop"><div class="section-head"><b><span class="tnum">${esc(fmt.time(r.s.start))}</span> · ${esc(r.a.name)}</b><b class="money tnum">${esc(fmt.moneyShort(r.value))}</b></div>
    <p class="small"><b>${esc(t('Ask for:'))}</b> ${esc(r.w.contact.name)}, ${esc(lowerFirst(t(r.w.contact.role)))}${r.w.contact.preference ? ` (${esc(lowerFirst(t(r.w.contact.preference)))})` : ''}</p>
    ${r.note ? `<p class="small muted">${esc(t('Last time: {note}', { note: r.note }))}</p>` : ''}</section>`).join('')}
  <a class="row dashed" href="#/accounts">${icon('team', 18)}<span class="row-main"><b>${esc(t('Taking over for good?'))}</b><small>${esc(t('Get the full handoff: {n} {accounts}, contacts, open deals, history.', { n: data.accounts.length }))}</small></span>${icon('chevron', 16)}</a>
  <p class="foot-note">${esc(t('Sample route and notes for this demo.'))}</p>`;
}
