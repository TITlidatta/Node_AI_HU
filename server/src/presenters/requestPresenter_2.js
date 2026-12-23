/**
 * @layer presenter
 * @module requestPresenter
 * @spec 2.2 MyRequests rows · 3.2 RequestDetail payload (steps, current step, allowed actions)
 */
const userRef = (u) => (u && u._id ? { id: u._id.toString(), name: u.name, email: u.email, role: u.role } : u ? { id: String(u) } : null);

const POPULATE = [
  { path: 'owner', select: 'name email role manager' },
  { path: 'currentApprover', select: 'name email role' },
  { path: 'steps.assignee', select: 'name email role' },
  { path: 'steps.originalAssignee', select: 'name email role' },
  { path: 'steps.decidedBy', select: 'name email role' },
  { path: 'steps.onBehalfOf', select: 'name email role' },
];

function stepLabel(step) {
  if (step.name) return step.name;
  return step.approverType === 'REPORTING_MANAGER' ? 'Reporting manager' : `${step.role} approval`;
}

function summary(r) {
  const step = r.status === 'PENDING' ? r.steps[r.currentStepIndex] : null;
  return {
    id: r._id.toString(),
    number: r.number ?? null,
    type: r.type,
    status: r.status,
    owner: userRef(r.owner),
    startDate: r.startDate || null,
    endDate: r.endDate || null,
    days: r.days ?? null,
    amount: r.amount ?? null,
    category: r.category || null,
    expenseDate: r.expenseDate || null,
    reason: r.reason,
    totalSteps: r.steps.length,
    currentStep: step
      ? {
          index: r.currentStepIndex,
          name: stepLabel(step),
          approver: userRef(r.currentApprover),
          deadline: r.stepDeadline,
          enteredAt: step.enteredAt || null,
          timeoutMinutes: step.timeoutMinutes,
          escalated: step.escalated,
        }
      : null,
    lastComment: r.lastComment || null,
    version: r.version,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

function detail(r, extras = {}) {
  return {
    ...summary(r),
    steps: r.steps.map((s, i) => ({
      index: i,
      name: stepLabel(s),
      approverType: s.approverType,
      role: s.role || null,
      condition: s.condition || null,
      status: s.status,
      assignee: userRef(s.assignee),
      originalAssignee: userRef(s.originalAssignee),
      timeoutMinutes: s.timeoutMinutes,
      enteredAt: s.enteredAt || null,
      escalated: s.escalated,
      escalatedAt: s.escalatedAt || null,
      decidedBy: userRef(s.decidedBy),
      onBehalfOf: userRef(s.onBehalfOf),
      decidedAt: s.decidedAt || null,
    })),
    ...extras,
  };
}

/** Client URL of a request (uses the short number when it has one) */
const linkTo = (r) => `/requests/${r.number || r._id}`;

module.exports = { summary, detail, stepLabel, userRef, linkTo, POPULATE };
