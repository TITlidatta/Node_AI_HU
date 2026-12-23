/**
 * @layer service
 * @module delegationService
 * @spec 3.3 DelegationForm / DelegationList: no self-delegation, no circular delegation, active-window lookups
 */
const Delegation = require('../models/Delegation_3');
const User = require('../models/User_1');
const AuditLog = require('../models/AuditLog_3');
const AppError = require('../utils/AppError_1');
const auditService = require('./auditService_3');
const notificationService = require('./notificationService_4');
const { parsePagination, paginate } = require('../utils/pagination_2');
const { startOfDay, endOfDay } = require('../utils/dates_2');
const { ACTIONS, ENTITY_TYPES, NOTIFICATION_TYPES } = require('../constants/enums_1');

const overlapFilter = (start, end) => ({ startDate: { $lte: end }, endDate: { $gte: start } });

/** Users who have delegated to `delegateId` and whose delegation is active at `at`. */
async function activeDelegatorIds(delegateId, at = new Date()) {
  const ids = await Delegation.find({ delegate: delegateId, startDate: { $lte: at }, endDate: { $gte: at } }).distinct('delegator');
  return ids.map(String);
}

async function isActiveDelegate(delegatorId, delegateId, at = new Date()) {
  if (!delegatorId || !delegateId) return false;
  return Boolean(await Delegation.exists({ delegator: delegatorId, delegate: delegateId, startDate: { $lte: at }, endDate: { $gte: at } }));
}

function toPublic(d, now = new Date()) {
  const ref = (u) => (u && u._id ? { id: u._id.toString(), name: u.name, email: u.email, role: u.role } : { id: String(u) });
  return {
    id: d._id.toString(),
    delegator: ref(d.delegator),
    delegate: ref(d.delegate),
    startDate: d.startDate,
    endDate: d.endDate,
    reason: d.reason || '',
    active: d.startDate <= now && d.endDate >= now,
    createdAt: d.createdAt,
  };
}

async function list(user, query) {
  const p = parsePagination(query, { allowedSort: ['startDate', 'endDate', 'createdAt'], defaultSort: 'startDate,desc' });
  const scope = query.scope || 'all';
  const filter =
    scope === 'given' ? { delegator: user._id } : scope === 'received' ? { delegate: user._id } : { $or: [{ delegator: user._id }, { delegate: user._id }] };
  const page = await paginate(Delegation, filter, p, {
    populate: [{ path: 'delegator', select: 'name email role' }, { path: 'delegate', select: 'name email role' }],
    map: (d) => toPublic(d),
  });
  // How many decisions the delegate has made on the delegator's behalf inside each window
  const items = await Promise.all(page.items.map(async (d) => ({
    ...d,
    actedOnBehalf: await AuditLog.countDocuments({
      actor: d.delegate.id,
      onBehalfOf: d.delegator.id,
      action: { $in: [ACTIONS.APPROVE, ACTIONS.REJECT, ACTIONS.SEND_BACK] },
      createdAt: { $gte: d.startDate, $lte: d.endDate },
    }),
  })));
  return { ...page, items };
}

/**
 * Detects A→B when B already (directly or through a chain) delegates back to A in an overlapping window.
 */
async function wouldCreateCycle(delegatorId, delegateId, start, end) {
  const target = String(delegatorId);
  const visited = new Set([String(delegateId)]);
  let frontier = [String(delegateId)];
  while (frontier.length) {
    const next = await Delegation.find({ delegator: { $in: frontier }, ...overlapFilter(start, end) }).select('delegate');
    frontier = [];
    for (const d of next) {
      const id = String(d.delegate);
      if (id === target) return true;
      if (!visited.has(id)) {
        visited.add(id);
        frontier.push(id);
      }
    }
  }
  return false;
}

async function create(user, { delegateId, startDate, endDate, reason }) {
  if (String(delegateId) === String(user._id)) {
    throw AppError.badRequest('You cannot delegate to yourself', { delegateId: 'You cannot delegate to yourself' });
  }
  const delegate = await User.findById(delegateId);
  if (!delegate) throw AppError.badRequest('Delegate not found', { delegateId: 'Delegate not found' });

  const start = startOfDay(startDate);
  const end = endOfDay(endDate);
  if (end < startOfDay(new Date())) {
    throw AppError.badRequest('The delegation window is in the past', { endDate: 'End date cannot be in the past' });
  }
  if (await Delegation.exists({ delegator: user._id, ...overlapFilter(start, end) })) {
    throw AppError.conflict('You already have a delegation that overlaps these dates');
  }
  if (await wouldCreateCycle(user._id, delegate._id, start, end)) {
    throw AppError.conflict(`Circular delegation: ${delegate.name} already delegates back to you in this period`);
  }

  const d = await Delegation.create({ delegator: user._id, delegate: delegate._id, startDate: start, endDate: end, reason });
  await auditService.record({ entityType: ENTITY_TYPES.DELEGATION, entityId: d._id, action: ACTIONS.DELEGATION_CREATED, actor: user, details: { delegate: delegate._id.toString(), startDate: start, endDate: end } });
  await notificationService.notify(delegate._id, {
    type: NOTIFICATION_TYPES.DELEGATION,
    title: 'Approval authority delegated to you',
    message: `${user.name} delegated their approvals to you from ${start.toISOString().slice(0, 10)} to ${end.toISOString().slice(0, 10)}.`,
    link: '/inbox',
  });
  await d.populate([{ path: 'delegator', select: 'name email role' }, { path: 'delegate', select: 'name email role' }]);
  return toPublic(d);
}

async function remove(user, id) {
  const d = await Delegation.findOne({ _id: id, delegator: user._id });
  if (!d) throw AppError.notFound('Delegation not found');
  await d.deleteOne();
  await auditService.record({ entityType: ENTITY_TYPES.DELEGATION, entityId: d._id, action: ACTIONS.DELEGATION_REMOVED, actor: user });
}

module.exports = { list, create, remove, activeDelegatorIds, isActiveDelegate, wouldCreateCycle, toPublic };
