/**
 * @layer service
 * @module analyticsService
 * @spec Brownie · Analytics page (HR / Admin): approval time trend, rejection rate by type,
 *       bottleneck heatmap (median wait per approver per weekday) and slowest approvers.
 */
const Request = require('../models/Request_2');
const User = require('../models/User_1');
const { REQUEST_STATUS: S, REQUEST_TYPES: T } = require('../constants/enums_1');
const m = require('./metrics_4');

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

async function summary({ weeks = 8 } = {}, now = new Date()) {
  const windows = m.weekWindows(now, Number(weeks));
  const since = windows[0].start;
  const samples = await m.decisionSamples({ since, until: now });

  const series = windows.map((w, i) => ({
    weekStart: w.start,
    hours: m.weekly(samples, 'decidedAt', [w], (rows) => m.mean(rows.map((r) => r.hours)))[0],
    index: i,
  }));
  const nonZero = series.filter((s) => s.hours > 0);
  const changePct = nonZero.length > 1 ? m.pctChange(nonZero[0].hours, nonZero[nonZero.length - 1].hours) : null;

  // Rejection rate among requests decided in the window
  const decided = await Request.aggregate([
    { $match: { status: { $in: [S.APPROVED, S.REJECTED] }, updatedAt: { $gte: since } } },
    { $group: { _id: { type: '$type', status: '$status' }, n: { $sum: 1 } } },
  ]);
  const rejectionRate = Object.values(T).map((type) => {
    const approved = decided.find((d) => d._id.type === type && d._id.status === S.APPROVED)?.n || 0;
    const rejected = decided.find((d) => d._id.type === type && d._id.status === S.REJECTED)?.n || 0;
    const total = approved + rejected;
    return { type, rejected, total, pct: total ? Math.round((rejected / total) * 100) : 0 };
  });

  // Per-approver medians
  const byApprover = new Map();
  samples.forEach((s) => {
    const key = String(s.decidedBy);
    if (!byApprover.has(key)) byApprover.set(key, []);
    byApprover.get(key).push(s);
  });
  const people = await User.find({ _id: { $in: [...byApprover.keys()] } }).select('name role');
  const nameOf = Object.fromEntries(people.map((p) => [String(p._id), { name: p.name, role: p.role }]));
  const approvers = [...byApprover.entries()].map(([id, rows]) => ({
    id,
    name: nameOf[id]?.name || 'Unknown',
    role: nameOf[id]?.role || null,
    decisions: rows.length,
    medianHours: m.median(rows.map((r) => r.hours)),
    byWeekday: WEEKDAYS.map((_, i) => {
      const day = rows.filter((r) => (new Date(r.decidedAt).getUTCDay() + 6) % 7 === i);
      return day.length ? m.median(day.map((r) => r.hours)) : null;
    }),
  }));

  return {
    weeks: Number(weeks),
    avgApproval: { series, changePct },
    rejectionRate,
    heatmap: { weekdays: WEEKDAYS, rows: [...approvers].sort((a, b) => b.decisions - a.decisions).slice(0, 6) },
    slowest: [...approvers].sort((a, b) => b.medianHours - a.medianHours).slice(0, 3),
  };
}

module.exports = { summary };
