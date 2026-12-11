// Personas: who can sign in, their home screen, nav, title and named person.
// The partner persona exists only in packs where a partner takes the order.
// People beyond rep, manager, admin and key account lead use their own seeded generator,
// so generated data and existing names never change.

import { createRng } from './rng.js';

export const PERSONAS = ['rep', 'salesman', 'manager', 'kam', 'partner', 'admin', 'exec', 'hq'];

export const HOME = { rep: 'today', salesman: 'sales', manager: 'team', kam: 'kam', partner: 'partner', admin: 'admin', exec: 'exec', hq: 'hq' };

/** Every place the menu can point to: route, label, icon. Labels use vocabulary tokens. */
export const NAV_ITEMS = {
  today: ['#/today', 'Today', 'home'], route: ['#/route', 'Route', 'map'], numbers: ['#/numbers', 'Numbers', 'chart'],
  ask: ['#/ask', 'Ask', 'ask'], more: ['#/more', 'More', 'menu'],
  accounts: ['#/accounts', '{Accounts}', 'venue'], pipeline: ['#/pipeline', 'Pipeline', 'funnel'], products: ['#/products', 'New {offerings}', 'box'],
  competitors: ['#/competitors', 'Competitors', 'target'], team: ['#/team', 'My team', 'team'], reports: ['#/reports', 'Reports', 'report'],
  approvals: ['#/manager', 'Approvals', 'check'], health: ['#/health', '{Account} health', 'heart'], admin: ['#/admin', 'Admin', 'shield'],
  why: ['#/why', 'Why it changed', 'sync'], sales: ['#/sales', 'Today', 'home'], kam: ['#/kam', 'Key {accounts}', 'venue'],
  partner: ['#/partner', 'Partner', 'sync'], exec: ['#/exec', 'Overview', 'sun'],
  money: ['#/money', 'Money map', 'chart'], overview: ['#/overview', 'Product overview', 'book'],
  hq: ['#/hq', 'HQ view', 'chart'], nas: ['#/nas', '{Pushes}', 'box'], fill: ['#/fill', 'Ordered vs fulfilled', 'sync'],
};

/** Head office items: only in packs that sell through chains (industry.hq). */
export const HQ_ITEMS = ['hq', 'nas', 'fill'];

/** Phone menu: five items named after the person's day, not the system. */
export const NAV = {
  rep: ['today', 'route', 'numbers', 'ask', 'more'],
  salesman: ['sales', 'route', 'numbers', 'ask', 'more'],
  manager: ['team', 'approvals', 'reports', 'ask', 'more'],
  kam: ['kam', 'pipeline', 'numbers', 'ask', 'more'],
  partner: ['partner', 'ask', 'more'],
  admin: ['admin', 'team', 'reports', 'ask', 'more'],
  exec: ['exec', 'team', 'reports', 'ask', 'more'],
  hq: ['hq', 'nas', 'fill', 'ask', 'more'],
};

/** Wide screens: the same day, grouped, with more room. Nothing is removed; the rest lives in More. */
const SELL = ['Sell', ['accounts', 'pipeline', 'products', 'competitors']];
export const SIDE = {
  rep: [[null, ['today', 'route']], SELL, ['Track', ['numbers']], ['More', ['overview', 'ask', 'admin', 'why', 'more']]],
  salesman: [[null, ['sales', 'route']], SELL, ['Track', ['numbers']], ['More', ['overview', 'ask', 'why', 'more']]],
  manager: [[null, ['team', 'approvals']], ['Leads', ['reports', 'health']], SELL, ['More', ['overview', 'ask', 'admin', 'why', 'more']]],
  kam: [[null, ['kam']], SELL, ['Track', ['numbers']], ['More', ['overview', 'ask', 'admin', 'why', 'more']]],
  partner: [[null, ['partner']], ['More', ['overview', 'ask', 'why', 'more']]],
  admin: [[null, ['admin']], ['Leads', ['team', 'reports', 'approvals']], ['Head office', HQ_ITEMS], ['Sell', ['accounts', 'pipeline']], ['More', ['overview', 'ask', 'why', 'more']]],
  exec: [[null, ['exec']], ['Leads', ['team', 'reports']], ['Head office', HQ_ITEMS], ['Track', ['numbers']], ['More', ['overview', 'ask', 'admin', 'why', 'more']]],
  hq: [[null, ['hq']], ['Supply', ['nas', 'fill']], ['More', ['overview', 'ask', 'why', 'more']]],
};

/** Which menu item a screen belongs to, so the menu always shows where you are. */
export function navOwner(screen, persona, items) {
  const own = {
    stop: 'today', visit: 'today', wrap: 'today', brief: 'today', action: 'today', order: 'today', complete: 'today', account: 'accounts',
    load: 'route', spot: 'competitors', money: 'money', overview: 'overview', manager: 'approvals', config: 'admin', agents: 'admin', system: 'admin', quality: 'admin',
    'audit-trail': 'admin', 'rule-health': 'admin', pm: 'admin', problems: 'why', domains: 'why', companion: 'more', cover: 'more',
  }[screen] || screen;
  if (items.includes(own)) return own;
  if (['stop', 'visit', 'wrap', 'brief', 'action', 'order', 'complete'].includes(screen) && items.includes(HOME[persona])) return HOME[persona];
  return items.includes('more') ? 'more' : items[0];
}

/** Labels used outside a pack (setup screen before a pack is picked, presenter menu). */
export const PERSONA_INFO = {
  rep: { label: 'Field rep', text: 'A ranked day and an explained plan for every {visit}.' },
  salesman: { label: 'Order-led rep', text: 'Many short {visits} where the {order} leads.' },
  manager: { label: 'Manager', text: 'Team view, exceptions and {account} health.' },
  kam: { label: 'Key account lead', text: 'Key {accounts}, agreements and offer targeting.' },
  partner: { label: 'Partner', text: '{Orders} received, data shared, integration model.' },
  admin: { label: 'Sales ops admin', text: 'Configuration, activation and agent controls.' },
  exec: { label: 'Executive', text: 'Capabilities, adoption and the value case.' },
  hq: { label: 'HQ planner', text: 'What the field sees, rolled up, before head office pushes stock.' },
};

/** Governance role for rights checks. */
export const roleKey = (persona) => ({ admin: 'ops', salesman: 'rep', hq: 'exec' }[persona] || persona);

/** Personas available in this pack. */
export const personasFor = (industry) => PERSONAS.filter((p) => (p !== 'partner' || !!industry?.execution?.partner) && (p !== 'hq' || !!industry?.hq));

export const validPersona = (industry, persona) => personasFor(industry).includes(persona);

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** Title of a persona in this pack. */
export function titleFor(industry, persona) {
  const r = industry.execution?.roles || {};
  return {
    rep: industry.personas.rep, manager: industry.personas.manager, admin: industry.personas.admin,
    kam: cap(industry.vocab.kam), salesman: r.salesman, partner: r.partner, exec: r.exec, hq: industry.hq?.title,
  }[persona] || PERSONA_INFO[persona]?.label || persona;
}

/** Extra people for the added personas, memoized on the data object. */
export function extraPeople(industry, country, data) {
  if (data._extraPeople) return data._extraPeople;
  const rng = createRng(`people2|${data.seedKey}`);
  const used = new Set([data.rep, data.manager, data.admin, data.kam, ...(data.reps || [])].map((p) => p?.name));
  const person = () => {
    for (let i = 0; i < 60; i++) {
      const p = { first: rng.pick(country.firstNames), last: rng.pick(country.lastNames) };
      const name = `${p.first} ${p.last}`;
      if (!used.has(name)) { used.add(name); return { ...p, name }; }
    }
    const p = { first: rng.pick(country.firstNames), last: rng.pick(country.lastNames) };
    return { ...p, name: `${p.first} ${p.last}` };
  };
  const ex = industry.execution || {};
  const out = {
    salesman: { ...person(), title: ex.roles?.salesman, city: data.city.name },
    exec: { ...person(), title: ex.roles?.exec, city: data.city.name },
  };
  if (ex.partner) {
    const lead = person();
    out.partner = { ...lead, title: ex.roles?.partner, city: data.city.name, company: `${lead.last} ${cap(ex.partner)}s` };
  }
  // Added last so every name generated before it stays the same.
  if (industry.hq) out.hq = { ...person(), title: industry.hq.title, city: data.city.name };
  data._extraPeople = out;
  return out;
}

/** The named person signed in as this persona. */
export function personFor(ctx, persona) {
  const { data, industry, country } = ctx;
  if (persona === 'manager') return data.manager;
  if (persona === 'admin') return data.admin;
  if (persona === 'kam') return data.kam;
  if (['salesman', 'partner', 'exec', 'hq'].includes(persona)) return extraPeople(industry, country, data)[persona] || data.rep;
  return data.rep;
}
