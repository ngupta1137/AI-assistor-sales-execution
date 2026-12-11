// Product overview: what AI Assistor is, for someone opening it for the first time. Replaces a slide deck.
// Why, what it does, how it works, who uses it, a day in the life of a {rep}, the value, the guardrails,
// what is built and what is not, then "try it". Every noun comes from the pack's vocabulary; every figure
// in the day-in-the-life comes from the territory on screen and is labelled sample data (or your file).

import { esc, icon } from '../ui.js';
import { HOME, personasFor, titleFor } from '../personas.js';
import { goal, todayStops, topTasks, taskLabel, loadList, firstName } from '../rep/insights.js';

const SECTIONS = [
  ['ov-why', 'Why'], ['ov-what', 'What it does'], ['ov-how', 'How it works'], ['ov-who', 'Who uses it'],
  ['ov-day', 'A day'], ['ov-value', 'Value'], ['ov-safe', 'Guardrails'], ['ov-status', 'Built today'], ['ov-try', 'Try it'],
];

const WHY = [
  ['clock', 'Little of the day is selling', 'Driving, admin and getting ready take most of a {rep}\'s day. The time in front of {accounts} is short.'],
  ['route', 'Plans run on habit', 'The same call cycle and last month\'s {order}, whatever changed. The biggest chances wait.'],
  ['report', 'Data is captured, not used', 'Systems collect {orders} and {visit} notes, but nobody turns them into what to do tomorrow.'],
  ['shield', 'AI nobody can explain or stop', 'Leaders will not let AI act until they know why it says what it says, who owns it and how to stop it.'],
];

const DECISIONS = [
  ['Coverage', 'Which {accounts} deserve attention?', 'Ranks every {account} by value and risk, with the reason.', '#/accounts'],
  ['Route', 'In what order, and when?', 'Plans the day around when each {contact} is in and the drive between stops.', '#/route'],
  ['In the {visit}', 'What do I do first?', 'One task at a time, each with why and what it is worth.', '#/today'],
  ['{Order}', 'What to sell, and how much?', 'Starts the {order} from gaps and the {account}\'s own history, checked against the rules.', '#/today'],
  ['Proof', 'Did it happen, and did it work?', 'Every yes and not yet is recorded with a reason, and results are checked against a held-back group.', '#/numbers'],
];

const STEPS = [
  ['Data in', 'Sample data, or your own {account} and {order} exports from an ERP or CRM.', 'note'],
  ['Rules prepare', 'Three helpers plan the route, find gaps and draft the {order}. Each item carries a reason and a value.', 'agent'],
  ['A person decides', 'Yes, not yet with a reason, or change it. Nothing is sent without a person.', 'check'],
  ['Leads coach', 'Overrides and stuck deals reach the {manager} with the reason, for coaching, not policing.', 'team'],
  ['Results are checked', 'Suggestions are saved with a date and compared with a held-back group of {accounts}.', 'chart'],
];

const WHO = {
  rep: ['Where do I go, what do I do, what do I sell?', 'A ranked day, a short brief for each stop and one tap to record what happened.'],
  salesman: ['Many short {visits}: what goes on this {order}?', 'The {order} first, ready from the {account}\'s history and today\'s gaps.'],
  manager: ['Who needs my help today, and why?', 'Each {rep} against goal, the approvals waiting, and the reasons behind every not yet.'],
  kam: ['What do my key {accounts} need?', 'Key {accounts}, what the field sent up, and which offers go where.'],
  partner: ['Which {orders} came in, and what do I share?', '{Orders} received and the data shared, in one place.'],
  admin: ['Is the data right and are the rules safe?', 'Load your data, switch each AI helper on or off, and see the money map.'],
  exec: ['Is it used, and is it working?', 'Use, readiness and a value case built from your own inputs.'],
  hq: ['Can this {account} take what we are about to push?', 'Field ground truth rolled up by chain and territory, checked against every head office push before it ships.'],
};

const VALUE = [
  ['For the {rep}', 'A plan that fits the day, less to read, and one tap instead of typing notes at night.'],
  ['For the {manager}', 'Coaching starts from the reason a {rep} gave, not from a weekly report.'],
  ['For the business', 'More of the right {visits}, {orders} that start from real gaps, and a result checked against a held-back group, not assumed.'],
];

const SAFE = [
  ['Never sets a price', 'Prices, credit and contract terms stay with people.'],
  ['Every suggestion shows why', 'What it saw, what it compared and how sure the rule is.'],
  ['A person decides', 'The {rep} or the {manager} approves, changes or overrides, with a reason.'],
  ['Every decision is logged', 'Who, what and when, in an audit trail.'],
  ['Each helper has an owner and a stop', 'Admins switch any helper off; authority is earned and can be taken back.'],
  ['Nothing invented on your data', 'Where your file is silent, the screen says so instead of guessing.'],
];

export function render(ctx) {
  const { t, fmt, data, industry, country } = ctx;
  const G = goal(ctx);
  const stops = todayStops(ctx);
  const first = stops[0];
  const task = first ? topTasks(ctx, first.accountId)[0] : null;
  const L = loadList(ctx, stops);
  const persona = ctx.persona;
  const people = personasFor(industry);
  const src = data.imported ? t('From your file') : t('Sample data');
  const contactFirst = first ? firstName(first.account.contacts[0]?.name || '') : '';

  const DAY = [
    ['Morning', 'Today', t('{n} stops, first at {time} at {name}. A full day could add {value}.', { n: stops.length, time: first ? fmt.time(first.start) : '', name: first ? first.account.name : '', value: fmt.moneyShort(G.todayAdds || 0) }), 'rep', '#/today'],
    ['Before leaving', 'What to bring', t('{n} things to bring, grouped by stop.', { n: L.total }), 'rep', '#/load'],
    ['At the door', 'The stop', task ? t('{task}, worth about {value}. The reason is one line under it.', { task: taskLabel(ctx, task), value: fmt.moneyShort(task.value || 0) }) : t('Who to see, when, and what to do first.'), 'rep', first ? `#/stop/${first.accountId}` : '#/today'],
    ['In the {visit}', 'One task at a time', t('"{name} said yes" or "Not yet" with a reason. One tap each.', { name: contactFirst || t('{Contact}') }), 'rep', first ? `#/visit/${first.accountId}` : '#/today'],
    ['Wrap-up', 'The {order}', t('Check the {order} and send it to the branch by email or file.'), 'rep', first ? `#/wrap/${first.accountId}` : '#/today'],
    ['Evening', 'My numbers', t('Sold so far, and where the next {left} can come from.', { left: fmt.moneyShort(G.stillToGo || 0) }), 'rep', '#/numbers'],
  ];

  const open = (p, h, label) => `<button class="btn text sm ov-open" data-act="ov-as" data-p="${p}" data-h="${esc(h)}">${esc(label)} ${icon('chevron', 14)}</button>`;

  return `
  <section class="ov-hero" id="ov-top">
    <span class="eyebrow">${esc(t('Product overview'))} · ${esc(industry.name)} · ${esc(country.name)}</span>
    <h1>${esc(t('AI Assistor'))}</h1>
    <p class="ov-lede">${esc(t('Tells every {rep} where to go, what to do and what to sell. Then shows what happened.'))}</p>
    <p class="muted">${esc(t('One product, set up for each industry and country. The AI prepares. A person decides.'))}</p>
    <div class="btn-row two"><button class="btn primary" data-act="ov-as" data-p="rep" data-h="#/today">${esc(t('See a {rep}\'s day'))}</button><button class="btn secondary" data-act="ov-jump" data-id="ov-why">${esc(t('Read the overview'))}</button></div>
  </section>

  <nav class="ov-nav" aria-label="${esc(t('Overview sections'))}">${SECTIONS.map(([id, label]) => `<button class="chip" data-act="ov-jump" data-id="${id}">${esc(t(label))}</button>`).join('')}</nav>

  <section class="ov-sec" id="ov-why"><span class="eyebrow">${esc(t('Why'))}</span><h2>${esc(t('Field sales runs on habit, not decisions'))}</h2>
    <div class="ov-grid">${WHY.map(([ic, h, p]) => `<div class="card ov-card">${icon(ic, 20)}<h3>${esc(t(h))}</h3><p>${esc(t(p))}</p></div>`).join('')}</div>
  </section>

  <section class="ov-sec" id="ov-what"><span class="eyebrow">${esc(t('What it does'))}</span><h2>${esc(t('Five decisions, made every day'))}</h2>
    <p class="muted">${esc(t('The same five in every industry. Only the words change.'))}</p>
    <ul class="group ov-list">${DECISIONS.map(([h, q, a, href]) => `<li class="ov-row"><div class="row-main"><b>${esc(t(h))}</b><small class="muted">${esc(t(q))}</small><span>${esc(t(a))}</span></div>${open(persona === 'rep' || persona === 'salesman' ? persona : 'rep', href, t('See it'))}</li>`).join('')}</ul>
  </section>

  <section class="ov-sec" id="ov-how"><span class="eyebrow">${esc(t('How it works'))}</span><h2>${esc(t('The AI prepares. A person decides.'))}</h2>
    <ol class="ov-steps">${STEPS.map(([h, p, ic], i) => `<li><span class="ov-n">${i + 1}</span><div>${icon(ic, 18)} <b>${esc(t(h))}</b><p>${esc(t(p))}</p></div></li>`).join('')}</ol>
    <p class="small muted">${esc(t('Today the helpers are transparent rules, so every suggestion can be explained. They start with a narrow job and earn more on evidence.'))}</p>
  </section>

  <section class="ov-sec" id="ov-who"><span class="eyebrow">${esc(t('Who uses it'))}</span><h2>${esc(t('One product, a view for each role'))}</h2>
    <div class="ov-grid">${people.filter((p) => WHO[p]).map((p) => `<div class="card ov-card${p === persona ? ' on' : ''}"><b class="ov-role">${esc(t(titleFor(industry, p)))}</b><h3>${esc(t(WHO[p][0]))}</h3><p>${esc(t(WHO[p][1]))}</p>${open(p, `#/${HOME[p]}`, t('Open this view'))}</div>`).join('')}</div>
  </section>

  <section class="ov-sec" id="ov-day"><span class="eyebrow">${esc(t('A day in the life'))}</span><h2>${esc(t('{name}\'s day, from first stop to last', { name: data.rep.first }))}</h2>
    <p class="muted">${esc(t('{name} is a {rep} in {city}. {src}.', { name: data.rep.name, city: data.city.name, src }))}</p>
    <ol class="ov-timeline">${DAY.map(([when, what, line, p, h]) => `<li><span class="ov-when">${esc(t(when))}</span><div><b>${esc(t(what))}</b><p>${esc(line)}</p>${open(p, h, t('Open'))}</div></li>`).join('')}</ol>
  </section>

  <section class="ov-sec" id="ov-value"><span class="eyebrow">${esc(t('Value'))}</span><h2>${esc(t('What changes, and how it is proven'))}</h2>
    <div class="ov-grid three">${VALUE.map(([h, p]) => `<div class="card ov-card"><h3>${esc(t(h))}</h3><p>${esc(t(p))}</p></div>`).join('')}</div>
    <div class="card ov-proof"><b>${esc(t('No result is claimed before a pilot.'))}</b> <span>${esc(t('Use, execution and sales are reported apart. Sales are compared with a held-back group of {accounts} the {reps} never see suggestions for, against a bar agreed before the start.'))}</span></div>
  </section>

  <section class="ov-sec" id="ov-safe"><span class="eyebrow">${esc(t('Guardrails'))}</span><h2>${esc(t('What it will not do'))}</h2>
    <ul class="ov-checks">${SAFE.map(([h, p]) => `<li>${icon('check', 16)}<span><b>${esc(t(h))}.</b> ${esc(t(p))}</span></li>`).join('')}</ul>
  </section>

  <section class="ov-sec" id="ov-status"><span class="eyebrow">${esc(t('Where it stands'))}</span><h2>${esc(t('Built today, and next'))}</h2>
    <div class="ov-grid two">
      <div class="card ov-card"><span class="pill good">${esc(t('Built'))}</span><ul class="dot-list">
        <li>${esc(t('Views for the {rep}, {manager}, key account lead, admin and executive'))}</li>
        <li>${esc(t('Set up for many industries and countries, in their words, money and cities'))}</li>
        <li>${esc(t('Loads your {account} and {order} exports, and works offline'))}</li>
        <li>${esc(t('Money map, and suggested against ordered with a held-back group'))}</li>
        <li>${esc(t('{Orders} leave the phone by email or file'))}</li></ul></div>
      <div class="card ov-card"><span class="pill">${esc(t('Not yet'))}</span><ul class="dot-list">
        <li>${esc(t('A server with login and sync between phones'))}</li>
        <li>${esc(t('Live CRM and ERP connectors'))}</li>
        <li>${esc(t('Trained models: today the helpers are rules'))}</li>
        <li>${esc(t('Pilot results'))}</li></ul></div>
    </div>
  </section>

  <section class="ov-sec ov-try" id="ov-try"><span class="eyebrow">${esc(t('Try it'))}</span><h2>${esc(t('See it in your own world'))}</h2>
    <p class="muted">${esc(t('Switch industry, country or role from the setup screen. Load your own exports in Admin, Your data.'))}</p>
    <div class="btn-row two">
      <button class="btn primary" data-act="ov-as" data-p="rep" data-h="#/today">${esc(t('Open the {rep} view'))}</button>
      <button class="btn secondary" data-act="ov-as" data-p="manager" data-h="#/team">${esc(t('Open the {manager} view'))}</button>
    </div>
    <div class="btn-row two"><a class="btn text sm" href="#/setup">${esc(t('Change industry or country'))}</a>${people.includes('admin') ? `<button class="btn text sm" data-act="ov-as" data-p="admin" data-h="#/admin">${esc(t('Load your data'))}</button>` : ''}</div>
  </section>
  <p class="foot-note">${esc(t('All names and figures are fictional sample data unless you load your own file.'))}</p>`;
}

export const actions = {
  'ov-jump': ({ data }) => {
    const el = typeof document !== 'undefined' && document.getElementById(data.id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return false;
  },
  'ov-as': ({ app, api, data }) => {
    try { localStorage.setItem('aia-overview-seen', '1'); } catch { /* storage blocked */ }
    if (app.config && app.config.persona !== data.p) api.configure({ persona: data.p });
    api.navigate(data.h);
    return false;
  },
  'ov-seen': () => { try { localStorage.setItem('aia-overview-seen', '1'); } catch { /* storage blocked */ } },
  'ov-dismiss': () => { try { localStorage.setItem('aia-overview-seen', '1'); } catch { /* storage blocked */ } },
};

/** One quiet line on a home screen until the person has opened the overview or dismissed the line. */
export function overviewBand(ctx) {
  let seen = false;
  try { seen = localStorage.getItem('aia-overview-seen') === '1'; } catch { seen = true; }
  if (seen) return '';
  return `<div class="ov-band" id="ov-band">${icon('bulb', 16)}<span>${esc(ctx.t('New here? A short overview of what AI Assistor does.'))}</span>
    <a class="link-btn" href="#/overview" data-act="ov-seen">${esc(ctx.t('Read it'))}</a><button class="icon-btn" data-act="ov-dismiss" aria-label="${esc(ctx.t('Dismiss'))}">${icon('x', 16)}</button></div>`;
}

