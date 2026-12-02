// More: every tool that is not part of the day, grouped the way a rep thinks about it.
// Nothing was removed from the product; it lives here, one tap deeper. Lead and admin groups show by role.

import { esc, icon, initials } from '../ui.js';
import { personFor } from '../personas.js';
import { repOf } from '../rep/insights.js';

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
    ['team', 'My team', 'team', '#/team'],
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
  return `
  <section class="card me-card"><span class="avatar lg">${esc(initials(user.name))}</span>
    <div><b>${esc(user.name)}</b><small class="muted">${esc(t(user.title))} · ${esc(data.city.name)} · ${esc(t('{n} {accounts}', { n: data.accounts.length }))}</small></div>
    <button class="link-btn" data-act="open-sync-modal">${esc(t('Profile'))}</button></section>
  ${groups(ctx).map(([title, sub, items]) => `<section class="tile-group" data-group="${title.toLowerCase()}">
    <div class="section-head"><h2 class="eyebrow">${esc(t(title))}</h2><small class="muted">${esc(t(sub))}</small></div>
    <div class="tiles">${items.map(tile).join('')}</div>
  </section>`).join('')}`;
}
