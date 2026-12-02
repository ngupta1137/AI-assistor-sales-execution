// Sample & Material Disbursement Log: captures lot/batch number, expiry date, quantity,
// and contact acknowledgment on this device, with CSV export.
// Honest record: logged on this device for reconciliation; does not query external registries.

import { esc, icon, pill } from '../ui.js';
import { repState } from '../rep/insights.js';
import { downloadText, csvCell } from '../data/pilot-settings.js';

function logsOf(ctx) {
  return (repState(ctx).sampleLogs ||= []);
}

export function render(ctx, [accountId]) {
  const { t, data, industry, fmt } = ctx;
  const a = data.byId[accountId] || data.byId[data.planned?.[0]?.accountId] || data.accounts[0];
  const catalog = (data.catalogOfferings || industry.offerings || []);
  const samples = catalog.filter((o) => ['sample', 'demo', 'material', 'training'].includes(o.kind) || o.status === 'new');
  const pool = samples.length ? samples : catalog;
  const maxRule = (industry.orderRules || []).find((r) => r.kind === 'lineMax');
  const maxUnits = maxRule ? maxRule.max : 6;
  const form = ((ctx.ui ||= {}).sampleForm ||= {
    _routeAcc: accountId || '',
    accountId: a.id,
    offeringId: pool[0]?.id || '',
    lot: 'LOT-2026-A1',
    expiry: '2028-06-30',
    qty: 1,
    confirmed: false,
  });
  if (accountId && data.byId[accountId] && form._routeAcc !== accountId) {
    form._routeAcc = accountId;
    form.accountId = accountId;
  }
  const entries = logsOf(ctx);
  const accEntries = entries.filter((e) => e.accountId === form.accountId);
  const usedUnits = accEntries.reduce((s, e) => s + e.qty, 0);
  const overQuota = usedUnits + Number(form.qty || 0) > maxUnits;

  return `
  <a class="back" href="#/today">${icon('back', 18)} ${esc(t('Today'))}</a>
  <section class="page-head">
    <span class="eyebrow">${esc(t('Compliance and material tracking'))}</span>
    <h1>${esc(t('Sample disbursement log'))}</h1>
    <p class="head-meta">${esc(t('Record batch/lot, expiry and contact acknowledgment.'))}</p>
  </section>

  ${ctx.ui?.sampleToast ? `<div class="notice good">${icon('check', 16)}<span>${esc(ctx.ui.sampleToast)}</span></div>` : ''}

  <section class="card" id="sample-form">
    <div class="section-head">
      <h2>${esc(t('Log material drop'))}</h2>
      ${pill(t('Quota: {u}/{m} used', { u: usedUnits, m: maxUnits }), overQuota ? 'bad' : 'info')}
    </div>
    <div class="form-grid">
      <label>${esc(t('{Account}'))}
        <select class="input" id="smp-account" data-change="sample-field" data-key="accountId">
          ${data.accounts.slice(0, 30).map((x) => `<option value="${esc(x.id)}"${form.accountId === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}
        </select>
      </label>
      <label>${esc(t('{Offering}'))}
        <select class="input" id="smp-offering" data-change="sample-field" data-key="offeringId">
          ${pool.map((o) => `<option value="${esc(o.id)}"${form.offeringId === o.id ? ' selected' : ''}>${esc(t(o.name))}</option>`).join('')}
        </select>
      </label>
      <label>${esc(t('Batch / Lot number'))}<input class="input" type="text" id="smp-lot" value="${esc(form.lot)}" data-change="sample-field" data-key="lot" placeholder="LOT-2026-A1"></label>
      <label>${esc(t('Expiration date'))}<input class="input" type="date" id="smp-expiry" value="${esc(form.expiry)}" data-change="sample-field" data-key="expiry"></label>
      <label>${esc(t('Quantity'))}<input class="input" type="number" min="1" max="${maxUnits}" id="smp-qty" value="${Number(form.qty) || 1}" data-change="sample-field" data-key="qty"></label>
    </div>
    <label class="tap-check" style="margin-top:8px">
      <input type="checkbox" id="smp-confirm" data-change="sample-confirm"${form.confirmed ? ' checked' : ''}>
      <span><b>${esc(t('{Contact} confirmed receipt on site'))}</b><small>${esc(t('Required before logging. Recorded with timestamp in your activity log.'))}</small></span>
    </label>
    ${overQuota ? `<p class="small bad-text" style="margin-top:6px">${esc(t('Exceeds per-{account} limit of {m} units.', { m: maxUnits }))}</p>` : ''}
    <button class="btn primary block" style="margin-top:10px" data-act="sample-save" id="sample-save"${!form.confirmed || overQuota ? ' disabled' : ''}>${icon('check', 16)} ${esc(t('Save sample entry'))}</button>
  </section>

  <section class="card" id="sample-history">
    <div class="section-head"><h2>${esc(t('Logged this session'))}</h2><span class="badge tnum">${entries.length}</span></div>
    ${entries.length ? `<ul class="group list">${entries.map((e) => `<li class="row">
      <span class="row-main"><b>${esc(e.accountName)} · ${esc(e.offeringName)}</b><small>${esc(e.lot)} · exp ${esc(e.expiry)} · ${esc(fmt.time(e.at))}</small></span>
      <span class="badge tnum">${e.qty}</span>
    </li>`).join('')}</ul>
    <div class="btn-row" style="margin-top:10px"><button class="btn secondary sm" data-act="sample-csv" id="sample-csv">${icon('note', 16)} ${esc(t('Download log (CSV)'))}</button></div>`
    : `<p class="small muted">${esc(t('No sample drops logged yet in this session.'))}</p>`}
  </section>
  <p class="foot-note">${esc(t('Logged on this device for reconciliation. External compliance registries are not queried from this browser.'))}</p>`;
}

export const actions = {
  'sample-field': ({ ctx, el, data }) => {
    const f = ((ctx.ui ||= {}).sampleForm ||= { lot: 'LOT-2026-A1', expiry: '2028-06-30', qty: 1, confirmed: false });
    f[data.key] = data.key === 'qty' ? Math.max(1, Number(el.value) || 1) : el.value;
    ctx.ui.sampleToast = '';
  },
  'sample-confirm': ({ ctx, el }) => {
    const f = ((ctx.ui ||= {}).sampleForm ||= { lot: 'LOT-2026-A1', expiry: '2028-06-30', qty: 1, confirmed: false });
    f.confirmed = !!el.checked;
  },
  'sample-save': ({ ctx }) => {
    const f = ctx.ui?.sampleForm || {};
    const acc = ctx.data.byId[f.accountId] || ctx.data.accounts[0];
    const catalog = ctx.data.catalogOfferings || ctx.industry.offerings || [];
    const off = catalog.find((o) => o.id === f.offeringId) || catalog[0];
    if (!acc || !off || !f.confirmed) return;
    const entry = {
      id: `SMP-${Date.now().toString(36)}`,
      at: new Date().toISOString(),
      rep: ctx.data.rep.name,
      accountId: acc.id,
      accountName: acc.name,
      offeringId: off.id,
      offeringName: ctx.t(off.name),
      lot: String(f.lot || '').trim() || 'UNSPECIFIED',
      expiry: String(f.expiry || '').trim() || '-',
      qty: Number(f.qty) || 1,
    };
    logsOf(ctx).unshift(entry);
    ctx.m.logAudit(ctx.data.rep.name, ctx.t('Logged sample drop: {qty}x {item} ({lot}) at {acc}', { qty: entry.qty, item: entry.offeringName, lot: entry.lot, acc: entry.accountName }));
    ctx.ui.sampleForm = { ...f, confirmed: false, qty: 1 };
    ctx.ui.sampleToast = ctx.t('Sample entry saved on this device.');
  },
  'sample-csv': ({ ctx }) => {
    const entries = logsOf(ctx);
    const head = ['logged_at', 'rep', 'account_id', 'account', 'offering', 'lot', 'expiry', 'qty'];
    const lines = entries.map((e) => [e.at, e.rep, e.accountId, e.accountName, e.offeringName, e.lot, e.expiry, e.qty]);
    downloadText(`sample-log-${new Date().toISOString().slice(0, 10)}.csv`, [head, ...lines].map((r) => r.map(csvCell).join(',')).join('\n') + '\n');
    return false;
  },
};
