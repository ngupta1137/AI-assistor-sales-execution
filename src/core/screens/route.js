// Route: where do I go, and why in that order. A reason for every stop, built from contact windows,
// opening hours, value and distance. Skipping a stop re-plans the rest with the same Visit Planner rules.

import { esc, icon, pill } from '../ui.js';
import { scheduleVisits, haversineKm } from '../../data/generate.js';
import { todayStops, routeReason, whyOrder, contactWindow, loadList, repOf } from '../rep/insights.js';

export function render(ctx) {
  const { t, fmt, data, m } = ctx;
  const stops = todayStops(ctx);
  const closed = data.planned.filter((p) => m.closedToday(p.accountId));
  const open = data.planned.filter((p) => !m.closedToday(p.accountId)).map((p) => p.accountId);
  const { dropped } = scheduleVisits(open, data.byId, data.city, ctx.country);
  const km = stops.reduce((s, x) => s + x.km, 0);
  const onTable = stops.filter((s) => !m.visitDone(s.accountId)).reduce((s, x) => s + x.value, 0);
  const end = stops.length ? stops.at(-1).end : 0;
  const L = loadList(ctx, stops);
  const alt = ctx.ui?.routeAlt ? distanceOnly(ctx, stops) : null;

  const list = stops.map((s, i) => {
    const done = m.visitDone(s.accountId);
    return `<li class="route-stop${done ? ' done' : ''}" data-stop="${s.accountId}">
      <span class="seq">${s.seq}</span>
      <div class="route-main">
        <div class="route-top"><b><span class="tnum">${esc(fmt.time(s.start))}</span> · ${esc(s.account.name)}</b><b class="money tnum">${esc(fmt.moneyShort(s.value))}</b></div>
        <p>${esc(routeReason(ctx, s, i, stops))}</p>
        <div class="route-actions">${done ? pill(t('Done'), 'good') : `<a class="tool-chip" href="#/stop/${s.accountId}">${icon('brief', 14)} ${esc(t('Brief'))}</a><button class="tool-chip" data-act="close-account" data-id="${s.accountId}">${icon('x', 14)} ${esc(t('Skip today'))}</button>`}</div>
      </div>
    </li>`;
  }).join('');

  return `
  <section class="page-head"><h1>${esc(t('Your route today'))}</h1></section>
  ${mapSvg(ctx, stops)}
  <div class="stat-tiles">
    <div><b class="tnum">${esc(fmt.distance(km))}</b><small>${esc(t('driving'))}</small></div>
    <div><b class="tnum">${stops.length ? esc(fmt.time(end)) : '-'}</b><small>${esc(t('last stop ends'))}</small></div>
    <div><b class="tnum money good-text">${esc(fmt.moneyShort(onTable))}</b><small>${esc(t('on the table'))}</small></div>
    <div class="visually-hidden"><b data-route="stops">${stops.length}</b></div>
  </div>
  ${stops.length ? `<div class="why-box"><b>${esc(t('Why this order:'))}</b> ${esc(whyOrder(ctx, stops))}</div>` : ''}
  ${closed.length ? `<div class="notice warn" id="replanned">${icon('route', 18)}<span>${esc(t('Route updated without {names}.', { names: closed.map((p) => data.byId[p.accountId].name).join(', ') }))}</span></div>` : ''}
  ${dropped.length ? `<div class="notice warn">${icon('clock', 18)}<span>${esc(t('{n} {accounts} no longer fit before closing and move to tomorrow.', { n: dropped.length }))}</span></div>` : ''}
  ${alt ? `<div class="notice" id="route-alt">${icon('route', 18)}<span>${esc(alt)}</span></div>` : ''}
  <ol class="route-list">${list}</ol>
  ${closed.length ? `<section><h2>${esc(t('Skipped today'))}</h2><ul class="group">${closed.map((p) => `<li class="row"><span class="row-main"><b>${esc(data.byId[p.accountId].name)}</b></span><button class="btn secondary sm" data-act="close-account" data-id="${p.accountId}">${esc(t('Put back'))}</button></li>`).join('')}</ul></section>` : ''}
  <a class="row load-link" href="#/load">${icon('brief', 18)}<span class="row-main"><b>${esc(t(repOf(ctx.industry).bring))}</b><small>${esc(t('{p} of {n} ready', { p: L.packed, n: L.total }))}</small></span>${icon('chevron', 16)}</a>
  <div class="sticky-actions">
    <button class="btn secondary" data-act="route-alt">${esc(t('Less driving'))}</button>
    <a class="btn primary" href="${mapsHref(stops)}" target="_blank" rel="noopener">${esc(t('Open in maps'))}</a>
  </div>
  <p class="foot-note">${esc(ctx.data.imported ? t('Travel times use a straight-line estimate at an average city speed. Where your file has no map position or opening hours, the route uses an estimate.') : t('Travel times use a straight-line estimate at an average city speed. Contact hours are sample data.'))}</p>`;
}

/** A schematic map from the real stop coordinates. Projection fits whatever city the pack and country use. */
function mapSvg(ctx, stops) {
  if (!stops.length) return '';
  const { data } = ctx;
  const pts = [{ lat: data.city.lat, lng: data.city.lng }, ...stops.map((s) => s.account.geo)];
  const lats = pts.map((p) => p.lat), lngs = pts.map((p) => p.lng);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats), minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  const W = 360, H = 220, pad = 26;
  const kx = Math.cos(((minLat + maxLat) / 2) * Math.PI / 180);
  const spanX = Math.max(1e-4, (maxLng - minLng) * kx), spanY = Math.max(1e-4, maxLat - minLat);
  const sc = Math.min((W - 2 * pad) / spanX, (H - 2 * pad) / spanY);
  const offX = (W - spanX * sc) / 2, offY = (H - spanY * sc) / 2;
  const xy = (p) => [offX + (p.lng - minLng) * kx * sc, H - (offY + (p.lat - minLat) * sc)];
  const path = pts.map((p) => xy(p).map((v) => v.toFixed(1)).join(',')).join(' ');
  const [hx, hy] = xy(pts[0]);
  const marks = stops.map((s, i) => { const [x, y] = xy(s.account.geo); const done = ctx.m.visitDone(s.accountId); return `<g class="pin${done ? ' done' : ''}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="12"/><text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle">${i + 1}</text></g>`; }).join('');
  return `<figure class="route-map" aria-label="${esc(ctx.t('Map of today\'s stops'))}">
    <svg viewBox="0 0 ${W} ${H}" role="img">
      <rect x="0" y="0" width="${W}" height="${H}" class="map-bg"/>
      <polyline points="${path}" class="map-path"/>
      <rect x="${(hx - 6).toFixed(1)}" y="${(hy - 6).toFixed(1)}" width="12" height="12" rx="3" class="map-home"/>
      ${marks}
    </svg>
    <figcaption class="small muted">${esc(ctx.t('Square: where you start. Numbers: stops in order.'))}</figcaption>
  </figure>`;
}

/** Compare against a pure nearest-neighbour order. States the trade-off instead of claiming a saving. */
function distanceOnly(ctx, stops) {
  const { t, fmt, data } = ctx;
  if (stops.length < 3) return t('With this few stops the order is already the shortest.');
  let pos = { lat: data.city.lat, lng: data.city.lng };
  const left = stops.slice();
  let km = 0;
  const order = [];
  while (left.length) {
    left.sort((a, b) => haversineKm(pos, a.account.geo) - haversineKm(pos, b.account.geo));
    const n = left.shift();
    km += haversineKm(pos, n.account.geo) * 1.3;
    pos = n.account.geo;
    order.push(n);
  }
  const now = stops.reduce((s, x) => s + x.km, 0);
  const saved = now - km;
  if (saved < 0.5) return t('This is already about the shortest drive. The order also keeps every contact window.');
  const speed = ctx.country.speedKmh || 25;
  let clock = stops[0].start;
  let missed = null;
  let prev = { lat: data.city.lat, lng: data.city.lng };
  for (const s of order) {
    clock += (haversineKm(prev, s.account.geo) * 1.3 / speed) * 60;
    const w = contactWindow(ctx, s.account);
    if (!missed && w.early && clock > w.end) missed = { name: w.first, account: s.account.name };
    clock += s.account.visitMinutes;
    prev = s.account.geo;
  }
  return missed
    ? t('A distance-only order saves {d}, but you would reach {account} after {name} leaves. Keeping this order.', { d: fmt.distance(saved), account: missed.account, name: missed.name })
    : t('A distance-only order saves {d} and still meets every contact window. Ask your lead before changing the plan.', { d: fmt.distance(saved) });
}

function mapsHref(stops) {
  const last = stops.at(-1);
  return last ? `geo:${last.account.geo.lat.toFixed(5)},${last.account.geo.lng.toFixed(5)}` : '#/route';
}

export const actions = {
  'close-account': ({ ctx, data }) => { ctx.m.toggleClosed(data.id); },
  'route-alt': ({ ctx }) => { (ctx.ui ||= {}).routeAlt = !ctx.ui.routeAlt; },
};
