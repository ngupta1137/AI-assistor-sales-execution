// Priority notifications center: live alerts scoped to persona (7), country (11), and industry (21).
// All items come from live session state, packs, forecasts, imported file freshness, and country rules.
// Unread and resolved states persist per session in ctx.m.session.

import { esc, icon, pill } from './ui.js';
import { titleFor, validPersona } from './personas.js';
import { deals, goal, fileTrend } from './rep/insights.js';
import { forecastAccount } from './rep/forecast.js';
import { signals } from './execution/model.js';
import { wording } from './wording.js';
import { upcomingEvents } from '../data/generate.js';
import { loadSettings } from './data/pilot-settings.js';
import { isWorksCouncilActive } from './works-council.js';
import { tr } from './i18n.js';

const RANK = { critical: 0, high: 1, medium: 2, info: 3 };
const TONE = { critical: 'bad', high: 'warn', medium: 'info', info: 'muted' };
const DAY_MS = 864e5;

function notifStore(ctx) {
  const s = ctx?.m?.session;
  if (!s) return { read: {}, done: {} };
  s.notifRead ||= {};
  s.notifDone ||= {};
  return { read: s.notifRead, done: s.notifDone };
}

/** Builds prioritized, deduplicated live notifications for the active persona, country, and industry. */
export function notificationsFor(ctx) {
  if (!ctx?.data || !ctx?.industry || !ctx?.country) return [];
  const { data, industry, country, m, fmt, t } = ctx;
  const persona = validPersona(industry, ctx.persona) ? ctx.persona : 'rep';
  const W = wording(industry);
  const store = notifStore(ctx);
  const items = [];
  const push = (it) => {
    if (!it || items.some((x) => x.id === it.id)) return;
    const read = !!store.read[it.id] || !!store.done[it.id];
    const resolved = !!store.done[it.id];
    items.push({ ...it, tone: it.tone || TONE[it.priority] || 'info', read, resolved });
  };

  // 1. Live persona-driven priority items
  if (persona === 'rep' || persona === 'salesman') {
    const pendingStop = (data.planned || []).find((p) => (m.counts?.(p.accountId)?.pending || 0) > 0);
    if (pendingStop) {
      const a = pendingStop.account || data.byId[pendingStop.accountId];
      const c = m.counts(pendingStop.accountId).pending;
      const fc = forecastAccount(ctx, a);
      push({
        id: `rep-brief-${a.id}`,
        priority: 'high',
        category: 'Route priority',
        title: t('{c} suggestions waiting for {name}', { c, name: a.name }),
        body: t('Next predicted {order}: {val}. Review, approve or override before your {visit}.', { val: fmt.moneyShort(fc.nextValue) }),
        route: persona === 'salesman' ? `#/order/${a.id}` : `#/brief/${a.id}`,
        actionLabel: persona === 'salesman' ? t('Open {order}') : t('Open brief'),
      });
    }

    const ruleStop = (data.planned || []).find((p) => {
      const st = m.orderState?.(p.accountId);
      if (st?.submitted) return false;
      return (m.orderRules?.(p.accountId) || []).some((r) => r.triggered && (r.blocks || r.kind !== 'info'));
    });
    if (ruleStop) {
      const a = ruleStop.account || data.byId[ruleStop.accountId];
      const rules = (m.orderRules(a.id) || []).filter((r) => r.triggered && (r.blocks || r.kind !== 'info'));
      const blocked = rules.some((r) => r.blocks);
      push({
        id: `rep-order-rule-${a.id}`,
        priority: blocked ? 'critical' : 'high',
        category: blocked ? 'Blocked {order}' : 'Approval rule',
        title: t(blocked ? 'Action needed before {order} at {name}' : '{Order} approval check at {name}', { name: a.name }),
        body: t(rules[0].text || 'Check active rules on this draft.'),
        route: `#/order/${a.id}`,
        actionLabel: t('Open {order}'),
      });
    }

    const sg = signals(ctx);
    const riskAcc = (data.accounts || []).find((a) => {
      if (m.visitDone?.(a.id) || m.closedToday?.(a.id)) return false;
      const trVal = a.fromImport ? (fileTrend(a) ?? 0) : (sg[a.id]?.trend ?? 0);
      return trVal <= -15;
    });
    if (riskAcc) {
      const fc = forecastAccount(ctx, riskAcc);
      push({
        id: `rep-risk-${riskAcc.id}`,
        priority: 'high',
        category: 'Retention alert',
        title: t('{name} trend dropped ({pct}%)', { name: riskAcc.name, pct: Math.abs(riskAcc.fromImport ? (fileTrend(riskAcc) ?? 0) : (sg[riskAcc.id]?.trend ?? 0)) }),
        body: t('Predicted next {order} {val} ({c} basis). Check open gaps early.', { val: fmt.moneyShort(fc.nextValue), c: fc.confidence }),
        route: `#/stop/${riskAcc.id}`,
        actionLabel: t('Open {visit}'),
      });
    }

    const stuckDeal = deals(ctx).find((d) => d.stuck);
    if (stuckDeal) {
      push({
        id: `rep-stuck-${stuckDeal.id}`,
        priority: 'medium',
        category: 'Pipeline',
        title: t('{name} stuck {d} days on {off}', { name: stuckDeal.account.name, d: stuckDeal.days, off: t(stuckDeal.offering.name) }),
        body: t('Estimated value {val}. Add to your route or log next step.', { val: fmt.moneyShort(stuckDeal.value) }),
        route: '#/pipeline',
        actionLabel: t('Open pipeline'),
      });
    }

    const hasSampleCatalog = (data.catalogOfferings || industry.offerings || []).some((o) => ['sample', 'demo', 'material'].includes(o.kind));
    if (hasSampleCatalog) {
      const a0 = data.planned?.[0]?.accountId || data.accounts?.[0]?.id || '';
      push({
        id: `rep-sample-log-${industry.id}`,
        priority: 'info',
        category: 'Material & lot tracking',
        title: t('Record lot and receipt for any drops today'),
        body: t('Log batch number, expiry and {contact} confirmation in the sample log.'),
        route: a0 ? `#/sample-log/${a0}` : '#/sample-log',
        actionLabel: t('Sample log'),
      });
    }

    if (persona === 'salesman') {
      push({
        id: `sales-shift-${industry.id}`,
        priority: 'medium',
        category: 'Route reconciliation',
        title: t('Reconcile collections at end of shift'),
        body: t('Balance cash, digital payments and returns against submitted {orders}.'),
        route: '#/sales/shift',
        actionLabel: t('Shift tally'),
      });
    }
  }

  if (persona === 'manager' || persona === 'kam') {
    const openEx = (m.exceptions?.() || []).filter((e) => !e.acknowledged && (persona === 'manager' || e.route === 'kam'));
    if (openEx.length) {
      push({
        id: `lead-ex-${persona}`,
        priority: 'critical',
        category: 'Approval queue',
        title: t('{n} items waiting for your sign-off', { n: openEx.length }),
        body: openEx[0].reason || openEx[0].title || t('Field exceptions need review.'),
        route: '#/manager',
        actionLabel: t('Review queue'),
      });
    }
    const stopped = (data.agents || []).filter((a) => m.agentStopped?.(a.id));
    if (stopped.length) {
      push({
        id: 'mgr-agent-stopped',
        priority: 'critical',
        category: 'Agent status',
        title: t('{name} is currently paused', { name: stopped[0].name }),
        body: t('Automated suggestions from this helper are on hold until restarted.'),
        route: '#/agents',
        actionLabel: t('Agent controls'),
      });
    }
  }

  if (persona === 'manager') {
    const G = goal(ctx);
    if (G.pace === 'Behind pace') {
      push({
        id: `mgr-pace-${data.territory.achieved}`,
        priority: 'high',
        category: 'Territory pace',
        title: t('{industry} team is behind monthly pace ({pct}% of goal)', { industry: industry.name, pct: G.pct }),
        body: t('{n} {accounts} planned today with {val} open upside.', { n: G.stops, val: fmt.moneyShort(G.todayAdds) }),
        route: '#/team',
        actionLabel: t('My team'),
      });
    }
    push({
      id: `mgr-coaching-${industry.id}`,
      priority: 'medium',
      category: 'Coaching & field review',
      title: t('Log joint-{visit} coaching scorecard'),
      body: t('Rate five core execution skills on your next ride-along.'),
      route: '#/coaching-scorecard',
      actionLabel: t('Coaching scorecard'),
    });
  }

  if (persona === 'kam') {
    const stuckKey = deals(ctx).find((d) => d.account?.isKey && d.stuck);
    push({
      id: `kam-review-${industry.id}`,
      priority: stuckKey ? 'high' : 'medium',
      category: titleFor(industry, 'kam'),
      title: stuckKey
        ? t('Key {account} {name} stuck {d}d on {off}', { name: stuckKey.account.name, d: stuckKey.days, off: t(stuckKey.offering.name) })
        : t('Review key {account} commitments and terms', {}),
      body: stuckKey ? t('Value {val}. Unblock commercial prerequisites.', { val: fmt.moneyShort(stuckKey.value) }) : t('Track key {account} performance and joint agreements.'),
      route: '#/kam',
      actionLabel: t('Key {accounts}'),
    });
  }

  if (persona === 'partner') {
    const openStops = (data.planned || []).length;
    push({
      id: `partner-dispatch-${industry.id}`,
      priority: 'high',
      category: W.partnerOrg || 'Fulfillment',
      title: t('{n} scheduled {accounts} ahead of {cutoff}', { n: openStops, cutoff: W.cutoff?.toLowerCase() || 'cutoff' }),
      body: t('Confirm {runner} capacity and pending {order} releases.', { runner: W.runner?.toLowerCase() || 'delivery run' }),
      route: '#/partner',
      actionLabel: t('Partner desk'),
    });
  }

  if (persona === 'admin') {
    const S = loadSettings();
    if (data.imported && !S.holdoutPct) {
      push({
        id: 'admin-holdout-zero',
        priority: 'high',
        category: 'Pilot measurement',
        title: t('Comparison holdout is set to 0%'),
        body: t('Set a comparison share (10 to 20%) in Money map before freezing flags.'),
        route: '#/money',
        actionLabel: t('Money map'),
      });
    }
    push({
      id: `admin-rules-${industry.id}`,
      priority: 'medium',
      category: 'Rule governance',
      title: t('Inspect active rule health & audit trail'),
      body: t('Review rule triggers, overrides, or load real customer CSV exports.'),
      route: '#/rule-health',
      actionLabel: t('Rule health'),
    });
  }

  if (persona === 'exec') {
    const G = goal(ctx);
    push({
      id: `exec-pace-${G.pct}`,
      priority: G.pace === 'Behind pace' ? 'high' : 'info',
      category: titleFor(industry, 'exec'),
      title: t('Territory pace: {pct}% achieved ({pace})', { pct: G.pct, pace: G.pace }),
      body: t('Inspect revenue exposure across {n} {accounts} and open audit trail.', { n: data.accounts.length }),
      route: '#/exec',
      actionLabel: t('Executive view'),
    });
  }

  // 2. Country-specific live alerts across all 11 countries
  const events = upcomingEvents(country, fmt.today);
  const soon = events.find((e) => {
    const diff = Math.round((+e.date - +fmt.today) / DAY_MS);
    return diff >= 0 && diff <= 14;
  });
  if (soon) {
    const diff = Math.max(0, Math.round((+soon.date - +fmt.today) / DAY_MS));
    push({
      id: `ctry-event-${country.id}-${soon.name}`,
      priority: diff <= 3 ? 'high' : 'medium',
      category: `${country.name} calendar`,
      title: t('Upcoming: {name} ({date})', { name: soon.name, date: fmt.dateShort(soon.date) }),
      body: t('{note}. Check affected {visits} and {cutoff} timing.', { note: soon.note, cutoff: (W.cutoff || 'dispatch').toLowerCase() }),
      route: '#/route',
      actionLabel: t('Check route'),
    });
  }

  if (['DE', 'FR'].includes(country.id) || isWorksCouncilActive(ctx.app)) {
    push({
      id: `ctry-wc-${country.id}`,
      priority: 'info',
      category: `${country.name} compliance`,
      title: t('Works Council telemetry safe mode active ({c})', { c: country.id }),
      body: t('Individual scoring metrics are decoupled by local labor regulation.'),
      route: persona === 'manager' || persona === 'admin' ? '#/team' : '#/config',
      actionLabel: t('View policy'),
    });
  }

  // 3. Import freshness & offline session alerts
  if (data.imported?.daysOld > 14) {
    push({
      id: `imp-stale-${data.imported.daysOld}`,
      priority: 'high',
      category: 'Data freshness',
      title: t('Imported {orders} file is {d} days old', { d: data.imported.daysOld }),
      body: t('Load a newer export in Admin to refresh {account} gaps and forecasts.'),
      route: '#/admin',
      actionLabel: t('Admin data'),
    });
  }

  if (ctx.app?.offline) {
    push({
      id: 'session-offline',
      priority: 'high',
      category: 'Connectivity',
      title: t('Working offline in this browser'),
      body: t('Saved decisions and drafts wait locally. Reconnect before pushing to a sync server.'),
      route: '#/more',
      actionLabel: t('Status'),
    });
  }

  // 4. Domain compliance / guardrail reminder tailored to active industry
  const g0 = industry.guardrails?.[0];
  if (g0) {
    push({
      id: `ind-guardrail-${industry.id}`,
      priority: 'info',
      category: `${industry.name} guardrail`,
      title: t(g0.text),
      body: t('Applies across {accounts} and automated suggestions in {country}.', { country: country.name }),
      route: '#/config',
      actionLabel: t('Rules & pack'),
    });
  }

  return items.sort((a, b) => (a.resolved - b.resolved) || (RANK[a.priority] - RANK[b.priority]));
}

export function unreadCount(ctx) {
  return notificationsFor(ctx).filter((n) => !n.read && !n.resolved).length;
}

export function renderNotificationsModal(app, ctx) {
  if (!app?.ui?.notifOpen || !ctx) return '';
  const lang = ctx.lang || 'en';
  const list = notificationsFor(ctx);
  const filter = app.ui.notifFilter || 'active';
  const active = list.filter((n) => !n.resolved);
  const resolved = list.filter((n) => n.resolved);
  const shown = filter === 'resolved' ? resolved : filter === 'all' ? list : active;
  const unread = list.filter((n) => !n.read && !n.resolved).length;

  return `
  <div class="presenter-backdrop" data-act="close-notifs" aria-hidden="true"></div>
  <section class="as-sheet enterprise-modal notif-sheet" role="dialog" aria-modal="true" aria-labelledby="notif-modal-title" data-region="notifications" style="height:auto;max-height:85%;overflow-y:auto;z-index:95">
    <header class="as-head">
      <div>
        <h2 id="notif-modal-title" style="display:flex;align-items:center;gap:6px">
          ${icon('bell', 20)} ${esc(tr('Notifications', lang))}
          ${unread ? `<span class="badge tnum" id="notif-modal-unread">${unread}</span>` : ''}
        </h2>
        <small>${esc(titleFor(ctx.industry, ctx.persona))} · ${esc(ctx.industry.name)} · ${esc(ctx.country.name)}</small>
      </div>
      <button class="icon-btn" id="notif-close" data-act="close-notifs" aria-label="${esc(tr('Close', lang))}">${icon('x', 20)}</button>
    </header>
    <div class="notif-body">
      <div class="notif-toolbar">
        <div class="seg-ctl" role="tablist" aria-label="Notification filter">
          <button class="seg ${filter === 'active' ? 'on' : ''}" data-act="notif-filter" data-f="active" aria-pressed="${filter === 'active'}">${esc(tr('Priority alerts', lang))} (${active.length})</button>
          <button class="seg ${filter === 'all' ? 'on' : ''}" data-act="notif-filter" data-f="all" aria-pressed="${filter === 'all'}">${esc(ctx.t('All'))} (${list.length})</button>
          <button class="seg ${filter === 'resolved' ? 'on' : ''}" data-act="notif-filter" data-f="resolved" aria-pressed="${filter === 'resolved'}">${esc(tr('Resolved', lang))} (${resolved.length})</button>
        </div>
        ${unread ? `<button class="btn secondary sm" data-act="notif-read-all" id="notif-read-all">${icon('check', 14)} ${esc(tr('Mark all read', lang))}</button>` : ''}
      </div>
      ${shown.length ? `<ul class="notif-list" id="notif-list">${shown.map((n) => `
        <li class="notif-item${n.read ? ' read' : ' unread'}${n.resolved ? ' is-resolved' : ''}" data-notif-id="${esc(n.id)}">
          <div class="notif-item-head">
            <span class="notif-meta">${pill(n.category, n.tone)}${!n.read && !n.resolved ? '<span class="notif-unread-dot" aria-label="Unread"></span>' : ''}</span>
            <small class="muted notif-pri">${esc(n.priority.toUpperCase())}</small>
          </div>
          <b class="notif-title">${esc(n.title)}</b>
          <p class="small muted notif-desc">${esc(n.body)}</p>
          <div class="btn-row notif-actions">
            ${n.route ? `<button class="btn primary sm" data-act="notif-go" data-id="${esc(n.id)}" data-route="${esc(n.route)}">${esc(n.actionLabel || tr('Open & work', lang))}</button>` : ''}
            <button class="btn secondary sm" data-act="notif-resolve" data-id="${esc(n.id)}">${icon('check', 14)} ${esc(n.resolved ? ctx.t('Reopen') : tr('Resolve', lang))}</button>
          </div>
        </li>`).join('')}</ul>`
        : `<div class="card tight" style="text-align:center;padding:24px 12px"><p class="small muted">${esc(filter === 'resolved' ? 'No resolved notifications in this session yet.' : 'All caught up. No unresolved priority notifications right now.')}</p></div>`}
    </div>
  </section>`;
}

export const notificationActions = {
  'toggle-notifs': ({ app }) => { (app.ui ||= {}).notifOpen = !app.ui.notifOpen; },
  'close-notifs': ({ app }) => { if (app.ui) app.ui.notifOpen = false; },
  'notif-filter': ({ app, data }) => { (app.ui ||= {}).notifFilter = data.f || 'active'; },
  'notif-read-all': ({ ctx }) => {
    const store = notifStore(ctx);
    for (const n of notificationsFor(ctx)) store.read[n.id] = true;
    ctx.m?.logAudit?.(titleFor(ctx.industry, ctx.persona), 'Marked all priority notifications as read');
  },
  'notif-resolve': ({ ctx, data }) => {
    const store = notifStore(ctx);
    const id = data.id;
    if (!id) return;
    if (store.done[id]) {
      delete store.done[id];
    } else {
      store.done[id] = true;
      store.read[id] = true;
      ctx.m?.logAudit?.(titleFor(ctx.industry, ctx.persona), `Resolved notification: ${id}`);
    }
  },
  'notif-go': ({ ctx, app, data, api }) => {
    const store = notifStore(ctx);
    if (data.id) store.read[data.id] = true;
    if (app.ui) app.ui.notifOpen = false;
    if (data.route) api.navigate(data.route);
    return 'nav';
  },
};
