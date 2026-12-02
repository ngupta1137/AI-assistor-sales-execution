// Joint-visit coaching scorecard: leads accompany a field rep, rate five visit behaviors,
// record strengths and a 30-day goal, log it to the audit trail and download a summary.
// Session-only coaching log; not connected to HR or payroll systems.

import { esc, icon, pill } from '../ui.js';
import { downloadText } from '../data/pilot-settings.js';
import { repState } from '../rep/insights.js';

const DIMENSIONS = [
  {
    id: 'opening',
    title: 'Opening and agenda check',
    desc: 'States clear purpose, checks available time and agrees what to cover.',
    low: 'Rushed or unclear',
    high: 'Clear joint agenda',
  },
  {
    id: 'discovery',
    title: 'Discovery and gap check',
    desc: 'Checks stock, service issues and barriers before pitching an {offering}.',
    low: 'Skips straight to pitch',
    high: 'Uncovers root gaps',
  },
  {
    id: 'objections',
    title: 'Value case and objection handling',
    desc: 'Explains why using the {account}\'s own numbers and handles pushback calmly.',
    low: 'Defensive or discounts',
    high: 'Uses evidence well',
  },
  {
    id: 'closing',
    title: 'Commitment and next step',
    desc: 'Agrees clear quantities, timing or follow-up date before leaving.',
    low: 'No firm next step',
    high: 'Clear action and date',
  },
  {
    id: 'standards',
    title: 'Standards and accurate records',
    desc: 'Respects industry rules and captures truthful outcomes and evidence.',
    low: 'Incomplete notes',
    high: 'Audit-ready record',
  },
];

function stateOf(ctx) {
  const st = repState(ctx);
  const firstRep = ctx.data.reps?.[0]?.name || ctx.data.rep.name;
  return (st.coaching ||= {
    repName: firstRep,
    scores: { opening: 4, discovery: 4, objections: 3, closing: 4, standards: 5 },
    strengths: '',
    growth: '',
    savedAt: null,
  });
}

export function render(ctx) {
  const { t, data } = ctx;
  const cs = stateOf(ctx);
  const vals = Object.values(cs.scores);
  const avg = (vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length)).toFixed(1);
  const reps = data.reps || [data.rep];

  return `
  <a class="back" href="#/team">${icon('back', 18)} ${esc(t('My team'))}</a>
  <section class="page-head">
    <span class="eyebrow">${esc(t('{Manager} ride-along'))}</span>
    <h1>${esc(t('Joint-visit coaching scorecard'))}</h1>
    <p class="head-meta">${esc(t('For coaching conversations, never punitive scoring.'))}</p>
  </section>

  <section class="card" id="coach-setup">
    <div class="section-head">
      <label class="field" style="flex:1;margin:0"><span class="small">${esc(t('{Rep} accompanied'))}</span>
        <select id="coach-rep" data-change="coach-rep" style="min-height:var(--tap)">
          ${reps.map((r) => `<option value="${esc(r.name)}"${cs.repName === r.name ? ' selected' : ''}>${esc(r.name)}</option>`).join('')}
        </select>
      </label>
      <div style="text-align:right">
        <small class="muted" style="display:block">${esc(t('Average'))}</small>
        <b class="tnum" style="font-size:20px" id="coach-avg">${avg} / 5.0</b>
      </div>
    </div>
    ${cs.savedAt ? `<div class="notice good" style="margin-top:8px">${icon('check', 16)}<span>${esc(t('Saved to activity log for {name}.', { name: cs.repName }))}</span></div>` : pill(t('Draft'), 'info')}
  </section>

  ${DIMENSIONS.map((d) => {
    const cur = cs.scores[d.id] || 3;
    return `<section class="card" data-coach-dim="${d.id}">
      <div class="section-head"><b>${esc(t(d.title))}</b><span class="badge tnum">${cur} / 5</span></div>
      <p class="small muted">${esc(t(d.desc))}</p>
      <div class="seg-ctl" role="group" aria-label="${esc(t(d.title))}">
        ${[1, 2, 3, 4, 5].map((n) => `<button class="seg${cur === n ? ' on' : ''}" data-act="coach-score" data-dim="${d.id}" data-val="${n}" aria-pressed="${cur === n}" style="min-height:44px;min-width:44px">${n}</button>`).join('')}
      </div>
      <div style="display:flex;justify-content:space-between;margin-top:4px;font-size:11px" class="muted">
        <span>${esc(t(d.low))}</span><span>${esc(t(d.high))}</span>
      </div>
    </section>`;
  }).join('')}

  <section class="card" id="coach-notes">
    <label class="field"><b>${esc(t('Strengths observed today'))}</b>
      <textarea class="input" id="coach-strengths" rows="2" data-change="coach-field" data-key="strengths" placeholder="${esc(t('What worked well in front of the {contact}?'))}">${esc(cs.strengths)}</textarea>
    </label>
    <label class="field" style="margin-top:8px"><b>${esc(t('One focus goal for the next 30 days'))}</b>
      <textarea class="input" id="coach-growth" rows="2" data-change="coach-field" data-key="growth" placeholder="${esc(t('One behavior to practice before the next ride-along.'))}">${esc(cs.growth)}</textarea>
    </label>
  </section>

  <div class="btn-row">
    <button class="btn secondary" data-act="coach-export" id="coach-export" style="flex:1">${icon('note', 16)} ${esc(t('Download note (.md)'))}</button>
    <button class="btn primary" data-act="coach-save" id="coach-save" style="flex:1">${icon('check', 16)} ${esc(t('Save scorecard'))}</button>
  </div>
  <p class="foot-note">${esc(t('Coaching record saved in this session for team development. Not connected to HR systems.'))}</p>`;
}

export const actions = {
  'coach-rep': ({ ctx, el }) => { stateOf(ctx).repName = el.value; },
  'coach-score': ({ ctx, data }) => {
    const cs = stateOf(ctx);
    cs.scores[data.dim] = Number(data.val) || 3;
    cs.savedAt = null;
  },
  'coach-field': ({ ctx, el, data }) => {
    stateOf(ctx)[data.key] = el.value;
    return false;
  },
  'coach-save': ({ ctx }) => {
    const cs = stateOf(ctx);
    cs.savedAt = new Date().toISOString();
    const vals = Object.values(cs.scores);
    const avg = (vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length)).toFixed(1);
    ctx.m.logAudit(ctx.data.manager?.name || 'Manager', ctx.t('Saved joint-visit coaching scorecard for {name} ({avg}/5)', { name: cs.repName, avg }));
  },
  'coach-export': ({ ctx }) => {
    const cs = stateOf(ctx);
    const lines = [
      '# Joint-Visit Coaching Scorecard',
      `Date: ${new Date().toISOString().slice(0, 10)}`,
      `Rep: ${cs.repName}`,
      `Manager: ${ctx.data.manager?.name || 'Manager'}`,
      '',
      '## Ratings (1 to 5)',
      ...DIMENSIONS.map((d) => `- ${ctx.t(d.title)}: ${cs.scores[d.id] || 3}/5`),
      '',
      '## Strengths observed',
      cs.strengths || '(none entered)',
      '',
      '## Next 30-day focus goal',
      cs.growth || '(none entered)',
    ].join('\n') + '\n';
    downloadText(`coaching-${cs.repName.replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}.md`, lines, 'text/markdown;charset=utf-8');
    return false;
  },
};
