/**
 * @layer service
 * @module metrics
 * @spec 4.1 Dashboard stat cards (sparklines, trends) · Brownie: analytics page
 * Shared aggregation helpers. Decision time = time from a step being entered to it being decided.
 */
const mongoose = require('mongoose');
const Request = require('../models/Request_2');
const { DAY_MS } = require('../utils/dates_2');

const WEEK_MS = 7 * DAY_MS;
const oid = (id) => new mongoose.Types.ObjectId(String(id));

/** `count` consecutive 7-day windows ending at `now`, oldest first */
function weekWindows(now = new Date(), count = 8) {
  const end = new Date(now).getTime();
  return Array.from({ length: count }, (_, i) => ({
    start: new Date(end - (count - i) * WEEK_MS),
    end: new Date(end - (count - i - 1) * WEEK_MS),
  }));
}

/**
 * One row per decided step in [since, until]: { type, decidedAt, decidedBy, hours }.
 * @param {{ since: Date, until?: Date, decidedBy?: string }} opts
 */
async function decisionSamples({ since, until = new Date(), decidedBy = null }) {
  const inWindow = { $gte: since, $lte: until };
  return Request.aggregate([
    { $match: { 'steps.decidedAt': inWindow } },
    { $unwind: '$steps' },
    {
      $match: {
        'steps.decidedAt': inWindow,
        'steps.enteredAt': { $ne: null },
        ...(decidedBy ? { 'steps.decidedBy': oid(decidedBy) } : {}),
      },
    },
    {
      $project: {
        _id: 0,
        type: 1,
        decidedAt: '$steps.decidedAt',
        decidedBy: '$steps.decidedBy',
        hours: { $divide: [{ $subtract: ['$steps.decidedAt', '$steps.enteredAt'] }, 3600000] },
      },
    },
  ]);
}

const round1 = (n) => Math.round(n * 10) / 10;
const mean = (xs) => (xs.length ? round1(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);

function median(xs) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return round1(s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2);
}

/** Percentage change from `before` to `after`, rounded; null when there is no baseline */
const pctChange = (before, after) => (before ? Math.round(((after - before) / before) * 100) : null);

/** Splits dated rows into weekly buckets and reduces each bucket */
function weekly(rows, dateKey, windows, reduce) {
  return windows.map((w) => reduce(rows.filter((r) => r[dateKey] >= w.start && r[dateKey] < w.end)));
}

/** Hours the request has been waiting at its current step */
function waitingHours(r, now = new Date()) {
  const step = r.steps[r.currentStepIndex];
  const since = (step && step.enteredAt) || r.updatedAt || r.createdAt;
  return round1((now - since) / 3600000);
}

module.exports = { WEEK_MS, weekWindows, decisionSamples, mean, median, round1, pctChange, weekly, waitingHours, oid };
