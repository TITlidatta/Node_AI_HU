/**
 * @layer service
 * @module escalationService
 * @spec 3.3 Scheduled auto-escalation: runs on the server (no user needs to open the app), once per step
 *
 * Design: a server-side interval scans PENDING requests whose `stepDeadline` has passed.
 * Each escalation is a single conditional update (version + step.escalated=false), so even with
 * several server instances or overlapping runs a step is escalated at most once.
 */
const Request = require('../models/Request_2');
const User = require('../models/User_1');
const auditService = require('./auditService_3');
const notificationService = require('./notificationService_4');
const approverService = require('./approverService_2');
const { stepLabel, linkTo } = require('../presenters/requestPresenter_2');
const { REQUEST_STATUS: S, ACTIONS, ENTITY_TYPES, NOTIFICATION_TYPES } = require('../constants/enums_1');

async function escalateOne(r, now) {
  const idx = r.currentStepIndex;
  const step = r.steps[idx];
  if (!step || step.escalated) return false;
  const fromApprover = r.currentApprover;
  const target = await approverService.escalationTarget(fromApprover, r.owner);

  const set = { [`steps.${idx}.escalated`]: true, [`steps.${idx}.escalatedAt`]: now, stepDeadline: null, updatedAt: now };
  if (target) {
    set.currentApprover = target;
    set[`steps.${idx}.assignee`] = target;
  }
  const updated = await Request.findOneAndUpdate(
    { _id: r._id, version: r.version, status: S.PENDING, currentStepIndex: idx, [`steps.${idx}.escalated`]: { $ne: true } },
    { $set: set, $inc: { version: 1 } },
    { new: true }
  );
  if (!updated) return false;

  const [fromUser, toUser] = await Promise.all([User.findById(fromApprover).select('name'), target ? User.findById(target).select('name') : null]);
  await auditService.record({
    entityType: ENTITY_TYPES.REQUEST,
    entityId: r._id,
    action: ACTIONS.ESCALATE,
    actor: null,
    fromStatus: S.PENDING,
    toStatus: S.PENDING,
    stepIndex: idx,
    comment: `Step "${stepLabel(step)}" exceeded its ${step.timeoutMinutes}-minute timeout`,
    details: { from: fromUser ? { id: String(fromApprover), name: fromUser.name } : null, to: toUser ? { id: String(target), name: toUser.name } : null },
  });
  const link = linkTo(r);
  if (target) {
    await notificationService.notify(target, { type: NOTIFICATION_TYPES.ESCALATION, title: 'Request escalated to you', message: `A ${r.type.toLowerCase()} request was escalated to you after ${fromUser ? fromUser.name : 'the approver'} did not respond in time.`, link });
  }
  await notificationService.notify(r.owner, { type: NOTIFICATION_TYPES.ESCALATION, title: 'Your request was escalated', message: `Your ${r.type.toLowerCase()} request was escalated${toUser ? ` to ${toUser.name}` : ''} because the approver did not respond in time.`, link });
  return true;
}

/** Escalate every overdue step. Returns how many requests were escalated. */
async function escalateDue(now = new Date()) {
  const due = await Request.find({ status: S.PENDING, stepDeadline: { $ne: null, $lte: now } }).sort({ stepDeadline: 1 }).limit(200);
  let count = 0;
  for (const r of due) {
    // eslint-disable-next-line no-await-in-loop
    if (await escalateOne(r, now)) count += 1;
  }
  return count;
}

let timer = null;
let running = false;

function start(intervalMs, logger = console) {
  if (timer) return timer;
  timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const n = await escalateDue();
      if (n) logger.info(`[escalation] escalated ${n} request(s)`);
    } catch (err) {
      logger.error('[escalation] run failed', err);
    } finally {
      running = false;
    }
  }, intervalMs);
  if (timer.unref) timer.unref();
  return timer;
}

function stop() {
  if (timer) clearInterval(timer);
  timer = null;
}

module.exports = { escalateDue, start, stop };
