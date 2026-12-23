/**
 * @layer service
 * @module lifecycleService
 * @spec 3.1 Approval actions & request lifecycle (Annexure rules) — the ONLY place status changes happen
 *
 * Transitions are data (RULES). Every transition:
 *   1. checks the status is a legal source (else 409),
 *   2. checks the caller may act — owner, or current approver / active delegate (else 403),
 *   3. checks guards (comment, cancel-before-start),
 *   4. commits with optimistic concurrency on `version` (409 if someone else changed it),
 *   5. writes an audit record and notifications.
 */
const Request = require('../models/Request_2');
const User = require('../models/User_1');
const AppError = require('../utils/AppError_1');
const auditService = require('./auditService_3');
const notificationService = require('./notificationService_4');
const delegationService = require('./delegationService_3');
const approverService = require('./approverService_2');
const { stepLabel, linkTo } = require('../presenters/requestPresenter_2');
const { startOfDay, addMinutes } = require('../utils/dates_2');
const { REQUEST_STATUS: S, REQUEST_TYPES, ACTIONS, ENTITY_TYPES, NOTIFICATION_TYPES } = require('../constants/enums_1');

const RULES = Object.freeze({
  APPROVE: { from: [S.PENDING], actor: 'APPROVER', verb: 'approve' },
  REJECT: { from: [S.PENDING], actor: 'APPROVER', to: S.REJECTED, commentRequired: true, verb: 'reject' },
  SEND_BACK: { from: [S.PENDING], actor: 'APPROVER', to: S.SENT_BACK, commentRequired: true, verb: 'send back' },
  RESUBMIT: { from: [S.SENT_BACK], actor: 'OWNER', to: S.PENDING, verb: 'resubmit' },
  WITHDRAW: { from: [S.PENDING, S.SENT_BACK], actor: 'OWNER', to: S.WITHDRAWN, verb: 'withdraw' },
  CANCEL: {
    from: [S.APPROVED],
    actor: 'OWNER',
    to: S.CANCELLED,
    verb: 'cancel',
    guard: (r, now) => r.type === REQUEST_TYPES.LEAVE && startOfDay(now) < startOfDay(r.startDate),
    guardMessage: 'Only an approved leave can be cancelled, and only before its start date',
  },
});

const ownerIdOf = (r) => String(r.owner?._id || r.owner);
const approverIdOf = (r) => (r.currentApprover ? String(r.currentApprover._id || r.currentApprover) : null);

/** Who is the caller relative to this request? */
async function actorContext(request, user, now = new Date()) {
  const uid = String(user._id);
  const approverId = approverIdOf(request);
  const isOwner = ownerIdOf(request) === uid;
  let isApprover = false;
  let onBehalfOf = null;
  if (request.status === S.PENDING && approverId) {
    if (approverId === uid) isApprover = true;
    else if (await delegationService.isActiveDelegate(approverId, uid, now)) {
      isApprover = true;
      onBehalfOf = approverId;
    }
  }
  return { isOwner, isApprover, onBehalfOf };
}

function isAllowed(action, request, ctx, now = new Date()) {
  const rule = RULES[action];
  if (!rule.from.includes(request.status)) return false;
  if (rule.actor === 'OWNER' && !ctx.isOwner) return false;
  if (rule.actor === 'APPROVER' && !ctx.isApprover) return false;
  if (rule.guard && !rule.guard(request, now)) return false;
  return true;
}

/** Actions the caller may take right now — drives the RoleAwareActionBar on the client. */
function allowedActions(request, ctx, now = new Date()) {
  return Object.keys(RULES).filter((a) => isAllowed(a, request, ctx, now));
}

function assertAllowed(action, request, ctx, { comment, now = new Date() } = {}) {
  const rule = RULES[action];
  if (!rule) throw AppError.badRequest(`Unknown action ${action}`, { action: 'Unknown action' });
  if (!rule.from.includes(request.status)) {
    throw AppError.conflict(`You cannot ${rule.verb} a request that is ${request.status.replace('_', ' ').toLowerCase()}`);
  }
  if (rule.actor === 'OWNER' && !ctx.isOwner) throw AppError.forbidden(`Only the owner can ${rule.verb} this request`);
  if (rule.actor === 'APPROVER' && !ctx.isApprover) {
    throw AppError.forbidden('Only the approver of the current step (or their active delegate) can act on this request');
  }
  if (rule.guard && !rule.guard(request, now)) throw AppError.conflict(rule.guardMessage);
  if (rule.commentRequired && !(comment && comment.trim())) {
    throw AppError.badRequest(`A comment is required to ${rule.verb}`, { comment: `A comment is required to ${rule.verb}` });
  }
}

function assertVersion(request, version) {
  if (version !== undefined && version !== request.version) {
    throw AppError.conflict('This request was changed by someone else. Refresh to see the latest version.');
  }
}

/** Snapshot workflow steps into a request (used on raise and resubmit). */
function buildSteps(workflowSteps) {
  return workflowSteps.map((s) => ({
    name: s.name || '',
    approverType: s.approverType,
    role: s.role,
    condition: s.condition ? { field: s.condition.field, operator: s.condition.operator, value: s.condition.value } : null,
    timeoutMinutes: s.timeout.unit === 'HOURS' ? s.timeout.value * 60 : s.timeout.value,
    status: 'WAITING',
  }));
}

/** Move the request into step `index`: resolve the approver and set the escalation deadline. */
async function enterStep(request, index, now = new Date()) {
  const owner = request.populated('owner') ? request.owner : await User.findById(request.owner);
  const step = request.steps[index];
  const assignee = await approverService.resolveAssignee(step, owner);
  step.assignee = assignee;
  step.originalAssignee = assignee;
  step.status = 'IN_PROGRESS';
  step.enteredAt = now;
  step.escalated = false;
  request.currentStepIndex = index;
  request.currentApprover = assignee;
  request.stepDeadline = addMinutes(now, step.timeoutMinutes);
  return assignee;
}

/** Persist all in-memory changes iff nobody changed the request meanwhile. */
async function commit(request) {
  const plain = request.toObject({ depopulate: true });
  const { _id, version, createdAt, __v, ...fields } = plain;
  fields.updatedAt = new Date();
  const saved = await Request.findOneAndUpdate({ _id, version }, { $set: fields, $inc: { version: 1 } }, { new: true });
  if (!saved) throw AppError.conflict('This request was changed by someone else. Refresh to see the latest version.');
  return saved;
}

async function notifyAssignee(request, assigneeId, extra = '') {
  await notificationService.notify(assigneeId, {
    type: NOTIFICATION_TYPES.ASSIGNMENT,
    title: 'New request awaiting your approval',
    message: `A ${request.type.toLowerCase()} request needs your decision${extra}.`,
    link: linkTo(request),
  });
}

/** Approve / Reject / Send back by the current approver or their delegate. */
async function act(user, request, { action, comment, version }, now = new Date()) {
  assertVersion(request, version);
  const ctx = await actorContext(request, user, now);
  assertAllowed(action, request, ctx, { comment, now });

  const idx = request.currentStepIndex;
  const step = request.steps[idx];
  const fromStatus = request.status;
  let deducted = 0;
  let nextAssignee = null;

  step.decidedBy = user._id;
  step.onBehalfOf = ctx.onBehalfOf;
  step.decidedAt = now;
  if (comment) request.lastComment = comment;

  if (action === 'APPROVE') {
    step.status = 'APPROVED';
    if (idx + 1 < request.steps.length) {
      nextAssignee = await enterStep(request, idx + 1, now);
    } else {
      request.status = S.APPROVED;
      request.currentApprover = null;
      request.stepDeadline = null;
      if (request.type === REQUEST_TYPES.LEAVE) {
        const res = await User.updateOne({ _id: request.owner, leaveBalance: { $gte: request.days } }, { $inc: { leaveBalance: -request.days } });
        if (!res.modifiedCount) throw AppError.conflict('The employee no longer has enough leave balance for this request');
        deducted = request.days;
      }
    }
  } else {
    request.status = RULES[action].to;
    request.currentApprover = null;
    request.stepDeadline = null;
  }

  let saved;
  try {
    saved = await commit(request);
  } catch (err) {
    if (deducted) await User.updateOne({ _id: request.owner }, { $inc: { leaveBalance: deducted } });
    throw err;
  }

  await auditService.record({
    entityType: ENTITY_TYPES.REQUEST,
    entityId: saved._id,
    action: ACTIONS[action],
    actor: user,
    onBehalfOf: ctx.onBehalfOf,
    fromStatus,
    toStatus: saved.status,
    stepIndex: idx,
    comment,
    details: { step: stepLabel(step), ...(nextAssignee ? { nextStep: stepLabel(saved.steps[idx + 1]) } : {}), ...(deducted ? { leaveDeducted: deducted } : {}) },
  });

  const owner = ownerIdOf(saved);
  const kind = saved.type.toLowerCase();
  const messages = {
    APPROVE: () => (saved.status === S.APPROVED
      ? ['Request approved', `Your ${kind} request has been fully approved.`]
      : ['Request moved to the next step', `Your ${kind} request was approved at "${stepLabel(step)}" and moved to "${stepLabel(saved.steps[idx + 1])}".`]),
    REJECT: () => ['Request rejected', `Your ${kind} request was rejected: ${comment}`],
    SEND_BACK: () => ['Request sent back', `Your ${kind} request was sent back for changes: ${comment}`],
  };
  const [title, message] = messages[action]();
  await notificationService.notify(owner, { type: NOTIFICATION_TYPES.DECISION, title, message, link: linkTo(saved) });
  if (nextAssignee) await notifyAssignee(saved, nextAssignee);
  return saved;
}

async function withdraw(user, request, { version } = {}, now = new Date()) {
  assertVersion(request, version);
  const ctx = await actorContext(request, user, now);
  assertAllowed('WITHDRAW', request, ctx, { now });
  const fromStatus = request.status;
  const previousApprover = approverIdOf(request);
  request.status = S.WITHDRAWN;
  request.currentApprover = null;
  request.stepDeadline = null;
  const saved = await commit(request);
  await auditService.record({ entityType: ENTITY_TYPES.REQUEST, entityId: saved._id, action: ACTIONS.WITHDRAW, actor: user, fromStatus, toStatus: saved.status });
  if (previousApprover) {
    await notificationService.notify(previousApprover, { type: NOTIFICATION_TYPES.DECISION, title: 'Request withdrawn', message: `${user.name} withdrew a ${saved.type.toLowerCase()} request.`, link: linkTo(saved) });
  }
  return saved;
}

async function cancel(user, request, { version, comment } = {}, now = new Date()) {
  assertVersion(request, version);
  const ctx = await actorContext(request, user, now);
  assertAllowed('CANCEL', request, ctx, { now });
  request.status = S.CANCELLED;
  const saved = await commit(request);
  await User.updateOne({ _id: request.owner }, { $inc: { leaveBalance: request.days } });
  await auditService.record({ entityType: ENTITY_TYPES.REQUEST, entityId: saved._id, action: ACTIONS.CANCEL, actor: user, fromStatus: S.APPROVED, toStatus: S.CANCELLED, comment, details: { leaveRestored: request.days } });
  return saved;
}

/**
 * Resubmit after send back: caller has already applied validated edits to `request`.
 * Workflow is re-evaluated and restarts from step 1; earlier approvals no longer count.
 */
async function resubmit(user, request, workflowSteps, { version } = {}, now = new Date()) {
  assertVersion(request, version);
  const ctx = await actorContext(request, user, now);
  assertAllowed('RESUBMIT', request, ctx, { now });
  request.steps = buildSteps(workflowSteps);
  request.status = S.PENDING;
  const assignee = await enterStep(request, 0, now);
  const saved = await commit(request);
  await auditService.record({ entityType: ENTITY_TYPES.REQUEST, entityId: saved._id, action: ACTIONS.RESUBMIT, actor: user, fromStatus: S.SENT_BACK, toStatus: S.PENDING, stepIndex: 0, details: { step: stepLabel(saved.steps[0]) } });
  await notifyAssignee(saved, assignee, ' (resubmitted)');
  return saved;
}

module.exports = { RULES, actorContext, allowedActions, assertAllowed, buildSteps, enterStep, commit, act, withdraw, cancel, resubmit };
