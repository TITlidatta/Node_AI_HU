/**
 * @layer service
 * @module userService
 * @spec 2.3 UserList / UserEditForm: Admin-only role changes, valid reporting lines (no self, no loops), leave balance
 */
const User = require('../models/User_1');
const AppError = require('../utils/AppError_1');
const auditService = require('./auditService_3');
const { parsePagination, paginate, escapeRegex } = require('../utils/pagination_2');
const { ROLES, ACTIONS, ENTITY_TYPES } = require('../constants/enums_1');

/** Roles that may be someone's reporting manager */
const MANAGER_ROLES = [ROLES.MANAGER, ROLES.HR];

/**
 * Throws if making `managerId` the manager of `userId` would be invalid.
 * Walks up the chain from the proposed manager; reaching `userId` means a loop.
 */
async function assertValidReportingLine(userId, managerId) {
  if (!managerId) return;
  if (String(userId) === String(managerId)) {
    throw AppError.badRequest('A user cannot report to themselves', { managerId: 'A user cannot report to themselves' });
  }
  const manager = await User.findById(managerId);
  if (!manager) throw AppError.badRequest('Reporting manager not found', { managerId: 'Reporting manager not found' });
  if (!MANAGER_ROLES.includes(manager.role)) {
    throw AppError.badRequest('Only users with the Manager or HR role can be chosen', { managerId: 'Only users with the Manager or HR role can be chosen' });
  }

  const seen = new Set();
  let cursor = manager;
  while (cursor && cursor.manager) {
    const next = String(cursor.manager);
    if (next === String(userId)) {
      throw AppError.badRequest('This reporting line would create a loop', {
        managerId: `${manager.name} already reports (directly or indirectly) to this user`,
      });
    }
    if (seen.has(next)) break; // defensive: existing bad data
    seen.add(next);
    cursor = await User.findById(next).select('manager');
  }
}

async function list(query, viewer) {
  const p = parsePagination(query, { allowedSort: ['name', 'email', 'role', 'createdAt', 'leaveBalance'], defaultSort: 'name,asc' });
  const filter = {};
  if (query.role) filter.role = query.role;
  if (query.hasManager !== undefined) filter.manager = query.hasManager ? { $ne: null } : null;
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const full = [ROLES.ADMIN, ROLES.HR].includes(viewer.role);
  return paginate(User, filter, p, {
    populate: full ? { path: 'manager', select: 'name email' } : undefined,
    map: (u) => (full ? u.toPublic() : u.toSummary()),
  });
}

async function update(admin, id, changes) {
  const user = await User.findById(id);
  if (!user) throw AppError.notFound('User not found');

  const diff = {};
  if (changes.role !== undefined && changes.role !== user.role) {
    if (String(admin._id) === String(user._id)) {
      throw AppError.badRequest('You cannot change your own role', { role: 'You cannot change your own role' });
    }
    diff.role = { from: user.role, to: changes.role };
    user.role = changes.role;
  }
  if (changes.managerId !== undefined && String(changes.managerId) !== String(user.manager)) {
    await assertValidReportingLine(user._id, changes.managerId);
    diff.manager = { from: user.manager ? String(user.manager) : null, to: changes.managerId };
    user.manager = changes.managerId;
  }
  if (changes.leaveBalance !== undefined && changes.leaveBalance !== user.leaveBalance) {
    diff.leaveBalance = { from: user.leaveBalance, to: changes.leaveBalance };
    user.leaveBalance = changes.leaveBalance;
  }

  if (Object.keys(diff).length) {
    await user.save();
    await auditService.record({
      entityType: ENTITY_TYPES.USER,
      entityId: user._id,
      action: ACTIONS.USER_UPDATED,
      actor: admin,
      details: diff,
    });
  }
  await user.populate('manager', 'name email');
  return user.toPublic();
}

async function leaveBalance(user) {
  const fresh = await User.findById(user._id);
  return { userId: fresh._id.toString(), leaveBalance: fresh.leaveBalance };
}

module.exports = { list, update, leaveBalance, assertValidReportingLine, MANAGER_ROLES };
