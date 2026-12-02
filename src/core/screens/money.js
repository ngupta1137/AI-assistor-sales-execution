// Money map: what the customer's own two files say, for an owner or manager, before any rep uses the app.
// Every line comes from the file: who has gone quiet, who is due to {order}, who is down, and which
// {offerings} similar {accounts} buy that this one does not. Amounts are estimates, and each says how.
// A snapshot of these flags can be frozen and later checked against the next {orders} export (ledger.js).

import { esc, icon, pill, bar } from '../ui.js';
import { loadSettings, saveSettings, downloadText, csvCell } from '../data/pilot-settings.js';
import { activeImport } from '../data/import-cache.js';
import { loadLedger, saveSnapshot, scoreSnapshot, ledgerCsv, clearLedger } from '../data/ledger.js';
import { rollupOrderCsvs, rollupCsvText } from '../data/order-rollup.js';

const KINDS = [
  { id: 'd-lapsed', label: 'Gone quiet', how: 'No {order} for more than two and a half times its usual gap, and at least 45 days. Amount: one month of its sales over the last year.' },
  { id: 'd-reorder', label: 'Due to {order} again', how: 'Days since the last {order} are past its usual gap (the median of its recent gaps). Amount: the average of its last three {orders}.' },
  { id: 'd-drop', label: 'Buying less', how: '{Orders} in the last 90 days are at least 25% below the 90 days before, with at least four {orders} on file. Amount: a third of the drop, about one month.' },
  { id: 'd-peer', label: '{Offerings} similar {accounts} buy', how: 'At least 40% of {accounts} in the same group buy it and this one has not in the last year. Amount: what a buyer of it spends in a month (median). Up to two per {account}.' },
];

/** All flags in the file, one row per flag. */
export function moneyRows(ctx) {
  return ctx.data.accounts.flatMap((a) => (a.flags || []).map((f) => ({ a, f })));
}

/** Share of {accounts} buying each {offering} in the last year, from the file. */
function uptake(ctx) {
  const by = {};
  for (const a of ctx.data.accounts) for (const p of a.file?.products || []) by[p] = (by[p] || 0) + 1;
  const n = ctx.data.accounts.length;
  return Object.entries(by).map(([name, k]) => ({ name, k, pct: Math.round((k / n) * 100) })).sort((x, y) => y.k - x.k);
}

function rollupCard(ctx) {
  const { t, fmt, ui = {} } = ctx;
  const ru = ui.rollup;
  return `<section class="card" id="order-rollup">
    <h2>${esc(t('Branch {order} roll-up'))}</h2>
    <p class="small muted">${esc(t('Merge downloaded {order} CSV files from multiple {reps} into one file for back-office entry. Everything stays in this browser.'))}</p>
    <label class="file-pick"><span>${esc(t('Choose {rep} {order} CSV files'))}</span><input type="file" multiple accept=".csv,text/csv" data-change="rollup-files" id="rollup-files"></label>
    ${ru ? `<div class="stat-tiles four" style="margin-top:10px">
      <div><b class="tnum">${ru.totalOrders}</b><small>${esc(t('{orders}'))}</small></div>
      <div><b class="tnum">${ru.totalLines}</b><small>${esc(t('lines'))}</small></div>
      <div><b class="tnum">${esc(fmt.moneyShort(ru.totalValue))}</b><small>${esc(t('total'))}</small></div>
      <div><b class="tnum">${ru.approvalsNeeded}</b><small>${esc(t('for approval'))}</small></div>
    </div>
    ${ru.reps.length ? `<ul class="group list" style="margin-top:8px">${ru.reps.map((r) => `<li class="row"><span class="row-main"><b>${esc(r.rep)}</b><small>${esc(t('{o} {orders} · {l} lines', { o: r.orders, l: r.lines }))}${r.approvals ? ` · ${esc(t('{a} need approval', { a: r.approvals }))}` : ''}</small></span><b class="money tnum">${esc(fmt.money(r.total))}</b></li>`).join('')}</ul>` : ''}
    ${ru.warnings.length ? `<ul class="dot-list" style="margin-top:6px">${ru.warnings.map((w) => `<li class="small warn-text">${esc(w)}</li>`).join('')}</ul>` : ''}
    <div class="btn-row" style="margin-top:10px">
      ${ru.rows.length ? `<button class="btn primary sm" data-act="rollup-csv" id="rollup-csv">${icon('note', 16)} ${esc(t('Download merged CSV'))}</button>` : ''}
      <button class="btn text sm" data-act="rollup-clear" id="rollup-clear">${esc(t('Clear'))}</button>
    </div>` : ''}
  </section>`;
}

export function render(ctx) {
  const { t, fmt, data } = ctx;
  if (!data.imported) {
    return `<section class="page-head"><h1>${esc(t('Money map'))}</h1></section>
    <div class="card" id="money-empty"><p>${esc(t('The money map reads your own {accounts} and {orders} files. Load them in Admin, Your data, and it shows who has gone quiet, who is due to {order} again and which {offerings} are missing, with every figure from your file.'))}</p>
    <a class="btn primary" href="#/admin" data-act="open-import">${esc(t('Load your data'))}</a></div>
    ${rollupCard(ctx)}`;
  }
  const S = loadSettings();
  const rows = moneyRows(ctx);
  const total = rows.reduce((s, r) => s + r.f.value, 0);
  const groups = KINDS.map((k) => {
    const list = rows.filter((r) => r.f.defId === k.id).sort((x, y) => y.f.value - x.f.value);
    return { ...k, list, value: list.reduce((s, r) => s + r.f.value, 0), n: new Set(list.map((r) => r.a.id)).size };
  });
  const maxG = Math.max(1, ...groups.map((g) => g.value));
  const up = uptake(ctx).slice(0, 8);
  const held = data.accounts.filter((a) => a.holdout).length;
  const ledger = loadLedger();
  const imp = activeImport(ctx.industry.id, ctx.country.id);
  const scored = ledger.map((s) => ({ s, sc: imp ? scoreSnapshot(s, imp.orders) : null }));
  const ui = ctx.ui || {};

  const row = (r) => `<li class="money-row"><span class="row-main"><b>${esc(r.a.name)}</b><small>${esc(t(r.f.saw, r.f.vars))}${r.a.holdout ? ` · ${esc(t('held back for comparison'))}` : ''}</small></span><b class="money tnum">${esc(fmt.moneyShort(r.f.value))}</b></li>`;

  return `
  <section class="page-head"><span class="eyebrow">${esc(t('From your file, as of {date}', { date: fmt.dateShort(data.imported.asOf) }))}</span>
    <h1>${esc(t('Money map'))}</h1>
    <p class="small muted">${esc(t('{n} {accounts}, {lines} {order} lines. Every line below comes from the file. Amounts are estimates; tap "How this is worked out" under each group.', { n: data.imported.customers, lines: data.imported.orderLines }))}</p></section>

  <section class="goal-card" id="money-total">
    <div class="goal-top"><span class="eyebrow">${esc(t('Estimated money in the file'))}</span>${pill(t('{n} flags', { n: rows.length }), 'info')}</div>
    <div class="stat-row goal-row"><b class="goal-big tnum">${esc(fmt.moneyShort(total))}</b><span class="goal-of">${esc(t('about one month, if every flag turned into an {order}'))}</span></div>
    <p class="small muted">${esc(t('Not a forecast. Many of these {accounts} would {order} anyway. The comparison below is how the pilot tells the difference.'))}</p>
  </section>

  ${groups.map((g) => `<section class="card" id="money-${g.id}" data-group="${g.id}">
    <div class="section-head"><h2>${esc(t(g.label))}</h2><span class="tnum">${esc(t('{n} {accounts}', { n: g.n }))} · <b class="money">${esc(fmt.moneyShort(g.value))}</b></span></div>
    ${bar(g.value, maxG)}
    ${g.list.length ? `<ul class="money-list">${g.list.slice(0, ui.moneyAll === g.id ? 200 : 6).map(row).join('')}</ul>
      ${g.list.length > 6 ? `<button class="btn text sm" data-act="money-all" data-id="${g.id}">${esc(ui.moneyAll === g.id ? t('Show fewer') : t('Show all {n}', { n: g.list.length }))}</button>` : ''}` : `<p class="small muted">${esc(t('None in your file.'))}</p>`}
    <details class="fold"><summary>${esc(t('How this is worked out'))}</summary><p class="small">${esc(t(g.how))}</p></details>
  </section>`).join('')}

  <section class="card" id="money-uptake"><h2>${esc(t('Who buys each {offering}'))}</h2>
    <p class="small muted">${esc(t('Share of your {accounts} with at least one {order} line for it in the last year.'))}</p>
    ${up.map((u) => `<div class="hbar-row"><span>${esc(u.name)}</span><span class="hbar"><span style="width:${u.pct}%"></span></span><b class="tnum">${u.pct}%</b></div>`).join('')}
  </section>

  <section class="card" id="money-ledger"><h2>${esc(t('Did the flags turn into {orders}?'))}</h2>
    <p class="small muted">${esc(t('Save today\'s flags before the pilot starts. When you load the next {orders} export, each saved flag is checked: did that {account} {order} within the window? {Accounts} held back for comparison were flagged but never shown to a {rep}, so the gap between the two groups is the lift.'))}</p>
    <div class="form-grid" id="ledger-form">
      <label>${esc(t('Hold back for comparison (% of {accounts})'))}<input class="input" type="number" min="0" max="50" step="5" id="set-holdout" value="${Number(S.holdoutPct) || 0}" data-change="set-holdout"></label>
      <label>${esc(t('Success bar: lift in points'))}<input class="input" type="number" min="1" max="50" id="set-bar" value="${Number(S.successBar) || 5}" data-change="set-bar"></label>
      <label>${esc(t('Window (days after saving)'))}<input class="input" type="number" min="7" max="90" id="set-window" value="${Number(S.windowDays) || 30}" data-change="set-window"></label>
    </div>
    <p class="small">${held ? esc(t('{n} {accounts} are held back now. They stay off every {rep}\'s day plan.', { n: held })) : esc(t('No {accounts} are held back, so there will be nothing to compare against. Set a share above (10 to 20% is common) before you save.'))}</p>
    <div class="btn-row two">
      <button class="btn primary sm" data-act="ledger-save" id="ledger-save">${icon('check', 16)} ${esc(t('Save today\'s flags'))}</button>
      <button class="btn secondary sm" data-act="money-csv" id="money-csv">${icon('note', 16)} ${esc(t('Download all flags (CSV)'))}</button>
    </div>
    ${ui.ledgerToast ? `<div class="notice good">${icon('check', 16)}<span>${esc(ui.ledgerToast)}</span></div>` : ''}
    ${scored.length ? `<ul class="group" id="ledger-list">${scored.map(({ s, sc }) => `<li class="ledger-row" data-snap="${s.id}"><div class="row-main"><b>${esc(t('Saved {date}, file as of {asof}', { date: fmt.dateShort(new Date(s.savedAt)), asof: fmt.dateShort(new Date(s.asOf)) }))}</b>
      <small>${esc(t('{n} flags · {h}% held back · bar {bar} points · {w}-day window', { n: s.items.length, h: s.holdoutPct || 0, bar: s.successBar, w: s.windowDays }))}</small>
      ${!sc ? `<small class="muted">${esc(t('Waiting for a newer {orders} file. Load it in Admin, Your data; this list stays saved.'))}</small>`
    : `<small>${esc(t('Shown to {reps}: {a} of {b} {ordered} ({ra}). Held back: {c} of {d} ({rc}). Booked from flags shown: {booked}.'.replace('{ordered}', 'ordered'), {
      a: sc.shown.converted, b: sc.shown.n, ra: sc.shown.rate == null ? '-' : `${Math.round(sc.shown.rate * 100)}%`,
      c: sc.held.converted, d: sc.held.n, rc: sc.held.rate == null ? '-' : `${Math.round(sc.held.rate * 100)}%`, booked: fmt.money(Math.round(sc.shown.booked)),
    }))}</small>
      <small>${sc.liftPts == null ? esc(t('No lift yet: one of the groups is empty.')) : esc(t('Lift: {lift} points against a bar of {bar}. {verdict}', { lift: sc.liftPts, bar: s.successBar, verdict: !sc.complete ? t('The window is not over ({d} of {w} days in the file).', { d: sc.daysCovered, w: s.windowDays }) : sc.met ? t('Bar met.') : t('Bar not met.') }))}</small>`}
      </div><button class="btn text sm" data-act="ledger-csv" data-id="${s.id}">${esc(t('CSV'))}</button></li>`).join('')}</ul>
      <button class="btn text sm" data-act="ledger-clear">${esc(t('Delete saved lists'))}</button>` : ''}
  </section>
  ${rollupCard(ctx)}
  <p class="foot-note">${esc(t('Rules on your file, no model. The file stays in this browser.'))}</p>`;
}

export const actions = {
  'money-all': ({ ctx, data }) => { (ctx.ui ||= {}).moneyAll = ctx.ui.moneyAll === data.id ? null : data.id; },
  'money-csv': ({ ctx }) => {
    const head = ['customer_id', 'customer', 'flag', 'what_the_file_shows', 'product', 'estimate', 'held_back'];
    const lines = moneyRows(ctx).map(({ a, f }) => [a.id, a.name, ctx.t(f.type), ctx.t(f.saw, f.vars), f.vars.product || '', Math.round(f.value), a.holdout ? 'yes' : 'no']);
    downloadText(`money-map-${new Date().toISOString().slice(0, 10)}.csv`, [head, ...lines].map((r) => r.map(csvCell).join(',')).join('\n') + '\n');
    return false;
  },
  'set-holdout': ({ el }) => { saveSettings({ holdoutPct: Math.max(0, Math.min(50, Math.round(Number(el?.value) || 0))) }); },
  'set-bar': ({ el }) => { saveSettings({ successBar: Math.max(1, Math.min(50, Math.round(Number(el?.value) || 5))) }); },
  'set-window': ({ el }) => { saveSettings({ windowDays: Math.max(7, Math.min(90, Math.round(Number(el?.value) || 30))) }); },
  'ledger-save': ({ ctx }) => {
    const S = loadSettings();
    const items = moneyRows(ctx).map(({ a, f }) => ({ customerId: a.id, customer: a.name, kind: f.defId, product: f.vars.product || '', estimate: f.value, holdout: !!a.holdout }));
    const { ok } = saveSnapshot({ asOf: ctx.data.imported.asOf, importId: ctx.data.seedKey, items, holdoutPct: Number(S.holdoutPct) || 0, successBar: Number(S.successBar) || 5, windowDays: Number(S.windowDays) || 30 });
    (ctx.ui ||= {}).ledgerToast = ok ? ctx.t('Saved {n} flags with today\'s date. They cannot be edited.', { n: items.length }) : ctx.t('This browser would not save the list. Download the CSV instead.');
    ctx.m.logAudit(ctx.data.admin?.name || 'Admin', ctx.t('Saved {n} flags for the suggested against ordered check', { n: items.length }));
  },
  'ledger-csv': ({ ctx, data }) => {
    const s = loadLedger().find((x) => x.id === data.id);
    if (!s) return false;
    const imp = activeImport(ctx.industry.id, ctx.country.id);
    downloadText(`flags-${s.id}.csv`, ledgerCsv(s, imp ? scoreSnapshot(s, imp.orders) : null));
    return false;
  },
  'ledger-clear': ({ ctx }) => { clearLedger(); (ctx.ui ||= {}).ledgerToast = ctx.t('Saved lists deleted.'); },
  'rollup-files': ({ ctx, el, api }) => {
    const files = Array.from(el?.files || []);
    if (!files.length) return false;
    Promise.all(files.map((f) => f.text().then((text) => ({ name: f.name, text })))).then((loaded) => {
      (ctx.ui ||= {}).rollup = rollupOrderCsvs(loaded);
      api.render();
    });
    return false;
  },
  'rollup-csv': ({ ctx }) => {
    const ru = ctx.ui?.rollup;
    if (!ru?.rows?.length) return false;
    downloadText(`branch-orders-rollup-${new Date().toISOString().slice(0, 10)}.csv`, rollupCsvText(ru));
    ctx.m.logAudit(ctx.data.admin?.name || ctx.data.manager?.name || 'Supervisor', ctx.t('Exported consolidated {order} roll-up ({n} lines)', { n: ru.totalLines }));
    return false;
  },
  'rollup-clear': ({ ctx }) => { if (ctx.ui) ctx.ui.rollup = null; },
};
