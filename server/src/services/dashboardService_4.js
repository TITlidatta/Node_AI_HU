/**
 * @layer service
 * @module dashboardService
 * @spec 4.1 Role-aware dashboard, every value from live data:
 *   EMPLOYEE      open requests, leave available, approved this year, next leave, recent requests, latest chain
 *   MANAGER       waiting for you, average decision time, team out this week, delegation in force, queue
 *   HR / ADMIN    organisation overview: volume, pending, decision time, escalations, mix, longest waiting
 */
const Request = require('../models/Request_2');
const User = require('../models/User_1');
const Workflow = require('../models/Workflow_2');
const ManagerChangeRequest = require('../models/ManagerChangeRequest_2');
const Notification = require('../models/Notification_4');
const AuditLog = require('../models/AuditLog_3');
const Delegation = require('../models/Delegation_3');
const delegationService = require('./delegationService_3');
const requestService = require('./requestService_2');
const presenter = require('../presenters/requestPresenter_2');
const { ROLES, REQUEST_STATUS: S, REQUEST_TYPES: T, ACTIONS } = require('../constants/enums_1');
const { DAY_MS, startOfDay, startOfWeek, startOfMonth, startOfYear } = require('../utils/dates_2');
const m = require('./metrics_4');

async function countsByStatus(match) {
  const rows = await Request.aggregate([{ $match: match }, { $group: { _id: '$status', n: { $sum: 1 } } }]);
  const out = Object.fromEntries(Object.values(S).map((s) => [s, 0]));
  rows.forEach((r) => { out[r._id] = r.n; });
  return out;
}

async function countsByType(match) {
  const rows = await Request.aggregate([{ $match: match }, { $group: { _id: '$type', n: { $sum: 1 } } }]);
  const out = Object.fromEntries(Object.values(T).map((t) => [t, 0]));
  rows.forEach((r) => { out[r._id] = r.n; });
  return out;
}

const sumDays = async (match) => {
  const [row] = await Request.aggregate([{ $match: match }, { $group: { _id: null, days: { $sum: '$days' } } }]);
  return row ? row.days : 0;
};

/** Average decision time now vs the previous 30 days, plus a weekly series */
async function decisionStats(now, decidedBy = null) {
  const d30 = new Date(now - 30 * DAY_MS);
  const d60 = new Date(now - 60 * DAY_MS);
  const windows = m.weekWindows(now);
  const [recent, previous, series] = await Promise.all([
    m.decisionSamples({ since: d30, until: now, decidedBy }),
    m.decisionSamples({ since: d60, until: d30, decidedBy }),
    m.decisionSamples({ since: windows[0].start, until: now, decidedBy }),
  ]);
  const hours = m.mean(recent.map((r) => r.hours));
  return {
    hours,
    decisions: recent.length,
    changePct: m.pctChange(m.mean(previous.map((r) => r.hours)), hours),
    series: m.weekly(series, 'decidedAt', windows, (rows) => m.mean(rows.map((r) => r.hours))),
  };
}

/** Weekly counts of documents by a date field */
async function weeklyCounts(Model, match, dateKey, now) {
  const windows = m.weekWindows(now);
  const rows = await Model.find({ ...match, [dateKey]: { $gte: windows[0].start, $lte: now } }).select(dateKey).lean();
  return m.weekly(rows, dateKey, windows, (r) => r.length);
}

// ── Employee ───────────────────────────────────────────────────────────────
async function employeeSummary(user, fresh, now) {
  const year = startOfYear(now);
  const today = startOfDay(now);
  const owner = { owner: fresh._id };
  const [counts, used, pending, approvedThisYear, rejectedThisYear, nextLeave, recentDocs, latestDoc, mcr] = await Promise.all([
    countsByStatus(owner),
    sumDays({ ...owner, type: T.LEAVE, status: S.APPROVED, startDate: { $gte: year } }),
    requestService.reservedLeaveDays(fresh._id),
    Request.countDocuments({ ...owner, status: S.APPROVED, createdAt: { $gte: year } }),
    Request.countDocuments({ ...owner, status: S.REJECTED, createdAt: { $gte: year } }),
    Request.findOne({ ...owner, type: T.LEAVE, status: { $in: [S.APPROVED, S.PENDING] }, startDate: { $gte: today } }).sort({ startDate: 1 }),
    Request.find(owner).sort({ updatedAt: -1 }).limit(5).populate(presenter.POPULATE),
    Request.findOne({ ...owner, status: S.PENDING }).sort({ updatedAt: -1 }).populate(presenter.POPULATE),
    ManagerChangeRequest.findOne({ employee: fresh._id }).sort({ createdAt: -1 }).populate('requestedManager', 'name email role'),
  ]);
  const latest = latestDoc || recentDocs[0] || null;
  return {
    kind: 'EMPLOYEE',
    hasManager: Boolean(fresh.manager),
    stats: {
      openRequests: counts.PENDING + counts.SENT_BACK,
      sentBack: counts.SENT_BACK,
      leave: { used, pending, available: Math.max(0, fresh.leaveBalance - pending), total: fresh.leaveBalance + used, balance: fresh.leaveBalance },
      approvedThisYear,
      rejectedThisYear,
      nextLeave: nextLeave ? { id: String(nextLeave._id), number: nextLeave.number, startDate: nextLeave.startDate, endDate: nextLeave.endDate, days: nextLeave.days, status: nextLeave.status } : null,
    },
    recent: recentDocs.map(presenter.summary),
    latest: latest ? presenter.detail(latest) : null,
    managerRequest: mcr
      ? { id: String(mcr._id), status: mcr.status, requestedManager: mcr.requestedManager ? { id: String(mcr.requestedManager._id), name: mcr.requestedManager.name } : null, createdAt: mcr.createdAt, decidedAt: mcr.decidedAt || null, decisionComment: mcr.decisionComment || null }
      : null,
  };
}

// ── Manager ────────────────────────────────────────────────────────────────
async function managerSummary(user, fresh, now) {
  const delegators = await delegationService.activeDelegatorIds(user._id, now);
  const approvers = [user._id, ...delegators];
  const monday = startOfWeek(now);
  const friday = new Date(monday.getTime() + 4 * DAY_MS);
  const lastWeek = new Date(now - 7 * DAY_MS);
  const twoWeeks = new Date(now - 14 * DAY_MS);

  const [waitingDocs, decision, reports, delegation, assignedSeries, thisWeek, prevWeek] = await Promise.all([
    Request.find({ status: S.PENDING, currentApprover: { $in: approvers } }).sort({ stepDeadline: 1, createdAt: 1 }).limit(200).populate(presenter.POPULATE),
    decisionStats(now, user._id),
    User.find({ manager: user._id }).select('name'),
    Delegation.findOne({ delegator: user._id, endDate: { $gte: now } }).sort({ startDate: 1 }).populate('delegate', 'name email role'),
    weeklyCounts(Request, { 'steps.originalAssignee': user._id }, 'createdAt', now),
    Request.countDocuments({ 'steps.originalAssignee': user._id, createdAt: { $gte: lastWeek } }),
    Request.countDocuments({ 'steps.originalAssignee': user._id, createdAt: { $gte: twoWeeks, $lt: lastWeek } }),
  ]);

  const reportIds = reports.map((r) => r._id);
  const leaves = reportIds.length
    ? await Request.find({ owner: { $in: reportIds }, type: T.LEAVE, status: S.APPROVED, startDate: { $lte: friday }, endDate: { $gte: monday } }).populate('owner', 'name')
    : [];
  const days = Array.from({ length: 5 }, (_, i) => {
    const date = new Date(monday.getTime() + i * DAY_MS);
    const people = leaves.filter((l) => l.startDate <= date && l.endDate >= date).map((l) => ({ id: String(l.owner._id), name: l.owner.name }));
    return { date, people };
  });

  return {
    kind: 'MANAGER',
    waiting: {
      count: waitingDocs.length,
      over24h: waitingDocs.filter((r) => m.waitingHours(r, now) > 24).length,
      trend: thisWeek - prevWeek,
      series: assignedSeries,
    },
    avgDecision: decision,
    teamOut: { count: new Set(leaves.map((l) => String(l.owner._id))).size, days },
    delegation: delegation
      ? { id: String(delegation._id), delegate: { id: String(delegation.delegate._id), name: delegation.delegate.name, role: delegation.delegate.role }, startDate: delegation.startDate, endDate: delegation.endDate, active: delegation.startDate <= now }
      : null,
    queue: waitingDocs.slice(0, 5).map((r) => ({ ...presenter.summary(r), viaDelegation: String(r.currentApprover?._id) !== String(user._id) })),
  };
}

// ── HR / Admin ─────────────────────────────────────────────────────────────
async function orgSummary(user, now) {
  const month = startOfMonth(now);
  const prevMonth = startOfMonth(new Date(month - DAY_MS));
  const lastWeek = new Date(now - 7 * DAY_MS);

  const [thisMonth, lastMonth, raisedSeries, pendingDocs, newPending, decision, escThis, escPrev, escSeries, byType, statusMix] = await Promise.all([
    Request.countDocuments({ createdAt: { $gte: month } }),
    Request.countDocuments({ createdAt: { $gte: prevMonth, $lt: month } }),
    weeklyCounts(Request, {}, 'createdAt', now),
    Request.find({ status: S.PENDING }).limit(1000).populate(presenter.POPULATE),
    Request.countDocuments({ status: S.PENDING, createdAt: { $gte: lastWeek } }),
    decisionStats(now),
    AuditLog.countDocuments({ action: ACTIONS.ESCALATE, createdAt: { $gte: month } }),
    AuditLog.countDocuments({ action: ACTIONS.ESCALATE, createdAt: { $gte: prevMonth, $lt: month } }),
    weeklyCounts(AuditLog, { action: ACTIONS.ESCALATE }, 'createdAt', now),
    countsByType({ createdAt: { $gte: month } }),
    countsByStatus({ createdAt: { $gte: month } }),
  ]);
  const pendingSeries = await weeklyCounts(Request, { status: S.PENDING }, 'createdAt', now);
  const longestWaiting = [...pendingDocs]
    .sort((a, b) => m.waitingHours(b, now) - m.waitingHours(a, now))
    .slice(0, 3)
    .map((r) => ({ ...presenter.summary(r), waitingHours: m.waitingHours(r, now) }));

  const out = {
    kind: 'ORG',
    requests: { count: thisMonth, changePct: m.pctChange(lastMonth, thisMonth), series: raisedSeries },
    pending: { count: pendingDocs.length, over24h: pendingDocs.filter((r) => m.waitingHours(r, now) > 24).length, newThisWeek: newPending, series: pendingSeries },
    avgDecision: decision,
    escalations: { count: escThis, change: escThis - escPrev, series: escSeries },
    byType,
    statusMix,
    longestWaiting,
  };
  if (user.role === ROLES.ADMIN) {
    const [workflows, users, managerRequests, noManager] = await Promise.all([
      Workflow.countDocuments({}),
      User.countDocuments({}),
      ManagerChangeRequest.countDocuments({ status: 'PENDING' }),
      User.countDocuments({ role: { $ne: ROLES.ADMIN }, manager: null }),
    ]);
    out.admin = { workflows, users, managerRequests, noManager };
  }
  return out;
}

async function summary(user, now = new Date()) {
  const fresh = await User.findById(user._id).populate('manager', 'name email');
  const unread = await Notification.countDocuments({ user: user._id, read: false });
  const base = { role: user.role, user: fresh.toPublic(), unreadNotifications: unread };
  if (user.role === ROLES.EMPLOYEE) return { ...base, ...(await employeeSummary(user, fresh, now)) };
  if (user.role === ROLES.MANAGER) return { ...base, ...(await managerSummary(user, fresh, now)) };
  return { ...base, ...(await orgSummary(user, now)) };
}

module.exports = { summary, countsByStatus, countsByType };
