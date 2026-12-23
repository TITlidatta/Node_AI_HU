/**
 * @layer service
 * @module managerRequestService
 * @spec 2.3 ManagerRequestForm (one pending, target holds MANAGER role) · ManagerRequestList (Admin decision, audit, notify both)
 */
const ManagerChangeRequest = require('../models/ManagerChangeRequest_2');
const User = require('../models/User_1');
const AppError = require('../utils/AppError_1');
const auditService = require('./auditService_3');
const notificationService = require('./notificationService_4');
const userService = require('./userService_2');
const { parsePagination, paginate } = require('../utils/pagination_2');
const { ROLES, MANAGER_CHANGE_STATUS: M, ACTIONS, ENTITY_TYPES, NOTIFICATION_TYPES } = require('../constants/enums_1');

const POPULATE = [
  { path: 'employee', select: 'name email role' },
  { path: 'requestedManager', select: 'name email role' },
  { path: 'previousManager', select: 'name email role' },
  { path: 'decidedBy', select: 'name email role' },
];
const ref = (u) => (u && u._id ? { id: u._id.toString(), name: u.name, email: u.email, role: u.role } : null);

function toPublic(m) {
  return {
    id: m._id.toString(),
    employee: ref(m.employee),
    requestedManager: ref(m.requestedManager),
    previousManager: ref(m.previousManager),
    reason: m.reason,
    status: m.status,
    decidedBy: ref(m.decidedBy),
    decisionComment: m.decisionComment || null,
    decidedAt: m.decidedAt || null,
    createdAt: m.createdAt,
  };
}

async function create(user, { requestedManagerId, reason }) {
  const manager = await User.findById(requestedManagerId);
  if (!manager || !userService.MANAGER_ROLES.includes(manager.role)) {
    throw AppError.badRequest('Only Manager or HR users can be chosen', { requestedManagerId: 'Only Manager or HR users can be chosen' });
  }
  if (String(user.manager) === String(manager._id)) {
    throw AppError.badRequest('This is already your reporting manager', { requestedManagerId: 'This is already your reporting manager' });
  }
  await userService.assertValidReportingLine(user._id, manager._id).catch((err) => {
    throw AppError.badRequest(err.message, { requestedManagerId: err.fieldErrors?.managerId || err.message });
  });
  if (await ManagerChangeRequest.exists({ employee: user._id, status: M.PENDING })) {
    throw AppError.conflict('You already have a pending manager-change request');
  }
  const m = await ManagerChangeRequest.create({ employee: user._id, requestedManager: manager._id, previousManager: user.manager || null, reason });
  await auditService.record({ entityType: ENTITY_TYPES.MANAGER_CHANGE, entityId: m._id, action: ACTIONS.MANAGER_CHANGE_REQUESTED, actor: user, toStatus: M.PENDING, comment: reason, details: { requestedManager: manager.name } });
  const admins = await User.find({ role: ROLES.ADMIN }).distinct('_id');
  await notificationService.notifyMany(admins, { type: NOTIFICATION_TYPES.MANAGER_CHANGE, title: 'Manager-change request', message: `${user.name} asked to report to ${manager.name}.`, link: '/admin/manager-requests' });
  await m.populate(POPULATE);
  return toPublic(m);
}

async function list(user, query) {
  const p = parsePagination(query, { allowedSort: ['createdAt', 'status', 'decidedAt'] });
  const filter = user.role === ROLES.ADMIN ? {} : { employee: user._id };
  if (query.status) filter.status = query.status;
  return paginate(ManagerChangeRequest, filter, p, { populate: POPULATE, map: toPublic });
}

async function decide(admin, id, { decision, comment }) {
  const m = await ManagerChangeRequest.findById(id);
  if (!m) throw AppError.notFound('Manager-change request not found');
  if (m.status !== M.PENDING) throw AppError.conflict('This request has already been decided');

  const approve = decision === 'APPROVE';
  if (approve) {
    const manager = await User.findById(m.requestedManager);
    if (!manager || !userService.MANAGER_ROLES.includes(manager.role)) throw AppError.conflict('The requested user no longer holds the Manager or HR role');
    await userService.assertValidReportingLine(m.employee, m.requestedManager);
  }
  const status = approve ? M.APPROVED : M.REJECTED;
  const updated = await ManagerChangeRequest.findOneAndUpdate(
    { _id: m._id, status: M.PENDING },
    { status, decidedBy: admin._id, decisionComment: comment || '', decidedAt: new Date() },
    { new: true }
  );
  if (!updated) throw AppError.conflict('This request has already been decided');
  if (approve) await User.updateOne({ _id: m.employee }, { manager: m.requestedManager });

  await auditService.record({
    entityType: ENTITY_TYPES.MANAGER_CHANGE,
    entityId: m._id,
    action: approve ? ACTIONS.MANAGER_CHANGE_APPROVED : ACTIONS.MANAGER_CHANGE_REJECTED,
    actor: admin,
    fromStatus: M.PENDING,
    toStatus: status,
    comment,
  });
  await updated.populate(POPULATE);
  const pub = toPublic(updated);
  const verdict = approve ? 'approved' : 'rejected';
  await notificationService.notify(m.employee, { type: NOTIFICATION_TYPES.MANAGER_CHANGE, title: `Manager change ${verdict}`, message: `Your request to report to ${pub.requestedManager.name} was ${verdict}${comment ? `: ${comment}` : '.'}`, link: '/dashboard' });
  await notificationService.notify(m.requestedManager, { type: NOTIFICATION_TYPES.MANAGER_CHANGE, title: `Manager change ${verdict}`, message: approve ? `${pub.employee.name} now reports to you.` : `${pub.employee.name}'s request to report to you was rejected.`, link: '/dashboard' });
  return pub;
}

module.exports = { create, list, decide, toPublic };
