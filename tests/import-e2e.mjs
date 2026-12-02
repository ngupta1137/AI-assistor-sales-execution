// Browser check for "Your data": an admin loads the fictional sample export, Today shows those
// customers, decisions and data survive a reload, and the app goes back to sample data cleanly.
// Run: node tests/import-e2e.mjs (part of npm run test:e2e). Needs docs/index.html (npm run build).

import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = pathToFileURL(path.join(root, 'docs', 'index.html')).href;
const C = path.join(root, 'samples', 'fictional-building-us-customers.csv');
const O = path.join(root, 'samples', 'fictional-building-us-orders.csv');
const failures = [];
let checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) failures.push(msg); };

const browser = await chromium.launch().catch(() => (existsSync('/opt/pw-browsers/chromium') ? chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }) : Promise.reject(new Error('No Chromium'))));
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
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
  await page.waitForSelector('[data-screen="today"]');
  ok(/150 customers/.test(await page.innerText('#import-band')), 'band shows the import');
  const names = await page.$$eval('.acc-row .row-main b', (e) => e.map((x) => x.textContent));
  ok(names.length >= 4 && names.every((n) => /\d+$/.test(n)), `Today lists the file's customers: ${names.slice(0, 3).join(', ')}`);
  ok(!/leaves at/.test(await page.innerText('#heads-up').catch(() => '')), 'no invented contact hours for imported customers');
  const id = await page.$eval('.acc-row', (a) => a.dataset.account);
  ok(/^CU\d+$/.test(id), 'account ids come from the file');
  await go(`#/stop/${id}`);
  await page.waitForSelector('[data-screen="stop"]');
  const stop = await page.innerText('#screen');
  ok(!/What's bugging/.test(stop), 'imported stop does not state pains as facts');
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
