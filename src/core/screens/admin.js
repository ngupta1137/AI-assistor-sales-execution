// Admin: the machinery, kept out of the rep's way. What each AI helper does and how far it can act alone,
// the rules it never breaks, how this market sells and delivers, and the activity log. Detailed screens are linked.

import { esc, icon, pill } from '../ui.js';
import { AGENTS } from '../../data/generate.js';
import { CHANNELS, RTM_ARCHETYPES } from '../channels.js';
import { supplyTag } from '../rep/insights.js';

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
  const tabs = [['helpers', 'AI helpers'], ['rules', 'Rules'], ['market', 'How this market sells'], ['log', 'Activity log'], ['rights', 'Privacy and rights']];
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

  const body = { helpers, rules: rulesHtml, market, log, rights }[tab];
  return `
  <section class="page-head"><span class="eyebrow">${esc(t('For leads and admins. Reps never need to come here.'))}</span><h1>${esc(t('Admin'))}</h1></section>
  <div class="seg-ctl admin-tabs" role="tablist">${tabs.map(([k, l]) => `<button class="seg ${tab === k ? 'on' : ''}" role="tab" aria-selected="${tab === k}" data-act="admin-tab" data-tab="${k}">${esc(t(l))}</button>`).join('')}</div>
  ${body}`;
}

export const actions = {
  'admin-tab': ({ ctx, data }) => { (ctx.ui ||= {}).adminTab = data.tab; },
  'admin-toggle-agent': ({ ctx, data }) => { ctx.m.toggleAgent(data.id); },
  'admin-set-channel': ({ app, data, api }) => { app.config.channel = data.ch; api.syncUrl?.(); },
  'admin-set-rtm': ({ app, data, api }) => { app.config.rtm = data.rtm; api.syncUrl?.(); },
};
