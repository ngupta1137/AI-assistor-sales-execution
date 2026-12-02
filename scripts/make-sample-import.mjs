// Writes two FICTIONAL export files that look like a building materials distributor's ERP export,
// for demos and tests of "Your data". All names, phones and figures are made up.
// Usage: node scripts/make-sample-import.mjs  ->  samples/fictional-building-us-customers.csv, ...-orders.csv

import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/core/rng.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rng = createRng('sample-import|building|US|v1');
const N = Number(process.env.N || 150);
const ASOF = new Date(2026, 10, 27);

const firstParts = ['Lakeside', 'Northgate', 'Prairie', 'Riverbend', 'Westfield', 'Oak Park', 'Harbor', 'Midway', 'Elmhurst', 'Canal Street', 'Granite', 'Summit', 'Cedar', 'Union', 'Bluebird'];
const kinds = [
  ['Channel A', 'Paint & Supply'], ['Channel A', 'Hardware'], ['Channel A', 'Decor Centre'],
  ['Channel B', 'Painting Co'], ['Channel B', 'Renovations'],
  ['Channel C', 'Developments'], ['Channel C', 'Facilities'],
];
const buyers = ['Alex Moreno', 'Sam Okafor', 'Jordan Lee', 'Taylor Brooks', 'Casey Patel', 'Riley Chen', 'Morgan Diaz', 'Jamie Novak', 'Drew Walsh', 'Avery Kim'];
const products = [
  ['Lustrex Interior Emulsion 20 l', 68], ['Stormveil Exterior Emulsion 20 l', 96], ['Basecoat Pro Primer 20 l', 42],
  ['Glossmere Enamel 4 l', 31], ['Smoothwall Wall Putty 40 kg', 18], ['Dampshield Waterproofing 20 kg', 74],
  ['Lustrex Silk Luxury 10 l', 88], ['Grainwell Wood Finish 4 l', 39], ['Fixmate Tile Adhesive 20 kg', 12],
];
const pad = (n) => String(n).padStart(2, '0');
const us = (d) => `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`;
const q = (s) => (/[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

const cust = ['CustomerNo,CustomerName,Channel,Street,City,Latitude,Longitude,OpenTime,CloseTime,Buyer,Phone'];
const ord = ['SoldTo,InvoiceNo,InvoiceDate,Material,Qty,NetValue'];
let inv = 50000;
for (let i = 1; i <= N; i++) {
  const [channel, suffix] = rng.pick(kinds);
  const name = `${rng.pick(firstParts)} ${suffix} ${i}`;
  const id = `CU${String(10000 + i)}`;
  const lat = (41.88 + rng.float(-0.18, 0.18)).toFixed(5);
  const lng = (-87.68 + rng.float(-0.2, 0.15)).toFixed(5);
  const open = channel === 'Channel A' ? '07:00' : '08:00';
  const close = channel === 'Channel A' ? '17:30' : '16:30';
  const noGeo = rng.chance ? rng.chance(0.06) : rng.float(0, 1) < 0.06;
  cust.push([id, q(name), channel, `${rng.int(100, 9800)} W ${rng.pick(['Madison', 'Lake', 'Archer', 'Irving Park', 'Cermak', 'Belmont'])} St`, 'Chicago', noGeo ? '' : lat, noGeo ? '' : lng, open, close, rng.pick(buyers), `+1 312 555 ${String(rng.int(100, 999)).padStart(4, '0')}`].join(','));
  const scale = channel === 'Channel C' ? 3.2 : channel === 'Channel A' ? 1.6 : 0.6;
  const everyDays = rng.int(9, 40);
  const lapsed = rng.float(0, 1) < 0.12;
  for (let d = 365; d > (lapsed ? rng.int(60, 120) : 0); d -= everyDays + rng.int(-3, 3)) {
    const date = new Date(ASOF.getTime() - d * 86400000);
    inv++;
    const lines = rng.int(1, 4);
    const picks = rng.shuffle(products.slice()).slice(0, lines);
    for (const [prod, price] of picks) {
      const qty = Math.max(1, Math.round(rng.int(2, 18) * scale));
      ord.push([id, `INV${inv}`, us(date), q(prod), qty, (qty * price * rng.float(0.9, 1.05)).toFixed(2)].join(','));
    }
  }
}
await mkdir(path.join(root, 'samples'), { recursive: true });
await writeFile(path.join(root, 'samples', 'fictional-building-us-customers.csv'), cust.join('\n') + '\n');
await writeFile(path.join(root, 'samples', 'fictional-building-us-orders.csv'), ord.join('\n') + '\n');
console.log(`Wrote ${N} customers and ${ord.length - 1} order lines (fictional).`);
