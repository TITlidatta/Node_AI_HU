/**
 * @layer service
 * @module approverService
 * @spec 2.1 / 2.3 Resolve who approves a step (reporting manager or role holder) · 3.3 escalation target
 */
const User = require('../models/User_1');
const AppError = require('../utils/AppError_1');
const { APPROVER_TYPES, ROLES } = require('../constants/enums_1');

/** Oldest user holding `role`, excluding some ids. Deterministic so routing is predictable. */
async function firstWithRole(role, excludeIds = []) {
  return User.findOne({ role, _id: { $nin: excludeIds.filter(Boolean) } }).sort({ createdAt: 1, _id: 1 });
}

/** HR (or, if there is no HR, Admin) used as fallback approver. */
async function fallbackApprover(excludeIds = []) {
  return (await firstWithRole(ROLES.HR, excludeIds)) || firstWithRole(ROLES.ADMIN, excludeIds);
}

/**
 * Decides the concrete user who must approve `step` for a request owned by `owner`.
 * @returns {Promise<import('mongoose').Types.ObjectId>}
 */
async function resolveAssignee(step, owner) {
  let user = null;
  if (step.approverType === APPROVER_TYPES.REPORTING_MANAGER) {
    user = owner.manager ? await User.findById(owner.manager) : null;
    if (!user) user = await fallbackApprover([owner._id]);
  } else {
    user = await firstWithRole(step.role, [owner._id]);
  }
  if (!user) {
    throw AppError.conflict(
      step.approverType === APPROVER_TYPES.ROLE
        ? `No user currently holds the ${step.role} role, so this request cannot be routed. Contact an administrator.`
        : 'No approver is available for this request. Contact an administrator.'
    );
  }
  return user._id;
}

/**
 * Escalation goes to the approver's own manager, or HR if there is none.
 * Returns null when nobody else is available (the step is still marked escalated).
 */
async function escalationTarget(currentApproverId, ownerId) {
  const approver = await User.findById(currentApproverId);
  const exclude = [currentApproverId, ownerId];
  if (approver && approver.manager && !exclude.map(String).includes(String(approver.manager))) {
    return approver.manager;
  }
  const hr = await firstWithRole(ROLES.HR, exclude);
  return hr ? hr._id : null;
}

module.exports = { resolveAssignee, escalationTarget, firstWithRole, fallbackApprover };
