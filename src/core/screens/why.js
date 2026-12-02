// Why it changed: the menu map. Every old section still exists; this shows where it lives now.

import { esc } from '../ui.js';

const MAP = [
  ['Today', 'Today', 'Stays the front door: goal, heads-ups, today\'s stops.'],
  ['Brief', 'Inside each stop', 'A brief only matters for the {account} you are walking into, so it opens from the stop. The full review is one tap deeper.'],
  ['Companion: route, call plan', 'Route and what to bring', 'Steps in the day, not a toolbox to dig through.'],
  ['Companion: pitch, nearby {accounts}, value story', 'Stop brief and Competitors', 'Talking points live next to the {account} they are about.'],
  ['Companion: debrief', 'Finish {visit}', 'A short note fills in the wrap-up.'],
  ['Companion: leave, expenses, HR, wellbeing', 'More, then Me', 'Personal admin, out of the way of selling.'],
  ['Companion: learning', 'More, then Learn', 'Help, training and tips in one place.'],
  ['Agents, Config, policy', 'Admin', 'Reps see the AI\'s answers. Leads and admins can still stop, limit or tune it.'],
  ['Governance and rights', 'Admin, then Rules and Privacy', 'Kept and visible, one tap deeper.'],
  ['Approve, Adjust, Override on every item', '"Said yes" or "Not yet" in the {visit}', 'The approval still happens, quickly. The full review stays at "See all suggestions".'],
  ['Trade channel and delivery switches on Today', 'Admin, with a plain tag on each stop', 'Settings change rarely. The next {visit} changes every hour.'],
  ['(new)', '{Accounts}, Pipeline, Competitors', 'Strong against weak and why, every open deal, and the right to win.'],
  ['(new)', 'My team, Reports, Cover a {territory}', 'Leads coach people; anyone can pick up a {territory} at the last minute.'],
];

export function render(ctx) {
  const { t } = ctx;
  return `
  <section class="page-head"><h1>${esc(t('The menu, built around your day'))}</h1><p class="head-meta">${esc(t('Every old section still exists. It lives where a {rep} would look for it.'))}</p></section>
  <table class="data-table menu-map"><thead><tr><th>${esc(t('Before'))}</th><th>${esc(t('Now'))}</th><th>${esc(t('Why'))}</th></tr></thead>
  <tbody>${MAP.map(([a, b, c]) => `<tr><td class="muted">${esc(t(a))}</td><td><b class="accent-text">${esc(t(b))}</b></td><td>${esc(t(c))}</td></tr>`).join('')}</tbody></table>`;
}
