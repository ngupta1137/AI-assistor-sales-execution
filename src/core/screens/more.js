// More: every tool that is not part of the day, grouped the way a rep thinks about it.
// Nothing was removed from the product; it lives here, one tap deeper. Lead and admin groups show by role.

import { esc, icon, initials } from '../ui.js';
import { personFor } from '../personas.js';
import { repOf } from '../rep/insights.js';
import { submittedOrders, ordersCsv } from '../rep/order-export.js';
import { readTeamFile } from '../data/team-file.js';
import { saveRecord } from '../data/import-cache.js';
import { saveSettings, loadSettings, downloadText } from '../data/pilot-settings.js';

/** On a customer's own data, More keeps only tools that work on that data. The rest run on the sample scenario. */
const PILOT_TILES = ['money', 'accounts', 'route', 'load', 'samples', 'pipeline', 'guide', 'feedback', 'team', 'reports', 'approvals', 'admin', 'audit', 'coaching'];

const LEADS = ['manager', 'admin', 'exec', 'kam'];
const ADMINS = ['manager', 'admin'];

export function groups(ctx) {
  const { data, persona, industry } = ctx;
  const id = data.planned[0]?.accountId || data.accounts[0].id;
  const R = repOf(industry);
  const g = [
    ['Sell', 'Win the {account}', [
      ['accounts', 'All my {accounts}', 'venue', '#/accounts'],
      ['pipeline', 'Pipeline', 'funnel', '#/pipeline'],
      ['samples', 'Sample drop log', 'box', '#/sample-log'],
      ['products', 'New {offerings}', 'box', '#/products'],
      ['competitors', R.space ? `Competitors and ${R.spaceWord} check` : 'Competitors', 'target', '#/competitors'],
      ['pitch', 'Pitch helper', 'bulb', `#/companion/pitch/${id}`],
      ['story', 'Value story', 'brief', `#/companion/story/${id}`],
      ['local', 'Nearby {accounts}', 'map', `#/companion/local/${id}`],
    ]],
    ['Plan', 'Your week', [
      ['route', 'My route', 'route', '#/route'],
      ['load', R.bring, 'brief', '#/load'],
      ['cover', 'Cover a {territory}', 'team', '#/cover'],
      ['callplan', 'Call plan', 'calendar', `#/companion/callplan/${id}`],
      ['journey', 'My journey', 'map', '#/companion/journey'],
    ]],
    ['Me', 'Admin stuff, out of the way', [
      ['expenses', 'Expenses and mileage', 'wallet', '#/companion/expenses'],
      ['leave', 'Time off', 'calendar', '#/companion/leave'],
      ['hr', 'Pay and HR', 'user', '#/companion/hr'],
      ['travel', 'Travel', 'route', '#/companion/travel'],
      ['wellbeing', 'Wellbeing', 'heart', '#/companion/wellbeing'],
      ['feedback', "Tell us what's broken", 'flag', '#/companion/feedback'],
    ]],
    ['Learn', 'Help and training', [
      ['guide', 'How it works', 'bulb', 'act:open-guide'],
      ['learning', 'Training', 'book', '#/companion/learning'],
      ['library', 'Library', 'book', '#/companion/library'],
      ['onboarding', 'First week', 'check', '#/companion/onboarding'],
      ['why', 'Why it changed', 'sync', '#/why'],
      ['helpers', 'What the AI helpers do', 'agent', '#/admin'],
      ['domains', 'Industry deep dive', 'screen', '#/domains'],
      ['companion', 'All Companion tools', 'companion', '#/companion'],
    ]],
  ];
  if (LEADS.includes(persona)) g.push(['Leads', 'Shows for leads', [
    ['money', 'Money map', 'chart', '#/money'],
    ['team', 'My team', 'team', '#/team'],
    ['coaching', 'Coaching scorecard', 'note', '#/coaching-scorecard'],
    ['reports', 'Reports', 'report', '#/reports'],
    ['approvals', 'Approvals', 'check', '#/manager'],
    ['health', '{Account} health', 'heart', '#/health'],
    ['kam', 'Key {accounts}', 'venue', '#/kam'],
  ]]);
  if (ADMINS.includes(persona) || persona === 'exec') g.push(['Admin', 'Shows for admins', [
    ['admin', 'Admin', 'shield', '#/admin'],
    ['agents', 'AI helpers', 'agent', '#/agents'],
    ['config', 'Rules and privacy', 'config', '#/config'],
    ['system', 'How the system runs', 'pulse', '#/system'],
    ['quality', 'Quality checks', 'check', '#/quality'],
    ['audit', 'Activity log', 'note', '#/audit-trail'],
    ['rulehealth', 'Rule health', 'shield', '#/rule-health'],
    ['pm', 'Decision ledger', 'note', '#/pm'],
    ['exec', 'Value case', 'chart', '#/exec'],
  ]]);
  if (industry.execution?.partner) g.at(-1)[2].push(['partner', 'Partner view', 'sync', '#/partner']);
  g.at(-1)[2].push(['sales', 'Order-led {visits}', 'cart', '#/sales']);
  return g;
}

export function render(ctx) {
  const { t, data } = ctx;
  const user = personFor(ctx, ctx.persona);
  const tile = ([key, label, ic, href]) => {
    const inner = `<span class="tile-ic">${icon(ic, 18)}</span><span>${esc(t(label))}</span>`;
    return href.startsWith('act:') ? `<button class="tile" data-act="${href.slice(4)}" data-tile="${key}">${inner}</button>` : `<a class="tile" href="${href}" data-tile="${key}">${inner}</a>`;
  };
  const sent = submittedOrders(ctx);
  const S = loadSettings();
  const reps = data.imported?.reps || [];
  const repSelect = data.imported && reps.length > 1 ? `<label class="field" style="margin-top:8px"><span>${esc(t('Your {territory} on this phone'))}</span>
    <select id="phone-rep-filter" data-change="phone-rep-filter" style="min-height:var(--tap)">
      <option value=""${!S.repFilter ? ' selected' : ''}>${esc(t('All {reps} ({n} {accounts})', { n: data.imported.totalCustomers || data.imported.customers }))}</option>
      ${reps.map((r) => `<option value="${esc(r)}"${S.repFilter === r ? ' selected' : ''}>${esc(r)}</option>`).join('')}
    </select></label>` : '';
  const pilot = `<section class="card" id="pilot-phone"><h2>${esc(t('This phone'))}</h2>
    ${data.imported ? `<p class="small">${esc(t('Using your team\'s data: {n} {accounts}, file as of {date}.', { n: data.imported.customers, date: ctx.fmt.dateShort(data.imported.asOf) }))}</p>` : `<p class="small">${esc(t('Using sample data. To use your team\'s data, pick the team file your admin sent.'))}</p>`}
    ${repSelect}
    <label class="file-pick"><span>${esc(t('Set up this phone: pick the team file'))}</span><input type="file" accept=".json,application/json" data-change="team-file" id="team-file"></label>
    ${ctx.ui?.teamNote ? `<p class="small ${ctx.ui.teamOk ? 'good-text' : 'warn-text'}">${esc(ctx.ui.teamNote)}</p>` : ''}
    ${sent.length ? `<p class="small">${esc(t('Submitted on this phone today: {n}.', { n: sent.length }))}</p><button class="btn secondary sm" data-act="orders-day-csv" id="orders-day-csv">${icon('note', 16)} ${esc(t('Download today\'s {orders}'))}</button>` : ''}
  </section>`;
  const list = groups(ctx).map(([title, sub, items]) => [title, sub, data.imported ? items.filter(([key]) => PILOT_TILES.includes(key)) : items]).filter(([, , items]) => items.length);
  return `
  <section class="card me-card"><span class="avatar lg">${esc(initials(user.name))}</span>
    <div><b>${esc(user.name)}</b><small class="muted">${esc(t(user.title))} · ${esc(data.city.name)} · ${esc(t('{n} {accounts}', { n: data.accounts.length }))}</small></div>
    <button class="link-btn" data-act="open-sync-modal">${esc(t('Profile'))}</button></section>
  ${pilot}
  ${list.map(([title, sub, items]) => `<section class="tile-group" data-group="${title.toLowerCase()}">
    <div class="section-head"><h2 class="eyebrow">${esc(t(title))}</h2><small class="muted">${esc(t(sub))}</small></div>
    <div class="tiles">${items.map(tile).join('')}</div>
  </section>`).join('')}`;
}

export const actions = {
  'team-file': ({ ctx, el, app, api }) => {
    const f = el.files && el.files[0];
    if (!f) return false;
    f.text().then((text) => {
      const r = readTeamFile(text);
      const ui = (ctx.ui ||= {});
      if (!r.ok) { ui.teamNote = r.reason; ui.teamOk = false; api.render(); return; }
      if (r.record.industryId !== app.config.industryId || r.record.countryId !== app.config.countryId) {
        ui.teamNote = ctx.t('This team file is for another industry or country. Switch in Setup, then pick it again.'); ui.teamOk = false; api.render(); return;
      }
      const saved = saveRecord(r.record);
      saveSettings(r.settings);
      app.cache?.clear();
      ctx.m.logAudit(ctx.data.rep?.name || 'Rep', ctx.t('Set up this phone from the team file'));
      api.navigate('#/today');
      if (!saved.ok) ctx.m.logAudit(ctx.data.rep?.name || 'Rep', saved.reason);
    });
    return false;
  },
  'orders-day-csv': ({ ctx }) => {
    downloadText(`orders-${ctx.data.rep.name.replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}.csv`, ordersCsv(ctx));
    return false;
  },
  'phone-rep-filter': ({ el, app, api }) => {
    saveSettings({ repFilter: el.value || '' });
    app.cache?.clear();
    api.render();
    return false;
  },
};
