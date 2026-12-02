// Admin: the machinery, kept out of the rep's way. What each AI helper does and how far it can act alone,
// the rules it never breaks, how this market sells and delivers, and the activity log. Detailed screens are linked.

import { esc, icon, pill } from '../ui.js';
import { AGENTS } from '../../data/generate.js';
import { CHANNELS, RTM_ARCHETYPES } from '../channels.js';
import { supplyTag } from '../rep/insights.js';
import { loadSettings, saveSettings, validEmail, downloadText } from '../data/pilot-settings.js';
import { teamFileText } from '../data/team-file.js';
import { normaliseImport, TEMPLATES } from '../data/import.js';
import { saveImport, clearImport, activeImport, loadImport } from '../data/import-cache.js';

const csvHref = (text) => `data:text/csv;charset=utf-8,${encodeURIComponent(text)}`;

/** The "Your data" tab: load a customer's own customers and orders. Files are read in the browser only. */
/** Goal, growth and where {orders} are emailed. Stored in this browser; the team file carries them to every phone. */
function pilotSettingsCard(ctx) {
  const { t, data, fmt } = ctx;
  const S = loadSettings();
  const tr = data.territory;
  const src = { admin: t('set here'), lastYear: t('same month last year in the file'), average: t('average month in the file') }[tr.goalSource] || '';
  return `<section class="card" id="pilot-settings"><h2>${esc(t('Pilot settings'))}</h2>
    <div class="form-grid">
      <label>${esc(t('Month goal (leave empty to use the file)'))}<input class="input" type="number" min="0" step="100" id="set-goal" value="${S.goal ? Number(S.goal) : ''}" data-change="set-goal" placeholder="${esc(fmt.money(tr.target))}"></label>
      <label>${esc(t('Growth on the file goal (%)'))}<input class="input" type="number" min="-50" max="100" id="set-growth" value="${Number(S.growthPct) || 0}" data-change="set-growth"></label>
      <label>${esc(t('Branch email for {orders}'))}<input class="input" type="email" id="set-email" value="${esc(S.orderEmail || '')}" data-change="set-email" placeholder="orders@your-branch.example"></label>
    </div>
    <p class="small muted">${esc(t('This month\'s goal: {goal}, from the {src}. {Orders} a {rep} submits are emailed to the branch address, or downloaded as a file. Nothing goes into your ERP automatically.', { goal: fmt.money(tr.target), src }))}</p>
    ${ctx.ui?.settingsNote ? `<p class="small warn-text">${esc(ctx.ui.settingsNote)}</p>` : ''}
  </section>`;
}

function dataTab(ctx, app) {
  const { t, fmt, data } = ctx;
  const draft = ctx.ui?.importDraft || {};
  const current = app?.config ? activeImport(app.config.industryId, app.config.countryId) : null;
  const other = !current && loadImport();
  const r = draft.result?.report;
  const s = r?.stats || {};
  const status = current
    ? `<section class="card import-status ok" id="import-status"><h2>${esc(t('Using your data'))}</h2>
        <p>${esc(t('{n} {accounts} and {lines} {order} lines, loaded {when}. Latest {order}: {asof}.', { n: current.stats.customers, lines: current.stats.orderLines, when: fmt.dateShort(new Date(current.savedAt)), asof: current.stats.asOf ? fmt.dateShort(new Date(current.stats.asOf)) : '-' }))}</p>
        <p class="small muted">${esc(t('Sales, potential, tiers, the day plan, the money map and {order} drafts come from this file. Where the file is silent (contact names, opening hours, map positions) the app says so instead of guessing.'))}</p>
        <div class="btn-row"><a class="btn secondary sm" href="#/money">${esc(t('See the money map'))}</a><a class="btn secondary sm" href="#/today">${esc(t('See Today'))}</a><button class="btn secondary sm" data-act="import-clear" id="import-clear">${esc(t('Back to sample data'))}</button></div></section>
      ${pilotSettingsCard(ctx)}
      <section class="card" id="team-share"><h2>${esc(t('Put the same data on every phone'))}</h2>
        <p class="small">${esc(t('There is no server yet. Download the team file and send it to each {rep} the way you share files today. On their phone they open More, then Set up this phone, and pick the file. Everyone then sees the same {accounts}.'))}</p>
        <p class="small muted">${esc(t('The file holds your {accounts} and {orders}. Send it only to people allowed to see them, and delete it when the pilot ends.'))}</p>
        <button class="btn secondary sm" data-act="team-file-download" id="team-file-download">${icon('note', 16)} ${esc(t('Download the team file'))}</button>
      </section>`
    : `<section class="card import-status" id="import-status"><h2>${esc(t('Using sample data'))}</h2>
        <p class="small muted">${esc(other ? t('A saved import exists for another industry or country. Switch to it in Setup, or load new files here.') : t('Load two exports from your ERP or CRM to see your own {accounts}, sales and day plan.'))}</p></section>`;
  const report = r ? `<section class="card" id="import-report"><h2>${esc(r.errors.length ? t('Fix these first') : t('Ready to load'))}</h2>
      ${r.errors.length ? `<ul class="dot-list bad-list">${r.errors.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : `<div class="stat-tiles four">
        <div><b class="tnum">${s.customers}</b><small>${esc(t('{accounts}'))}</small></div>
        <div><b class="tnum">${s.orders}</b><small>${esc(t('{orders}'))}</small></div>
        <div><b class="tnum">${s.withGeo}</b><small>${esc(t('with a map position'))}</small></div>
        <div><b class="tnum">${s.asOf ? esc(fmt.dateShort(s.asOf)) : '-'}</b><small>${esc(t('latest {order}'))}</small></div></div>`}
      ${r.warnings.length ? `<h3 class="sub">${esc(t('Worth checking'))}</h3><ul class="dot-list">${r.warnings.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <p class="small muted">${esc(t('Columns found: {c} in {accounts}, {o} in {orders}.', { c: Object.keys(r.columns.customers.map).join(', '), o: Object.keys(r.columns.orders.map).join(', ') }))}</p>
      ${r.errors.length ? '' : `<button class="btn primary block" data-act="import-apply" id="import-apply">${esc(t('Use this data'))}</button>`}
      ${draft.saveNote ? `<p class="small warn-text">${esc(draft.saveNote)}</p>` : ''}</section>` : '';
  return `${status}
  <section class="card" id="import-files"><h2>${esc(t('Load your own data'))}</h2>
    <p class="small">${esc(t('Your files stay in this browser. Nothing is uploaded or sent anywhere.'))}</p>
    <ol class="import-steps">
      <li><b>${esc(t('Get the templates'))}</b><div class="btn-row"><a class="btn secondary sm" download="customers-template.csv" href="${csvHref(TEMPLATES.customers)}">${esc(t('{Accounts} template'))}</a><a class="btn secondary sm" download="orders-template.csv" href="${csvHref(TEMPLATES.orders)}">${esc(t('{Orders} template'))}</a></div>
        <p class="small muted">${esc(t('Your own export works too. Column names like CustomerNo, SoldTo, InvoiceDate or NetValue are recognised.'))}</p></li>
      <li><b>${esc(t('Choose the two files'))}</b>
        <label class="file-pick"><span>${esc(t('{Accounts} (CSV)'))}</span><input type="file" accept=".csv,text/csv" data-change="import-file" data-kind="customers" id="import-customers"></label>
        <p class="small muted">${esc(draft.customersName ? t('Chosen: {f}', { f: draft.customersName }) : t('Needed: customer_id and name. Helpful: segment, lat, lng, opens, closes, contact_name, phone.'))}</p>
        <label class="file-pick"><span>${esc(t('{Orders} (CSV)'))}</span><input type="file" accept=".csv,text/csv" data-change="import-file" data-kind="orders" id="import-orders"></label>
        <p class="small muted">${esc(draft.ordersName ? t('Chosen: {f}', { f: draft.ordersName }) : t('Needed: customer_id, date and value, one row per line. Helpful: order_id, product, quantity. Twelve months or more works best.'))}</p></li>
      <li><b>${esc(t('Dates like 03/04/2026 mean'))}</b>
        <div class="seg-ctl"><button class="seg ${draft.dayFirst ? '' : 'on'}" data-act="import-dates" data-first="0">${esc(t('March 4 (US)'))}</button><button class="seg ${draft.dayFirst ? 'on' : ''}" data-act="import-dates" data-first="1">${esc(t('3 April'))}</button></div></li>
    </ol>
    <button class="btn primary block" data-act="import-check" id="import-check" ${draft.customers && draft.orders ? '' : 'disabled'}>${esc(t('Check the files'))}</button>
  </section>
  ${report}
  <p class="foot-note">${esc(t('How it works: sales are the last 12 months before your latest {order}. Potential is what the top quarter of similar {accounts} buy. The day plan, priorities and {order} drafts use the same rules as the demo.'))}</p>`;
}

const ABOUT = {
  planner: { name: 'Route planner', does: 'Picks which {accounts} to visit, in what order and for how long.' },
  gap: { name: 'Gap finder', does: 'Spots what is missing or wrong at each {account}.' },
  order: { name: 'Order helper', does: 'Suggests what to {order} and how much, with a reason for every line.' },
};
const LEVEL = ['Off', 'Shows ideas only', 'Only suggests. A person approves every item.', 'Does routine changes itself. A person approves the rest.', 'Acts alone within limits'];

export function render(ctx) {
  const { t, fmt, data, m, industry, app } = ctx;
  const tab = ctx.ui?.adminTab || 'helpers';
  const audit = m.audit();
  const never = industry.governance?.agents?.neverDecides || {};
  const rules = (industry.governance?.rules || []).slice(0, 6);
  const tabs = [['data', 'Your data'], ['helpers', 'AI helpers'], ['rules', 'Rules'], ['market', 'How this market sells'], ['log', 'Activity log'], ['rights', 'Privacy and rights']];
  const ch = app?.config?.channel || 'modern';
  const rtm = app?.config?.rtm || 'dsd';
  const agentStat = (id) => {
    const nm = AGENTS.find((a) => a.id === id)?.name || '';
    return audit.filter((x) => (x.text || '').includes(nm) || x.actor === nm).length;
  };

  const helpers = `<div class="helper-grid">${AGENTS.map((a) => {
    const stopped = m.agentStopped(a.id);
    const lvl = stopped ? 0 : a.level;
    return `<section class="card helper" data-agent="${a.id}">
      <div class="section-head"><h3>${icon('agent', 16)} ${esc(t(ABOUT[a.id]?.name || a.name))}</h3>${stopped ? pill(t('Stopped'), 'bad') : pill(t('On'), 'good')}</div>
      <p class="small">${esc(t(ABOUT[a.id]?.does || ''))}</p>
      <div class="level-bar" aria-label="${esc(t('Can act alone: level {n} of 4', { n: lvl }))}">${[1, 2, 3, 4].map((i) => `<span class="${i <= lvl ? 'on' : ''}"></span>`).join('')}</div>
      <p class="small"><b>${esc(t(LEVEL[lvl]))}</b></p>
      ${(never[a.id] || []).slice(0, 2).map((n) => `<p class="small muted">${icon('shield', 12)} ${esc(t(n))}</p>`).join('')}
      <div class="btn-row"><button class="btn secondary sm" data-act="admin-toggle-agent" data-id="${a.id}">${stopped ? esc(t('Start')) : esc(t('Stop'))}</button><a class="btn text sm" href="#/agents">${esc(t('Details'))}</a></div>
      <p class="small muted tnum">${esc(t('This session: {n} logged actions', { n: agentStat(a.id) }))}</p>
    </section>`;
  }).join('')}</div>`;

  const rulesHtml = `<section class="card"><h2>${esc(t('Rules the AI never breaks'))}</h2>
    <ul class="rule-list">${Object.values(never).flat().slice(0, 6).map((r) => `<li>${icon('shield', 14)} ${esc(t(r))}</li>`).join('')}</ul>
    <h3 class="sub">${esc(t('Approved rules in this market'))}</h3>
    <ul class="rule-list">${rules.map((r) => `<li><b>${esc(t(r.title))}</b><small class="muted">${esc(t('Owner: {owner}', { owner: t(r.owner) }))}</small></li>`).join('')}</ul>
    <div class="btn-row"><a class="btn secondary sm" href="#/config">${esc(t('All rules and settings'))}</a><a class="btn secondary sm" href="#/rule-health">${esc(t('Rule health'))}</a></div></section>`;

  const market = `<section class="card" id="market-settings"><h2>${esc(t('How this market sells and delivers'))}</h2>
    <p class="small muted">${esc(t('These change rarely. Reps see only a plain tag where it changes the job, for example "{tag}".', { tag: t(supplyTag(ctx) || 'Delivered off the truck') }))}</p>
    <h3 class="sub">${esc(t('Trade channel'))}</h3>
    <div class="seg-ctl">${Object.values(CHANNELS).map((c) => `<button class="seg ${c.id === ch ? 'on' : ''}" data-act="admin-set-channel" data-ch="${c.id}" aria-pressed="${c.id === ch}">${esc(c.name)}</button>`).join('')}</div>
    <p class="small muted">${esc(CHANNELS[ch]?.summary || '')}</p>
    <h3 class="sub">${esc(t('How {orders} reach the {account}'))}</h3>
    <div class="seg-ctl">${Object.values(RTM_ARCHETYPES).map((r) => `<button class="seg ${r.id === rtm ? 'on' : ''}" data-act="admin-set-rtm" data-rtm="${r.id}" aria-pressed="${r.id === rtm}">${esc(r.short)}</button>`).join('')}</div>
    <p class="small muted">${esc(RTM_ARCHETYPES[rtm]?.summary || '')}</p></section>`;

  const log = `<section class="card" id="activity"><h2>${esc(t('Activity log'))}</h2><p class="small muted">${esc(t('Every suggestion, who decided it, and why. This session.'))}</p>
    ${audit.length ? `<ul class="log-list">${audit.slice(0, 12).map((x) => `<li><span class="tnum muted">${esc(fmt.time(x.at))}</span><span>${esc(x.text)}</span></li>`).join('')}</ul>` : `<p class="small muted">${esc(t('Nothing yet. Decisions in briefs and {visits} show here.'))}</p>`}
    <a class="btn secondary sm" href="#/audit-trail">${esc(t('Full audit trail'))}</a></section>`;

  const rights = `<section class="card"><h2>${esc(t('Privacy and rights'))}</h2>
    <p class="small">${esc(t('Who can see, change and approve what, by role.'))}</p>
    <div class="btn-row"><button class="btn secondary sm" data-act="open-rights-matrix">${esc(t('Open the rights matrix'))}</button><a class="btn secondary sm" href="#/system">${esc(t('How the system runs'))}</a><a class="btn secondary sm" href="#/quality">${esc(t('Quality checks'))}</a></div></section>`;

  const body = tab === 'data' ? dataTab(ctx, app) : { helpers, rules: rulesHtml, market, log, rights }[tab];
  return `
  <section class="page-head"><span class="eyebrow">${esc(t('For leads and admins. Reps never need to come here.'))}</span><h1>${esc(t('Admin'))}</h1></section>
  <div class="seg-ctl admin-tabs" role="tablist">${tabs.map(([k, l]) => `<button class="seg ${tab === k ? 'on' : ''}" role="tab" aria-selected="${tab === k}" data-act="admin-tab" data-tab="${k}">${esc(t(l))}</button>`).join('')}</div>
  ${body}`;
}

export const actions = {
  'admin-tab': ({ ctx, data }) => { (ctx.ui ||= {}).adminTab = data.tab; },
  'open-import': ({ ctx, api }) => { (ctx.ui ||= {}).adminTab = 'data'; api.navigate('#/admin'); return false; },
  'import-file': ({ ctx, el, api }) => {
    const f = el.files && el.files[0];
    if (!f) return false;
    const d = ((ctx.ui ||= {}).importDraft ||= {});
    f.text().then((text) => { d[el.dataset.kind] = text; d[`${el.dataset.kind}Name`] = f.name; d.result = null; d.saveNote = ''; api.render(); });
    return false;
  },
  'import-dates': ({ ctx, data }) => { const d = ((ctx.ui ||= {}).importDraft ||= {}); d.dayFirst = data.first === '1'; d.result = null; },
  'import-check': ({ ctx }) => {
    const d = ((ctx.ui ||= {}).importDraft ||= {});
    d.result = normaliseImport(d.customers || '', d.orders || '', { dayFirst: !!d.dayFirst });
  },
  'import-apply': ({ ctx, app, api }) => {
    const d = ctx.ui?.importDraft;
    if (!d?.result?.ok) return;
    const saved = saveImport(d.result, { industryId: app.config.industryId, countryId: app.config.countryId, label: d.customersName });
    app.cache?.clear();
    ctx.m.logAudit(ctx.data.admin?.name || 'Admin', `Loaded own data: ${d.result.report.stats.customers} customers, ${d.result.report.stats.orderLines} order lines`);
    ctx.ui.importDraft = saved.ok ? {} : { saveNote: saved.reason };
    api.navigate(['admin', 'manager', 'exec'].includes(ctx.persona) ? '#/money' : '#/today');
    return false;
  },
  'set-goal': ({ ctx, el }) => { const v = Math.round(Number(el?.value) || 0); saveSettings({ goal: v > 0 ? v : null }); },
  'set-growth': ({ el }) => { saveSettings({ growthPct: Math.max(-50, Math.min(100, Math.round(Number(el?.value) || 0))) }); },
  'set-email': ({ ctx, el }) => {
    const v = String(el?.value || '').trim();
    if (v && !validEmail(v)) { (ctx.ui ||= {}).settingsNote = ctx.t('That email address does not look right.'); return; }
    (ctx.ui ||= {}).settingsNote = '';
    saveSettings({ orderEmail: v });
  },
  'team-file-download': ({ ctx, app }) => {
    const rec = activeImport(app.config.industryId, app.config.countryId);
    if (!rec) return false;
    downloadText(`team-file-${new Date().toISOString().slice(0, 10)}.json`, teamFileText(rec, loadSettings()), 'application/json');
    ctx.m.logAudit(ctx.data.admin?.name || 'Admin', ctx.t('Downloaded the team file'));
    return false;
  },
  'import-clear': ({ app, api }) => { clearImport(); app.cache?.clear(); api.render(); return false; },
  'admin-toggle-agent': ({ ctx, data }) => { ctx.m.toggleAgent(data.id); },
  'admin-set-channel': ({ app, data, api }) => { app.config.channel = data.ch; api.syncUrl?.(); },
  'admin-set-rtm': ({ app, data, api }) => { app.config.rtm = data.rtm; api.syncUrl?.(); },
};
