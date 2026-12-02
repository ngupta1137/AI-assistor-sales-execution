// Unit checks for "Your data": CSV parsing, column matching, value parsing, validation and the
// real-data territory. No browser. Run: node tests/import-unit.mjs (also part of npm run test:static)

import { readFileSync } from 'node:fs';
import { parseCSV, matchColumns, parseNumber, parseDate, parseClock, normaliseImport, TEMPLATES } from '../src/core/data/import.js';
import { generate } from '../src/data/generate.js';
import { INDUSTRIES, COUNTRIES } from '../src/packs/index.js';
import { createFormat } from '../src/core/format.js';

const failures = [];
let checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) failures.push(msg); };

// CSV parser
const p1 = parseCSV('﻿id,name,note\r\n1,"Smith, J","said ""hi"""\r\n\r\n2,Lee,\n');
ok(p1.headers.join('|') === 'id|name|note', 'BOM and headers');
ok(p1.rows.length === 2 && p1.rows[0][1] === 'Smith, J' && p1.rows[0][2] === 'said "hi"', 'quotes and escaped quotes');
ok(parseCSV('a;b\n1;2\n').delimiter === ';' && parseCSV('a\tb\n1\t2\n').delimiter === '\t', 'delimiter sniffing');
ok(parseCSV('a,b\n"line1\nline2",x\n').rows[0][0] === 'line1\nline2', 'newline inside quotes');

// Column aliases
const cm = matchColumns('customers', ['CustomerNo', 'Customer Name', 'Latitude', 'Longitude']);
ok(cm.map.customer_id === 0 && cm.map.name === 1 && cm.map.lat === 2 && cm.missing.length === 0, 'customer aliases');
const om = matchColumns('orders', ['SoldTo', 'InvoiceDate', 'NetValue', 'Material']);
ok(om.missing.length === 0 && om.map.product === 3, 'order aliases');
ok(matchColumns('orders', ['SoldTo', 'Qty']).missing.join() === 'date,value', 'missing required reported');

// Values
ok(parseNumber('$1,234.50') === 1234.5 && parseNumber('1.234,50') === 1234.5 && parseNumber('(250)') === -250 && parseNumber('') === null, 'numbers');
ok(+parseDate('2026-11-12') === +new Date(2026, 10, 12), 'ISO date');
ok(+parseDate('11/12/2026') === +new Date(2026, 10, 12), 'US date');
ok(+parseDate('11/12/2026', { dayFirst: true }) === +new Date(2026, 11, 11), 'day-first date');
ok(+parseDate('25/12/2026') === +new Date(2026, 11, 25), 'unambiguous day-first');
ok(+parseDate('12.11.2026') === +new Date(2026, 10, 12), 'EU dotted date');
ok(parseDate('2026-02-30') === null && parseDate('soon') === null, 'invalid dates rejected');
ok(parseClock('07:30') === 450 && parseClock('5:15 pm') === 1035 && parseClock('1730') === 1050 && parseClock('25:00') === null, 'clock times');

// Validation: the templates alone are too small to plan a day, and say so
const tiny = normaliseImport(TEMPLATES.customers, TEMPLATES.orders);
ok(!tiny.ok && tiny.report.errors.some((e) => /6 customers/.test(e)), 'too few customers is an error');
const broken = normaliseImport('foo,bar\n1,2\n', 'x\n1\n');
ok(!broken.ok && broken.report.errors.length >= 2, 'missing columns are errors, no throw');

// Fictional sample files (scripts/make-sample-import.mjs)
const C = readFileSync(new URL('../samples/fictional-building-us-customers.csv', import.meta.url), 'utf8');
const O = readFileSync(new URL('../samples/fictional-building-us-orders.csv', import.meta.url), 'utf8');
const t0 = Date.now();
const n = normaliseImport(C, O);
const ms = Date.now() - t0;
ok(n.ok, `sample import should pass: ${n.report.errors.join('; ')}`);
ok(n.report.stats.customers === 150 && n.report.stats.orderLines > 5000, 'sample counts');
ok(ms < 1500, `normalise took ${ms} ms`);

// Real-data territory across packs and countries: never throws, uses the customer's own names and ids
for (const [ind, ctry] of [['building', 'US'], ['pharma', 'IN'], ['agri', 'BR'], ['finserv', 'AE'], ['cpg', 'DE']]) {
  const industry = INDUSTRIES.find((x) => x.id === ind);
  const country = COUNTRIES.find((x) => x.id === ctry);
  let d;
  try { d = generate(industry, country, { fmt: createFormat(country), imported: { ...n, id: 'unit' } }); } catch (e) { failures.push(`${ind}x${ctry}: generate threw ${e.message}`); continue; }
  ok(d.accounts.length === 150 && d.accounts.every((a) => a.fromImport && /^CU\d+$/.test(a.id)), `${ind}x${ctry}: accounts come from the file`);
  ok(d.planned.length >= 4 && d.planned.length <= 8, `${ind}x${ctry}: a day plan of 4 to 8 stops (got ${d.planned.length})`);
  ok(d.accounts.every((a) => a.potential >= a.current && a.whiteSpace >= 0), `${ind}x${ctry}: potential never below current`);
  ok(d.accounts.every((a) => ['A', 'B', 'C'].includes(a.tier)), `${ind}x${ctry}: tiers`);
  // Every suggestion on real data comes from the file (data actions), never from the pack's playbook.
  ok(d.planned.every((p) => p.actions.every((x) => /^d-/.test(x.defId) && x.fromData)), `${ind}x${ctry}: actions come from the file`);
  ok(d.accounts.every((a) => Object.keys(a.kpis).length === 0), `${ind}x${ctry}: no invented KPIs`);
  ok(d.imported && d.imported.customers === 150, `${ind}x${ctry}: import meta`);
}
const b = generate(INDUSTRIES.find((x) => x.id === 'building'), COUNTRIES.find((x) => x.id === 'US'), { fmt: createFormat(COUNTRIES.find((x) => x.id === 'US')), imported: { ...n, id: 'unit' } });
ok(b.accounts.filter((a) => a.importedLines.length).length > 100, 'building: products in the file match the catalogue');
ok(b.planned.some((p) => p.order.some((l) => /last three/.test(l.reason))), 'building: order drafts use the customer\'s own products');
// Sample data is unchanged when nothing is imported
const s1 = generate(INDUSTRIES.find((x) => x.id === 'building'), COUNTRIES.find((x) => x.id === 'US'), { fmt: createFormat(COUNTRIES.find((x) => x.id === 'US')) });
ok(s1.accounts[0].id === 'A01' && !s1.imported, 'sample path unchanged');

// Custom unmatched ERP products + optional products catalog + rep territory filter
const custRepCsv = 'customer_id,name,rep\n' + Array.from({ length: 8 }, (_, i) => `R${i + 1},Beta Account ${i + 1},${i < 4 ? 'Sam Lee' : 'Priya Nair'}`).join('\n') + '\n';
const ordCustomCsv = 'customer_id,order_id,date,product,quantity,value\n'
  + 'R1,O1,2026-10-01,Custom Solvent 50L,4,800\nR1,O2,2026-11-01,Custom Solvent 50L,6,1200\n'
  + 'R2,O3,2026-11-02,Custom Solvent 50L,5,1000\nR5,O4,2026-11-03,Custom Roller 9in,10,200\n';
const prodCsv = 'product_id,name,category,unit,price\nCAT99,Custom Roller 9in,Tools,piece,22.5\n';
const customImp = normaliseImport(custRepCsv, ordCustomCsv, { productsText: prodCsv });
ok(customImp.ok && customImp.products.length === 1 && customImp.report.stats.reps === 2, 'custom catalog and multi-rep import parses cleanly');
const custAll = generate(INDUSTRIES.find((x) => x.id === 'building'), COUNTRIES.find((x) => x.id === 'US'), { fmt: createFormat(COUNTRIES.find((x) => x.id === 'US')), imported: { ...customImp, id: 'custom' } });
ok(custAll.catalogOfferings.some((o) => o.name === 'Custom Solvent 50L' && o.fromFile), 'unmatched product in orders CSV auto-added to catalogOfferings');
ok(custAll.byId.R1.importedLines.some((l) => Math.abs(l.filePrice - 200) < 0.01), 'unmatched product builds order draft line with file price');
const custFiltered = generate(INDUSTRIES.find((x) => x.id === 'building'), COUNTRIES.find((x) => x.id === 'US'), { fmt: createFormat(COUNTRIES.find((x) => x.id === 'US')), imported: { ...customImp, id: 'custom-f' }, pilot: { repFilter: 'Sam Lee' } });
ok(custFiltered.accounts.length === 4 && custFiltered.accounts.every((a) => a.repName === 'Sam Lee'), 'repFilter isolates selected rep territory');

if (failures.length) {
  console.error(`Import unit checks: ${failures.length} failures (${checks} checks)`);
  for (const f of failures) console.error('  x ' + f);
  process.exit(1);
}
console.log(`Import unit checks: ${checks} passed`);
