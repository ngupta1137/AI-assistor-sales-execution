// Per-account next-order value & 30-day run-rate forecasting model.
// Transparent, inspectable calculation driven strictly by order history, momentum, cadence,
// and queued/open gap suggestions. Shows estimate + range + exact method (never claimed as measured).

import { signals } from '../execution/model.js';
import { fileTrend } from './insights.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Computes next predicted order value, low/high band, 30-day run-rate, and transparent drivers.
 * Works across all 21 industries on both imported CSV data and sample territory data.
 */
export function forecastAccount(ctx, a) {
  const { fmt, m } = ctx;
  const imp = !!a.fromImport;
  const hist = (a.orderHistory || []).filter((o) => !o.none && Number(o.total) > 0);

  // 1. Recency-weighted baseline from recent order values (newest orders carry higher weight).
  const weights = [0.5, 0.3, 0.2];
  let baseValue = 0;
  if (hist.length >= 2) {
    let wSum = 0;
    let weighted = 0;
    hist.slice(0, 3).forEach((o, i) => {
      const w = weights[i] ?? 0.15;
      weighted += Number(o.total) * w;
      wSum += w;
    });
    baseValue = weighted / wSum;
  } else if (hist.length === 1) {
    baseValue = Number(hist[0].total);
  } else if (a.file?.avgRecent > 0) {
    baseValue = a.file.avgRecent;
  } else {
    baseValue = Math.max(50, Math.round((a.current || 1200) / 12));
  }

  // 2. Smooth momentum adjustment from 90-day trend (file) or 3-order trend (sample).
  const rawTrend = imp ? (fileTrend(a) ?? 0) : (signals(ctx)[a.id]?.trend ?? 0);
  const trendPct = clamp(rawTrend, -25, 25);
  const momentumFactor = 1 + (trendPct / 100) * 0.5;
  baseValue = Math.max(0, Math.round(baseValue * momentumFactor));

  // 3. Open opportunity upside from planned route suggestions (excluding items marked not_done).
  const openGaps = (m.actionsOf?.(a.id) || []).filter((x) => m.outcome?.(x.id)?.status !== 'not_done');
  const rawUpside = openGaps.reduce((s, x) => s + (Number(x.value) || 0), 0);
  // Expect a practical share of open gap value rather than assuming 100% conversion on one stop.
  const actionUpside = Math.round(rawUpside * 0.5);

  const st = m.orderState?.(a.id);
  const liveDraftLines = (m.orderLines?.(a.id) || []).filter((l) => l.qty > 0);
  const draftTotal = liveDraftLines.reduce((s, l) => s + (Number(l.total) || 0), 0);

  // Total predicted value for the next order (uses live draft if rep already built/submitted an order today).
  const nextValue = st?.submitted && draftTotal > 0 ? Math.round(draftTotal) : Math.round(baseValue + actionUpside);

  // 4. Confidence & variance range from order count and dispersion (coefficient of variation).
  let spread = 0.25;
  let confidence = 'Low';
  let tone = 'warn';
  if (hist.length >= 3) {
    const vals = hist.slice(0, 3).map((o) => Number(o.total));
    const mean = vals.reduce((s, v) => s + v, 0) / vals.length;
    const sd = Math.sqrt(vals.reduce((s, v) => s + (v - mean) ** 2, 0) / vals.length);
    const cv = mean > 0 ? sd / mean : 0.4;
    if (cv <= 0.2 && (!imp || (a.file?.orderCount || 0) >= 6)) {
      spread = 0.12;
      confidence = 'High';
      tone = 'good';
    } else {
      spread = 0.18;
      confidence = 'Medium';
      tone = 'info';
    }
  } else if (hist.length === 2) {
    spread = 0.2;
    confidence = 'Medium';
    tone = 'info';
  }

  const lowValue = Math.max(0, Math.round(nextValue * (1 - spread)));
  const highValue = Math.max(nextValue, Math.round(nextValue * (1 + spread)));

  // 5. Expected order cadence and days until next order.
  let cadenceDays = a.file?.gapDays || 0;
  if (!cadenceDays && hist.length >= 2) {
    const gaps = [];
    for (let i = 1; i < hist.length; i++) {
      const d = Math.abs(Number(hist[i].daysAgo) - Number(hist[i - 1].daysAgo));
      if (d > 0) gaps.push(d);
    }
    cadenceDays = gaps.length ? Math.round(gaps.reduce((s, g) => s + g, 0) / gaps.length) : 21;
  }
  cadenceDays = clamp(cadenceDays || 21, 7, 60);
  const lastDays = imp ? (a.file?.daysSince ?? (hist[0]?.daysAgo ?? 30)) : (hist[0]?.daysAgo ?? 14);
  const nextDueDays = Math.max(0, cadenceDays - lastDays);
  const monthlyForecast = Math.round(baseValue * (30 / cadenceDays) + actionUpside * 0.4);

  const drivers = [
    hist.length ? `Weighted last ${Math.min(3, hist.length)} {orders}: ${fmt.moneyShort(baseValue)}` : `Baseline run-rate: ${fmt.moneyShort(baseValue)}`,
    trendPct !== 0 ? `Momentum (${trendPct > 0 ? '+' : ''}${trendPct}% trend) adjusted at 50% dampening` : 'Flat recent order trend',
    actionUpside > 0 ? `Open gap additions today: +${fmt.moneyShort(actionUpside)} expected share` : 'No additional gap additions queued today',
  ];

  const methodNote = imp
    ? 'Weighted average of recent orders in your file, adjusted for 90-day trend plus half of open planned gap value. Estimate shown with variance band, not an actual commitment.'
    : 'Weighted average of the last three sample orders, adjusted for momentum plus half of open gap value. Estimate shown with variance band.';

  return {
    nextValue,
    lowValue,
    highValue,
    baseValue,
    actionUpside,
    monthlyForecast,
    cadenceDays,
    nextDueDays,
    confidence,
    tone,
    trendPct,
    historyCount: hist.length,
    submitted: !!(st?.submitted && draftTotal > 0),
    drivers,
    methodNote,
  };
}
