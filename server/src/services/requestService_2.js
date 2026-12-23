/**
 * @layer service
 * @module requestService
 * @spec 2.2 Raise / list / detail / edit · 3.2 Inbox (mine, delegated, decided) & access to detail · 4.2 All requests
 * Business validation (manager required, overlap, balance) lives here; status changes go through lifecycleService.
 */
const mongoose = require('mongoose');
const Request = require('../models/Request_2');
const User = require('../models/User_1');
const AppError = require('../utils/AppError_1');
const workflowService = require('./workflowService_2');
const lifecycleService = require('./lifecycleService_3');
const delegationService = require('./delegationService_3');
const auditService = require('./auditService_3');
const notificationService = require('./notificationService_4');
const presenter = require('../presenters/requestPresenter_2');
const { parsePagination, toPage, escapeRegex } = require('../utils/pagination_2');
const { startOfDay, workingDays, startOfYear } = require('../utils/dates_2');
const { REQUEST_STATUS: S, REQUEST_TYPES: T, ROLES, ACTIONS, ENTITY_TYPES, NOTIFICATION_TYPES } = require('../constants/enums_1');

const ACTIVE_STATUSES = [S.PENDING, S.SENT_BACK, S.APPROVED];
const DATED_TYPES = [T.LEAVE, T.WFH];
const SORTABLE = ['createdAt', 'updatedAt', 'startDate', 'type', 'status', 'amount', 'stepDeadline', 'number'];

/** Finds a request by short number (2041) or Mongo id. */
function findByRef(ref) {
  if (typeof ref === 'number' || /^\d+$/.test(String(ref))) return Request.findOne({ number: Number(ref) });
  if (!mongoose.isValidObjectId(ref)) return Request.findOne({ _id: null });
  return Request.findById(ref);
}

async function requireRequest(ref) {
  const r = await findByRef(ref);
  if (!r) throw AppError.notFound('Request not found');
  return r;
}

/** Picks only the fields that belong to the request type */
function normalise(payload) {
  const base = { type: payload.type, reason: payload.reason };
  if (DATED_TYPES.includes(payload.type)) {
    const startDate = startOfDay(payload.startDate);
    const endDate = startOfDay(payload.endDate);
    return { ...base, startDate, endDate, days: workingDays(startDate, endDate), amount: null, category: null, expenseDate: null };
  }
  return { ...base, amount: payload.amount, category: payload.category, expenseDate: startOfDay(payload.expenseDate), startDate: null, endDate: null, days: null };
}

/** The data workflow conditions are evaluated against */
const conditionData = (data) => ({ days: data.days, amount: data.amount });

/** Leave days reserved by the owner's open (pending / sent back) leave requests */
async function reservedLeaveDays(ownerId, excludeId = null) {
  const [row] = await Request.aggregate([
    { $match: { owner: ownerId, type: T.LEAVE, status: { $in: [S.PENDING, S.SENT_BACK] }, ...(excludeId ? { _id: { $ne: excludeId } } : {}) } },
    { $group: { _id: null, days: { $sum: '$days' } } },
  ]);
  return row ? row.days : 0;
}

async function assertBusinessRules(owner, data, excludeId = null, now = new Date()) {
  if (!owner.manager) {
    throw new AppError(409, 'You need a reporting manager before you can raise requests. Ask an Admin to assign one.', { code: 'NO_MANAGER' });
  }
  if (DATED_TYPES.includes(data.type)) {
    if (data.startDate < startOfDay(now)) {
      throw AppError.badRequest('Start date cannot be in the past', { startDate: 'Start date cannot be in the past' });
    }
    if (data.days < 1) {
      throw AppError.badRequest('The selected dates contain no working days', { endDate: 'Choose at least one working day' });
    }
    const clash = await Request.findOne({
      owner: owner._id,
      type: { $in: DATED_TYPES },
      status: { $in: ACTIVE_STATUSES },
      startDate: { $lte: data.endDate },
      endDate: { $gte: data.startDate },
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    });
    if (clash) {
      const fmt = (d) => d.toISOString().slice(0, 10);
      throw new AppError(409, `These dates overlap your ${clash.type === T.WFH ? 'work-from-home' : 'leave'} request for ${fmt(clash.startDate)} to ${fmt(clash.endDate)}`, {
        fieldErrors: { startDate: 'Overlaps an existing request', endDate: 'Overlaps an existing request' },
      });
    }
  }
  if (data.type === T.LEAVE) {
    const available = owner.leaveBalance - (await reservedLeaveDays(owner._id, excludeId));
    if (data.days > available) {
      throw new AppError(409, `Insufficient leave balance: ${data.days} day(s) requested, ${Math.max(0, available)} available`, {
        fieldErrors: { endDate: `Only ${Math.max(0, available)} day(s) available` },
      });
    }
  }
}

async function stepsFor(data) {
  const workflow = await workflowService.getForType(data.type);
  if (!workflow) throw AppError.conflict(`No approval workflow is configured for ${data.type} requests yet. Contact an administrator.`);
  const steps = workflowService.evaluate(workflow, conditionData(data));
  return { workflow, steps };
}

async function loadPopulated(ref) {
  const r = await requireRequest(ref);
  await r.populate(presenter.POPULATE);
  return r;
}

async function raise(user, payload, now = new Date()) {
  const owner = await User.findById(user._id);
  const data = normalise(payload);
  await assertBusinessRules(owner, data, null, now);
  const { workflow, steps } = await stepsFor(data);

  const request = new Request({ ...data, owner: owner._id, status: S.PENDING, workflow: workflow._id, steps: lifecycleService.buildSteps(steps) });
  const assignee = await lifecycleService.enterStep(request, 0, now);
  await request.save();
  await auditService.record({ entityType: ENTITY_TYPES.REQUEST, entityId: request._id, action: ACTIONS.CREATED, actor: user, toStatus: S.PENDING, stepIndex: 0, details: { step: presenter.stepLabel(request.steps[0]), totalSteps: request.steps.length } });
  await notificationService.notify(assignee, { type: NOTIFICATION_TYPES.ASSIGNMENT, title: 'New request awaiting your approval', message: `${owner.name} raised a ${data.type.toLowerCase()} request.`, link: presenter.linkTo(request) });
  return presenter.detail(await loadPopulated(request._id));
}

function dateFilter(query, field = 'createdAt') {
  if (!query.from && !query.to) return {};
  const f = {};
  if (query.from) f.$gte = startOfDay(query.from);
  if (query.to) f.$lte = new Date(startOfDay(query.to).getTime() + 86399999);
  return { [field]: f };
}

async function pageOf(filter, query, mapper = presenter.summary) {
  const p = parsePagination(query, { allowedSort: SORTABLE });
  const [docs, totalItems] = await Promise.all([
    Request.find(filter).sort(p.sort).skip(p.skip).limit(p.size).populate(presenter.POPULATE),
    Request.countDocuments(filter),
  ]);
  return toPage(docs.map(mapper), totalItems, p);
}

/** "#2041" / "2041" → 2041, otherwise null */
const asNumber = (search) => {
  const m = /^#?(\d{1,9})$/.exec(String(search || '').trim());
  return m ? Number(m[1]) : null;
};

/** Requester: own requests (Employee, Manager, HR) */
async function listMine(user, query) {
  const filter = { owner: user._id, ...dateFilter(query) };
  if (query.status) filter.status = query.status;
  if (query.type) filter.type = query.type;
  if (query.search) {
    const n = asNumber(query.search);
    filter.$or = [{ reason: new RegExp(escapeRegex(query.search), 'i') }, ...(n ? [{ number: n }] : [])];
  }
  return pageOf(filter, query);
}

async function ownersMatching(search) {
  const rx = new RegExp(escapeRegex(search), 'i');
  return User.find({ $or: [{ name: rx }, { email: rx }] }).distinct('_id');
}

/**
 * Manager / HR inbox.
 * scope: (none) = everything waiting on me or a delegator · mine · delegated · decided (requests I decided a step of)
 */
async function inbox(user, query, now = new Date()) {
  const delegators = await delegationService.activeDelegatorIds(user._id, now);
  const scope = query.scope || 'all';
  let filter;
  let defaultSort = 'stepDeadline,asc';
  if (scope === 'decided') {
    filter = { 'steps.decidedBy': user._id };
    defaultSort = 'updatedAt,desc';
  } else {
    const approvers = scope === 'mine' ? [user._id] : scope === 'delegated' ? delegators : [user._id, ...delegators];
    filter = { status: S.PENDING, currentApprover: { $in: approvers } };
  }
  Object.assign(filter, dateFilter(query));
  if (query.type) filter.type = query.type;
  if (query.search) filter.owner = { $in: await ownersMatching(query.search) };

  const [page, mine, delegated] = await Promise.all([
    pageOf(filter, { sort: defaultSort, ...query }, (r) => ({
      ...presenter.summary(r),
      viaDelegation: r.status === S.PENDING && String(r.currentApprover?._id) !== String(user._id),
    })),
    Request.countDocuments({ status: S.PENDING, currentApprover: user._id }),
    delegators.length ? Request.countDocuments({ status: S.PENDING, currentApprover: { $in: delegators } }) : 0,
  ]);
  return { ...page, counts: { mine, delegated }, delegatedFrom: delegators.length };
}

/** HR / Admin: every request in the organisation */
async function listAll(query) {
  const filter = { ...dateFilter(query) };
  if (query.status) filter.status = query.status;
  if (query.type) filter.type = query.type;
  if (query.employeeId) filter.owner = query.employeeId;
  if (query.search) {
    const n = asNumber(query.search);
    if (n) filter.number = n;
    else if (!query.employeeId) filter.owner = { $in: await ownersMatching(query.search) };
  }
  return pageOf(filter, query);
}

/** Owner, anyone who is/was an approver on it, an active delegate of the current approver, HR and Admin. */
async function assertCanView(user, r, now = new Date()) {
  if ([ROLES.HR, ROLES.ADMIN].includes(user.role)) return;
  const uid = String(user._id);
  if (String(r.owner._id || r.owner) === uid) return;
  const involved = r.steps.some((s) => [s.assignee, s.originalAssignee, s.decidedBy, s.onBehalfOf].some((u) => u && String(u._id || u) === uid));
  if (involved) return;
  if (r.currentApprover && (await delegationService.isActiveDelegate(r.currentApprover._id || r.currentApprover, user._id, now))) return;
  throw AppError.forbidden('You do not have access to this request');
}

/**
 * What an approver needs to know about the requester: balance after approval, this year's
 * history, and teammates (same manager) who are off on overlapping dates.
 */
async function requesterContext(r, now = new Date()) {
  const owner = await User.findById(r.owner._id || r.owner);
  if (!owner) return null;
  const since = startOfYear(now);
  const [reserved, approvedThisYear, rejectedThisYear] = await Promise.all([
    reservedLeaveDays(owner._id),
    Request.countDocuments({ owner: owner._id, status: S.APPROVED, createdAt: { $gte: since } }),
    Request.countDocuments({ owner: owner._id, status: S.REJECTED, createdAt: { $gte: since } }),
  ]);
  let teamOverlap = [];
  if (DATED_TYPES.includes(r.type) && owner.manager && r.startDate) {
    const teammates = await User.find({ manager: owner.manager, _id: { $ne: owner._id } }).distinct('_id');
    const clashes = await Request.find({
      owner: { $in: teammates },
      type: T.LEAVE,
      status: { $in: [S.APPROVED, S.PENDING] },
      startDate: { $lte: r.endDate },
      endDate: { $gte: r.startDate },
    }).populate('owner', 'name');
    teamOverlap = clashes.map((c) => ({ name: c.owner.name, startDate: c.startDate, endDate: c.endDate, status: c.status }));
  }
  return {
    leaveBalance: owner.leaveBalance,
    leaveAvailable: Math.max(0, owner.leaveBalance - reserved),
    approvedThisYear,
    rejectedThisYear,
    teamOverlap,
  };
}

async function getById(user, ref, now = new Date()) {
  const r = await loadPopulated(ref);
  await assertCanView(user, r, now);
  const ctx = await lifecycleService.actorContext(r, user, now);
  const extras = {
    allowedActions: lifecycleService.allowedActions(r, ctx, now),
    viewer: { isOwner: ctx.isOwner, isApprover: ctx.isApprover, onBehalfOf: ctx.onBehalfOf },
  };
  if (!ctx.isOwner) extras.requesterContext = await requesterContext(r, now);
  else if (r.type === T.LEAVE) {
    const owner = await User.findById(user._id);
    extras.ownerBalance = { leaveBalance: owner.leaveBalance, leaveAvailable: Math.max(0, owner.leaveBalance - (await reservedLeaveDays(owner._id))) };
  }
  return presenter.detail(r, extras);
}

async function history(user, ref) {
  const r = await loadPopulated(ref);
  await assertCanView(user, r);
  return auditService.historyFor(r._id);
}

/** Owner edits a sent-back request and resubmits it (restarts the workflow). */
async function editAndResubmit(user, ref, payload, now = new Date()) {
  const r = await requireRequest(ref);
  if (String(r.owner) !== String(user._id)) throw AppError.forbidden('Only the owner can edit this request');
  if (r.status !== S.SENT_BACK) throw AppError.conflict('Only a request that was sent back can be edited and resubmitted');
  if (payload.type !== r.type) throw AppError.badRequest('The request type cannot be changed', { type: 'The request type cannot be changed' });

  const owner = await User.findById(user._id);
  const data = normalise(payload);
  await assertBusinessRules(owner, data, r._id, now);
  const { steps } = await stepsFor(data);
  Object.assign(r, data);
  const saved = await lifecycleService.resubmit(user, r, steps, { version: payload.version }, now);
  return getById(user, saved._id, now);
}

async function runOwnerAction(user, ref, fn, body) {
  const r = await requireRequest(ref);
  await fn(user, r, body);
  return getById(user, r._id);
}

const withdraw = (user, ref, body) => runOwnerAction(user, ref, lifecycleService.withdraw, body);
const cancel = (user, ref, body) => runOwnerAction(user, ref, lifecycleService.cancel, body);

async function act(user, ref, body) {
  const r = await requireRequest(ref);
  await lifecycleService.act(user, r, body);
  return getById(user, r._id);
}

module.exports = {
  raise,
  listMine,
  inbox,
  listAll,
  getById,
  history,
  editAndResubmit,
  withdraw,
  cancel,
  act,
  normalise,
  assertCanView,
  findByRef,
  reservedLeaveDays,
  requesterContext,
};
