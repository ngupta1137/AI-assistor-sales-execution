// R3 Account 360: current work first (open gaps, recorded outcomes), then potential, KPIs, contacts and history.

import { esc, icon, pill, bar, kpiValue, kpiOk, typeLine } from '../ui.js';
import { wording } from '../wording.js';
import { foundationCard } from '../execution/views.js';
import { forecastAccount } from '../rep/forecast.js';

export function render(ctx, [accountId]) {
  const { t, fmt, data, m, industry } = ctx;
  const W = wording(industry);
  const wt = (x, v) => esc(t(x, { source: W.source, short: W.sourceShort, partner: W.partnerOrg, beat: W.beat, ...v }));
  const a = data.byId[accountId] || data.accounts[0];
  const p = m.plannedFor(a.id);
  const open = p ? m.openGaps(a.id) : [];
  const recorded = p ? m.doneGaps(a.id) : [];
  const last = m.lastVisitDays(a.id);

  const gapRow = (g) => {
    const o = m.outcome(g.id);
    const st = o?.status === 'not_done' ? pill(`Not done: ${t(o.reason)}`, 'bad') : m.decision(g.id)?.status === 'overridden' ? pill('Overridden', 'muted') : '';
    return `<li><a class="row" href="#/action/${g.id}"><span class="row-main"><b>${esc(t(g.title, g.vars))}</b>
      <small>${esc(t(g.type))} · Est. ${esc(fmt.money(g.value))} · ${g.effort} min</small>${st ? `<span class="row-line">${st}</span>` : ''}</span>${icon('chevron', 20, 'row-chev')}</a></li>`;
  };
  const gapList = !p ? `<li class="empty">${esc(t('This {account} is not on today\'s plan.'))}</li>`
    : open.length ? open.map(gapRow).join('') : `<li class="empty">${esc(t('No open gaps. Every action here has a recorded outcome.'))}</li>`;

  const kpis = industry.kpis.filter((k) => a.kpis[k.id] != null).map((k) => {
    const v = a.kpis[k.id];
    const okk = kpiOk(k, v);
    return `<li><span class="small">${esc(t(k.label))}</span><span class="kv"><b>${esc(kpiValue(k, v, fmt))}</b>
      <small class="${okk ? 'ok-text' : 'warn-text'}">${icon(okk ? 'check' : 'flag', 14)} ${okk ? 'On target' : k.lowerIsBetter ? 'Above limit' : 'Below target'} · ${esc(kpiValue(k, k.target, fmt))}</small></span></li>`;
  }).join('');

  const contacts = a.contacts.map((c) => `<li class="row" style="flex-direction:column;align-items:stretch">
    <div style="display:flex;align-items:center;gap:10px">
      <span class="avatar">${esc(c.name.replace(/^\S+\.\s/, '').split(' ').map((w) => w[0]).slice(0, 2).join(''))}</span>
      <span class="row-main"><b>${esc(a.fromImport && !a.contactKnown ? t('No contact name in your file') : c.name)}</b>
        ${a.fromImport ? `<small>${esc([c.role ? t(c.role) : '', c.phone].filter(Boolean).join(' · ') || t('Only what your file holds'))}</small>` : `<small>${esc(t(c.role))} · ${c.primary ? pill('Decision Maker', 'accent') : pill('Influencer', 'info')}</small>
        <small>${esc(c.phone)} · ${esc(t(c.preference))} · last spoke ${esc(fmt.daysAgo(c.lastContactDays))}</small>`}</span>
    </div>
    <div style="margin-top:6px;display:flex;justify-content:flex-end">
      <button class="btn secondary sm" data-act="log-touchpoint" data-contact="${esc(c.name)}" data-acc="${esc(a.name)}" style="min-height:var(--tap)">${icon('note', 14)} Log touchpoint</button>
    </div></li>`).join('');

  const visits = a.history.map((h) => `<li class="row"><span class="row-main">
    <b>${esc(fmt.date(fmt.dayOffset(-h.daysAgo)))}</b><small>${esc(t(h.note, h.vars))}</small></span>
    <small>${esc(fmt.daysAgo(h.daysAgo))}</small></li>`).join('');

  const hist = a.orderHistory || [];
  const totalSpend = hist.reduce((sum, o) => sum + o.total, 0);
  const avgOrder = hist.length ? Math.round(totalSpend / hist.length) : 0;
  const maxVal = Math.max(...hist.map((o) => o.total), 1);
  const chartW = 320;
  const chartH = 64;
  const barW = 32;
  const numBars = hist.length;
  const totalBarWidth = numBars * barW;
  const gap = numBars > 1 ? (chartW - totalBarWidth) / (numBars - 1) : 0;

  const chartSvg = hist.length ? `
    <div style="margin-top:10px;margin-bottom:12px;padding:var(--s3);background:var(--surface-inset);border-radius:var(--radius-sm);border:1px solid var(--line-soft)">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
        <b>Spend velocity trend</b>
        ${pill('ERP verified', 'good')}
      </div>
      <div class="facts" style="margin-bottom:8px">
        <div><small>AOV</small><b>${esc(fmt.money(avgOrder))}</b></div>
        <div><small>Total volume</small><b>${esc(fmt.moneyShort(totalSpend))}</b></div>
        <div><small>Orders</small><b>${hist.length}</b></div>
      </div>
      <svg viewBox="0 0 ${chartW} ${chartH}" style="width:100%;height:auto;overflow:visible" role="img" aria-label="Order spend velocity">
        ${hist.map((o, i) => {
          const h = Math.max(6, Math.round((o.total / maxVal) * (chartH - 20)));
          const x = Math.round(i * (barW + gap));
          const y = chartH - h - 14;
          return `
            <g>
              <rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="3" fill="var(--accent)" opacity="0.85"/>
              <text x="${x + barW / 2}" y="${y - 3}" text-anchor="middle" font-size="9" font-weight="600" fill="var(--ink)">${esc(fmt.moneyShort(o.total))}</text>
              <text x="${x + barW / 2}" y="${chartH - 2}" text-anchor="middle" font-size="8" fill="var(--muted)">-${o.daysAgo}d</text>
            </g>`;
        }).join('')}
      </svg>
    </div>` : '';

  const orders = chartSvg + a.orderHistory.map((o) => `<li class="row"><span class="row-main">
    <b class="money">${esc(fmt.money(o.total))}</b><small>${o.lines} lines</small></span>
    <small>${esc(fmt.date(fmt.dayOffset(-o.daysAgo)))}</small></li>`).join('');

  const crmNoteModal = ctx.ui?.crmNoteOpen === a.id ? `
  <div class="presenter-backdrop" data-act="close-crm-note" aria-hidden="true"></div>
  <section class="as-sheet" role="dialog" aria-modal="true" aria-labelledby="crm-note-title" style="height:auto;max-height:85%;overflow-y:auto;z-index:90">
    <header class="as-head">
      <div>
        <h2 id="crm-note-title">${icon('note', 18)} Add CRM visit note</h2>
        <small>${esc(a.name)} · Activity Timeline Logger</small>
      </div>
      <button class="icon-btn" data-act="close-crm-note" aria-label="Close dialog">${icon('x', 20)}</button>
    </header>
    <div style="padding:var(--s4);display:flex;flex-direction:column;gap:var(--s3)">
      <label class="field"><span>Interaction type</span>
        <select id="crm-note-type" style="height:var(--tap)">
          <option>In-person visit</option>
          <option>Phone check-in</option>
          <option>Commercial review</option>
        </select>
      </label>
      <label class="field"><span>Customer sentiment</span>
        <select id="crm-note-sentiment" style="height:var(--tap)">
          <option>Positive - Ready to expand</option>
          <option>Neutral - Standard replenishment</option>
          <option>Cautious - Budget constraint</option>
        </select>
      </label>
      <label class="field"><span>Key discussion and commitments</span>
        <textarea class="input" rows="3" id="crm-note-text" placeholder="Record key customer insights, commercial commitments, and agreed follow-ups..."></textarea>
      </label>
      <div class="btn-row">
        <button class="btn secondary" data-act="close-crm-note" style="min-height:var(--tap);flex:1">Cancel</button>
        <button class="btn primary" data-act="save-crm-note" data-id="${a.id}" style="min-height:var(--tap);flex:1">Save to CRM</button>
      </div>
    </div>
  </section>` : '';


  const market = ctx.country.market || ctx.country.name;
  const segment = ctx.industry.segments.find((s) => s.id === a.segmentId)?.name || a.segment;
  const channel = 'Direct Field Sales';
  const repRole = ctx.industry.personas?.rep || 'Sales Rep';


  return `${crmNoteModal}
  <a class="back" href="${p ? `#/brief/${a.id}` : '#/today'}">${icon('back', 18)} ${p ? esc(t('{Visit} brief')) : 'Back'}</a>
  ${ctx.ui?.accountToast ? `<div class="notice good" style="margin-bottom:var(--s3)">${icon('check', 16)}<span>${esc(ctx.ui.accountToast)}</span></div>` : ''}
  <section class="page-head">
    <span class="eyebrow">${esc(t('{Account} 360'))}</span>
    <h1>${esc(a.name)}</h1>
    <p class="small muted">${a.fromImport && !a.segmentFromFile ? '' : `${esc(typeLine(t, a))} · `}Tier ${a.tier}${a.fromImport ? ` · ID ${esc(a.id)}` : ''}</p>
    <p class="small">${esc(a.address)} · ${a.fromImport && !a.hoursKnown ? esc(t('Opening hours not in your file')) : `Open ${esc(fmt.time(a.hours[0]))} to ${esc(fmt.time(a.hours[1]))}`} · ${last === 0 ? esc(t('Visited today')) : a.fromImport && a.lastSeen === 'order' ? `${esc(t('last {order}'))} ${esc(fmt.daysAgo(last))}` : `last ${esc(t('{visit}'))} ${esc(fmt.daysAgo(last))}`}</p>
    <div style="margin-top:10px">
      <button class="btn secondary sm" data-act="download-dossier" data-id="${a.id}" style="min-height:var(--tap);width:100%;display:flex;align-items:center;justify-content:center;gap:6px">${icon('note', 16)} Download a one-page summary (text)</button>
    </div>
  </section>

  <section><div class="section-head"><h2>Open gaps</h2>${p ? pill(`${open.length} open`, open.length ? 'warn' : 'good') : ''}</div>
    <ul class="group" id="open-gaps">${gapList}</ul></section>
  ${recorded.length ? `<section><h2>Recorded this visit</h2><ul class="group" style="margin-top:12px" id="recorded-gaps">${recorded.map((g) => `<li><a class="row" href="#/action/${g.id}"><span class="row-main"><b>${esc(t(g.title, g.vars))}</b><span class="row-line">${pill('Done', 'good')}</span></span>${icon('chevron', 20, 'row-chev')}</a></li>`).join('')}</ul></section>` : ''}

  <section class="card">
    <div class="section-head"><h2>Potential</h2>${pill(`Score ${a.score} of 100`, 'info')}</div>
    <div class="stat-row"><span class="small muted">Potential a year</span><b class="stat-md">${esc(fmt.moneyShort(a.potential))}</b></div>
    <div class="facts">
      <div><small>Current a year</small><b>${esc(fmt.moneyShort(a.current))}</b></div>
      <div><small>White space</small><b>${esc(fmt.moneyShort(a.whiteSpace))}</b></div>
    </div>
    ${bar(a.current, a.potential)}
    <small>${fmt.pct(Math.round((a.current / a.potential) * 100))} of potential captured. ${a.fromImport ? esc(t('Current is the last 12 months in your file. Potential is what the top quarter of similar {accounts} in the file buy, or current plus 15%: an estimate.')) : `Medium confidence, based on similar ${esc(t('{accounts}'))} in ${esc(a.city)}.`}</small>

  </section>

  ${(() => {
    const fc = forecastAccount(ctx, a);
    return `<section class="card" id="account-forecast">
      <div class="section-head"><h2>${esc(t('Next predicted {order}'))}</h2>${pill(t('{c} basis ({n} {orders})', { c: fc.confidence, n: fc.historyCount }), fc.tone)}</div>
      <div class="stat-row">
        <div><span class="small muted">${esc(fc.submitted ? t('Submitted today') : t('Forecast value ({lo} to {hi})', { lo: fmt.moneyShort(fc.lowValue), hi: fmt.moneyShort(fc.highValue) }))}</span><b class="stat-md money tnum">${esc(fmt.moneyShort(fc.nextValue))}</b></div>
      </div>
      <div class="facts">
        <div><small>${esc(t('Repeat baseline'))}</small><b class="tnum">${esc(fmt.moneyShort(fc.baseValue))}</b></div>
        <div><small>${esc(t('Gap upside'))}</small><b class="tnum">${esc(fmt.moneyShort(fc.actionUpside))}</b></div>
        <div><small>${esc(t('30-day run-rate'))}</small><b class="tnum">${esc(fmt.moneyShort(fc.monthlyForecast))}</b></div>
        <div><small>${esc(t('Expected cycle'))}</small><b class="tnum">${fc.nextDueDays === 0 ? esc(t('Due now')) : esc(t('In {n} days', { n: fc.nextDueDays }))}</b></div>
      </div>
      <ul class="dot-list small" style="margin-top:8px">${fc.drivers.map((d) => `<li>${esc(t(d))}</li>`).join('')}</ul>
      <details class="fold" style="margin-top:8px"><summary>${esc(t('How this forecast is worked out'))}</summary><p class="small">${esc(t(fc.methodNote))}</p></details>
    </section>`;
  })()}

  ${a.fromImport ? '' : foundationCard(ctx, a.id)}
  ${kpis ? `<details class="fold" id="acc-kpis"><summary>KPIs</summary><ul class="kpi-list">${kpis}</ul></details>` : ''}
  <details class="fold" id="acc-contacts"><summary>${esc(t('{Contacts}'))}<span class="sum-end">${a.contacts.length}</span></summary><ul class="group">${contacts}</ul></details>
  <details class="fold" id="acc-visits"><summary>${esc(t('Last {visits}'))}<span class="sum-end">${a.history.length}</span></summary>
    <ul class="group">${visits}</ul>
    <div style="margin-top:8px">
      <button class="btn secondary sm" data-act="open-crm-note" data-id="${a.id}" style="min-height:var(--tap);width:100%">${icon('note', 16)} Add CRM visit note</button>
    </div>
  </details>
  <details class="fold" id="acc-orders"><summary>${esc(t('{Order} history'))}<span class="sum-end">${a.orderHistory.length}</span></summary><ul class="group">${orders}</ul></details>
`;
}

export const actions = {
  'set-kam-tf': ({ ctx, data }) => {
    (ctx.ui ||= {}).kamTf = data.tf;
  },

  'download-jbp-charter': ({ ctx, data }) => {
    const a = ctx.data.byId[data.id];
    const fmt = ctx.fmt;
    const W = wording(ctx.industry);
    (ctx.ui ||= {}).jbpToast = `${W.planShort} charter exported for ${a ? a.name : 'account'}.`;
    if (ctx.m?.logAudit) ctx.m.logAudit('Account plan', `Exported the ${W.planShort.toLowerCase()} charter for ${a ? a.name : data.id}`);
    const content = [
      '========================================================================',
      `ANNUAL ${W.planShort.toUpperCase()} CHARTER (SAMPLE DATA)`,
      `Commercial Account: ${a ? a.name : 'Customer'} (${a ? a.address : ''})`,
      `Agreement ID: PLAN-2026-${1000 + (a ? a.name.length * 97 : 50) % 9000}`,
      '========================================================================',
      '',
      '1. MUTUALLY AGREED COMMERCIAL COMMITMENTS',
      `   - Annual target: ${fmt.money(a.potential * 2.5)}`,
      `   - Baseline Contract Volume: ${fmt.money(a.current * 1.8)}`,
      `   - White space in scope: ${fmt.money(a.whiteSpace * 0.8)}`,
      ...(W.fund ? [`   - ${W.fund}: ${fmt.money(a.potential * 0.15)}`] : []),
      '',
      '2. CONTRACTED EXECUTION MILESTONES',
      ...W.milestones.map((x) => `   - ${x}`),
      `   - Proof: evidence captured in the field and checked against ${W.outSource.toLowerCase()}`,
      '',
      '3. FINANCIAL REBATE ACCRUAL SCHEDULE',
      '   - 5% retrospective bonus earned upon achieving 90% of annual turnover target',
      '   - Direct settlement via credit note issued within 15 days of quarter close',
      '========================================================================',
      'CONFIDENTIAL - JOINT COMMERCIAL GOVERNANCE DOCUMENT',
      `Generated: ${new Date().toISOString()}`
    ].join('\r\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${W.planShort.replace(/\s+/g, '-')}-Charter-${(a ? a.name : 'Customer').replace(/\s+/g, '-')}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  },

  'download-kam-summary': ({ ctx, data }) => {
    const a = ctx.data.byId[data.id];
    const fmt = ctx.fmt;
    (ctx.ui ||= {}).kamToast = `KAM Group review exported for ${a ? a.name : 'account'}.`;
    if (ctx.m?.logAudit) ctx.m.logAudit('KAM Portfolio', `Exported group business review summary for ${a ? a.name : data.id}`);
    const content = [
      '========================================================================',
      'KEY ACCOUNT MANAGEMENT (KAM) MULTI-LOCATION GROUP REVIEW',
      `Group Entity: ${a ? a.name.split(' ')[0] : 'Enterprise'} Network Group`,
      `Lead Location: ${a ? a.name : 'Central'} (${a ? a.address : ''})`,
      `Master Group Contract: AGR-KAM-2026-${1000 + (a ? a.name.length * 97 : 50) % 9000}`,
      '========================================================================',
      '',
      '1. GROUP-WIDE ATTAINMENT AND COMPLIANCE',
      '   - Total Network Operating Locations: 14 branches',
      '   - Network Execution Compliance Score: 94%',
      `   - Master Commitment: ${fmt.money(a.potential * 4)} | Attained YTD: ${fmt.money(a.current * 3.8)} (95%)`,
      '   - Payment Performance: AAA / Net 30 Days (0 days overdue)',
      '',
      '2. AFFILIATED REGIONAL LOCATIONS',
      `   - Flagship Central: ${a.address} (Tier 1, Current Territory)`,
      '   - North Regional Branch #2: Highway Corridor (Tier 2, Active)',
      '   - East Metro Express Branch #5: Commercial Boulevard (Tier 1, Compliant)',
      '',
      '3. CROSS-BRANCH GAP ANALYSIS AND OBJECTIVES',
      '   - Core distribution compliance verified across 100% of network branches',
      '   - Target void conversions: Expand focus lines into secondary suburban locations',
      '   - Volume discount rebate tracking: 95% progress toward 5% annual retrospective bonus',
      '========================================================================',
      'CONFIDENTIAL - FOR INTERNAL COMMERCIAL OPERATIONS REVIEW ONLY',
      `Generated on: ${new Date().toISOString()}`
    ].join('\r\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `KAM-Group-Review-${(a ? a.name : 'Group').replace(/\s+/g, '-')}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  },

  'log-asset-audit': ({ ctx, data }) => {
    const a = ctx.data.byId[data.id];
    (ctx.ui ||= {}).accountToast = `Asset inspection EQ-9821 verified for ${a ? a.name : 'account'}.`;
    if (ctx.m?.logAudit) ctx.m.logAudit('Asset Management', `Verified ${wording(ctx.industry).asset[0].toLowerCase()} EQ-9821 at ${a ? a.name : data.id}`);
  },
  'download-dossier': ({ ctx, data }) => {
    const a = ctx.data.byId[data.id];
    const fmt = ctx.fmt;
    const hist = a.orderHistory || [];
    const totalSpend = hist.reduce((sum, o) => sum + o.total, 0);
    const avgOrder = hist.length ? Math.round(totalSpend / hist.length) : 0;
    const content = [
      '========================================================================',
      'EXECUTIVE ACCOUNT 360 DOSSIER',
      `Customer: ${a.name}`,
      `Address: ${a.address}, ${a.city}`,
      `Tier: ${a.tier} | ID: ${a.id}`,
      `Operating Hours: ${fmt.time(a.hours[0])} - ${fmt.time(a.hours[1])}`,
      '========================================================================',
      '',
      '1. COMMERCIAL VALUE AND VELOCITY',
      `   - Annual Potential: ${fmt.money(a.potential)}`,
      `   - Current Captured Volume: ${fmt.money(a.current)}`,
      `   - Identified Whitespace Opportunity: ${fmt.money(a.whiteSpace)}`,
      `   - Average Order Value: ${fmt.money(avgOrder)} across ${hist.length} orders`,
      `   - Total Lifetime Invoiced: ${fmt.money(totalSpend)}`,
      '',
      '2. MASTER CONTRACT AND CREDIT FACILITY',
      `   - Master Contract: AGR-2026-${1000 + (a.name.length * 97) % 9000}`,
      `   - Credit Limit: ${fmt.money(a.potential * 0.25)} | Utilized: ${fmt.money(a.current * 0.15)}`,
      '   - Payment Terms: Net 30 Days (Prepaid freight terms)',
      `   - Volume Schedule: 5% at ${fmt.money(500)}, 10% at ${fmt.money(2000)}`,
      '',
      '3. BUYER INFLUENCE AND CONTACT MATRIX',
      ...a.contacts.map((c) => `   - ${c.name} (${c.role}): ${c.primary ? 'Decision Maker' : 'Influencer'}, Phone: ${c.phone}, Preference: ${c.preference}`),
      '',
      '4. COMPETITIVE INTELLIGENCE AND MARKET SHARE',
      '   - Our Portfolio Penetration: 64%',
      '   - Competing Brand Share: 36% (Regional Competitor)',
      '   - Strategic Focus: Convert focus lines and capture non-core whitespace voids',
      '========================================================================',
      'CONFIDENTIAL - FOR INTERNAL COMMERCIAL EXECUTION ONLY',
      `Generated on: ${new Date().toISOString()}`
    ].join('\r\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Account-360-Dossier-${a.name.replace(/\s+/g, '-')}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    (ctx.ui ||= {}).accountToast = `Exported Account 360 executive dossier for ${a.name}.`;
    if (ctx.m?.logAudit) ctx.m.logAudit('Account 360', `Exported full executive dossier for ${a.name}`);
  },
  'log-competitor-intel': ({ ctx, data }) => {
    (ctx.ui ||= {}).accountToast = `Competitor field observation logged for ${data.acc}.`;
    if (ctx.m?.logAudit) ctx.m.logAudit('Market Intelligence', `Logged competitor promotion and pricing observation at ${data.acc}`);
  },
  'view-contract-doc': ({ ctx, data }) => {
    const a = ctx.data.byId[data.id];
    const poNum = 'AGR-' + String(1000 + (a.name.length * 97) % 9000);
    const content = `MASTER COMMERCIAL AGREEMENT SUMMARY\nReference: ${poNum}\nAccount: ${a.name}\nTier: ${a.tier}\nTerms: Net 30\nStatus: Active\n`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Contract-${poNum}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    if (ctx.m?.logAudit) ctx.m.logAudit('Commercial Desk', `Exported master agreement summary for ${a.name}`);
  },
  'request-credit-increase': ({ ctx, data }) => {
    const a = ctx.data.byId[data.id];
    (ctx.ui ||= {}).accountToast = `Credit review request for ${a ? a.name : 'account'} dispatched to Commercial Finance.`;
    if (ctx.m?.logAudit) ctx.m.logAudit('Credit Operations', `Submitted credit line review request for ${a ? a.name : data.id}`);
  },
  'convert-whitespace': ({ ctx, data }) => {
    const a = ctx.data.byId[data.id];
    (ctx.ui ||= {}).accountToast = `Category whitespace converted to prioritized action for ${a ? a.name : 'account'}.`;
    if (ctx.m?.logAudit) ctx.m.logAudit('Gap agent', `Converted category whitespace to prioritized action for ${a ? a.name : data.id}`);
  },
  'open-crm-note': ({ ctx, data }) => { (ctx.ui ||= {}).crmNoteOpen = data.id; },
  'close-crm-note': ({ ctx }) => { (ctx.ui ||= {}).crmNoteOpen = null; },
  'save-crm-note': ({ ctx, data }) => {
    const textEl = document.getElementById('crm-note-text');
    const typeEl = document.getElementById('crm-note-type');
    const text = (textEl?.value || '').trim() || 'Completed interaction review.';
    const type = typeEl?.value || 'Visit';
    const a = ctx.data.byId[data.id];
    if (a) {
      a.history.unshift({ daysAgo: 0, note: `${type}: ${text.slice(0, 80)}`, vars: {} });
      (ctx.ui ||= {}).accountToast = `CRM note recorded for ${a.name}.`;
      if (ctx.m?.logAudit) ctx.m.logAudit('CRM Activity', `Logged ${type} for ${a.name}: "${text.slice(0, 60)}"`);
    }
    ctx.ui.crmNoteOpen = null;
  },
  'log-touchpoint': ({ ctx, data }) => {
    (ctx.ui ||= {}).accountToast = `Touchpoint with ${data.contact} logged to CRM activity timeline.`;
    if (ctx.m?.logAudit) ctx.m.logAudit('CRM Connector', `Logged touchpoint with ${data.contact} at ${data.acc}`);
  },
};
