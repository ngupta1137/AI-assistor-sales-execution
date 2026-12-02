// Browser check for "Your data": an admin loads the fictional sample export, Today shows those
// customers, decisions and data survive a reload, and the app goes back to sample data cleanly.
// Run: node tests/import-e2e.mjs (part of npm run test:e2e). Needs docs/index.html (npm run build).

import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = pathToFileURL(path.join(root, 'docs', 'index.html')).href;
const C = path.join(root, 'samples', 'fictional-building-us-customers.csv');
const O = path.join(root, 'samples', 'fictional-building-us-orders.csv');
const failures = [];
let checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) failures.push(msg); };

const browser = await chromium.launch().catch(() => (existsSync('/opt/pw-browsers/chromium') ? chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }) : Promise.reject(new Error('No Chromium'))));
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const go = (h) => page.evaluate((x) => { location.hash = x; }, h);

try {
  await page.goto(`${BASE}?industry=building&country=US&persona=admin#/admin`);
  await page.waitForSelector('[data-screen="admin"]');
  await page.click('[data-act="admin-tab"][data-tab="data"]');
  ok(/Using sample data/.test(await page.innerText('#import-status')), 'starts on sample data');
  ok(await page.isDisabled('#import-check'), 'check waits for both files');
  ok(/stay in this browser/i.test(await page.innerText('#import-files')), 'privacy line shown');
  await page.setInputFiles('#import-customers', C);
  await page.waitForFunction(() => /Chosen:/.test(document.querySelector('#import-files')?.innerText || ''));
  await page.setInputFiles('#import-orders', O);
  await page.waitForFunction(() => !document.querySelector('#import-check')?.disabled);
  await page.click('#import-check');
  await page.waitForSelector('#import-report');
  const report = await page.innerText('#import-report');
  ok(/Ready to load/.test(report) && /150/.test(report), 'report shows ready with 150 customers');
  await page.click('#import-apply');
  // An admin lands on the money map: every flag from the file, with how it is worked out.
  await page.waitForSelector('[data-screen="money"]');
  const money = await page.innerText('#screen');
  ok(/Gone quiet|Due to order again|Buying less/.test(money) && /How this is worked out/.test(money), 'money map shows file-based groups');
  ok(!(await page.$('#as-launcher')), 'no sample-scenario assistant on real data');
  await page.fill('#set-holdout', '20'); await page.dispatchEvent('#set-holdout', 'change');
  await page.waitForFunction(() => /held back now/.test(document.querySelector('#money-ledger')?.innerText || ''));
  await page.click('#ledger-save');
  await page.waitForSelector('#ledger-list');
  ok(/Waiting for a newer orders file/.test(await page.innerText('#ledger-list')), 'saved flags wait for the next export');
  await go('#/today');
  await page.waitForSelector('[data-screen="today"]');
  ok(/150 customers/.test(await page.innerText('#import-band')), 'band shows the import');
  ok(!/sample data/i.test(await page.innerText('#goal')), 'goal card names the file, not sample data');
  const names = await page.$$eval('.acc-row .row-main b', (e) => e.map((x) => x.textContent));
  ok(names.length >= 4 && names.every((n) => /\d+$/.test(n)), `Today lists the file's customers: ${names.slice(0, 3).join(', ')}`);
  ok(!/leaves at/.test(await page.innerText('#heads-up').catch(() => '')), 'no invented contact hours for imported customers');
  const id = await page.$eval('.acc-row', (a) => a.dataset.account);
  ok(/^CU\d+$/.test(id), 'account ids come from the file');
  await go(`#/stop/${id}`);
  await page.waitForSelector('[data-screen="stop"]');
  const stop = await page.innerText('#screen');
  ok(!/What's bugging/.test(stop) && /What your file shows/.test(stop), 'imported stop shows what the file shows, not pains');
  ok(!/Project manager|Dealer owner|Contractor ·/.test(stop), 'no invented contact role');
  await go(`#/order/${id}`);
  await page.waitForSelector('#submit-order');
  const orderText = await page.innerText('#screen');
  ok(!/Tier 2|verified|Modern Trade|DSD|ERP gateway|14:00/i.test(orderText), 'order screen has no fixed checks or jargon');
  ok(/paid on recent orders in your file/.test(orderText), 'order prices are from the file');
  await page.click('#submit-order');
  await page.waitForSelector('#order-status');
  ok(/not in your ERP yet/.test(await page.innerText('#order-status')) && !!(await page.$('#order-email')) && !!(await page.$('#order-csv')) && !!(await page.$('#order-copy')), 'submitted order says where it goes and offers email, file and share');
  await go(`#/wrap/${id}`);
  await page.waitForSelector('[data-screen="wrap"]');
  ok(!!(await page.$('#wrap-order-email')) && !!(await page.$('#wrap-order-csv')) && !!(await page.$('#wrap-order-copy')), 'wrap screen also offers direct email, CSV and copy hand-off after send');
  await go(`#/visit/${id}`);
  await page.waitForSelector('[data-screen="visit"]');
  const yes = await page.$('[data-act="task-yes"]');
  if (yes) await yes.click();
  const agreed = (await page.innerText('#screen')).match(/Agreed so far\s*(\S+)/)?.[1];
  await page.reload();
  await page.waitForSelector('#import-band');
  await go(`#/visit/${id}`);
  await page.waitForSelector('[data-screen="visit"]');
  const agreedAfter = (await page.innerText('#screen')).match(/Agreed so far\s*(\S+)/)?.[1];
  ok(agreed && agreed === agreedAfter, `decision survives reload (${agreed} vs ${agreedAfter})`);
  await go('#/admin');
  await page.waitForSelector('[data-screen="admin"]');
  if (!(await page.$('#import-clear'))) await page.click('[data-act="admin-tab"][data-tab="data"]');
  // Second phone: the team file puts the same customers on it.
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#team-file-download')]);
  const teamPath = path.join(os.tmpdir(), `team-${Date.now()}.json`);
  await dl.saveAs(teamPath);
  const ctxB = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const pb = await ctxB.newPage();
  pb.on('pageerror', (e) => errors.push(`phone B: ${e.message}`));
  await pb.goto(`${BASE}?industry=building&country=US&persona=rep#/more`);
  await pb.waitForSelector('#team-file');
  await pb.setInputFiles('#team-file', teamPath);
  await pb.waitForSelector('[data-screen="today"]');
  ok(/150 customers/.test(await pb.innerText('#import-band')) && (await pb.$eval('.acc-row', (a) => a.dataset.account)) === id, 'team file gives a second phone the same customers and day');
  await ctxB.close();
  await page.click('#import-clear');
  await go('#/today');
  await page.waitForSelector('[data-screen="today"]');
  ok(!(await page.$('#import-band')), 'back to sample data removes the band');
  ok(/^A\d+$/.test(await page.$eval('.acc-row', (a) => a.dataset.account)), 'sample ids return');
} catch (e) {
  failures.push(`flow: ${e.message.split('\n')[0]}`);
} finally {
  ok(!errors.length, `no page errors: ${errors.slice(0, 2).join(' | ')}`);
  await browser.close();
}

if (failures.length) {
  console.error(`Import e2e: ${failures.length} failures (${checks} checks)`);
  for (const f of failures) console.error('  x ' + f);
  process.exit(1);
}
console.log(`Import e2e: ${checks} passed`);
