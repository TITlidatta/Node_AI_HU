/**
 * @layer util
 * @module constants
 * @spec Display vocabulary for API enums (labels, icons, tones). Business rules live on the server / DB.
 */
export const ROLES = Object.freeze({ EMPLOYEE: 'EMPLOYEE', MANAGER: 'MANAGER', HR: 'HR', ADMIN: 'ADMIN' });
export const ALL_ROLES = Object.values(ROLES);
/** Roles that raise their own requests (Admin cannot) */
export const REQUESTER_ROLES = [ROLES.EMPLOYEE, ROLES.MANAGER, ROLES.HR];

export const ROLE_LABELS = { EMPLOYEE: 'Employee', MANAGER: 'Manager', HR: 'HR', ADMIN: 'Admin' };
export const ROLE_ICONS = { EMPLOYEE: 'user', MANAGER: 'users', HR: 'heart-handshake', ADMIN: 'shield-check' };

export const REQUEST_TYPES = ['LEAVE', 'WFH', 'EXPENSE'];
export const REQUEST_TYPE_LABELS = { LEAVE: 'Leave', WFH: 'WFH', EXPENSE: 'Expense' };
export const REQUEST_TYPE_LONG = { LEAVE: 'Leave', WFH: 'Work from home', EXPENSE: 'Expense claim' };
export const REQUEST_TYPE_ICONS = { LEAVE: 'plane', WFH: 'house', EXPENSE: 'receipt' };

export const STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'SENT_BACK', 'WITHDRAWN', 'CANCELLED'];
export const STATUS_LABELS = {
  PENDING: 'Pending',
  SENT_BACK: 'Sent Back',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
  CANCELLED: 'Cancelled',
  ESCALATED: 'Escalated',
};
/** CSS modifier per status (badge--pending, badge--sent-back …) */
export const STATUS_TONES = {
  PENDING: 'pending',
  SENT_BACK: 'sent-back',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  WITHDRAWN: 'withdrawn',
  CANCELLED: 'cancelled',
  ESCALATED: 'escalated',
};
export const STATUS_MEANING = {
  PENDING: 'Waiting for the approver of the current step',
  APPROVED: 'Every step has approved',
  REJECTED: 'Declined · final',
  SENT_BACK: 'Returned to the requester for changes',
  WITHDRAWN: 'Taken back by the requester · final',
  CANCELLED: 'Approved leave cancelled before it starts · final',
};

export const EXPENSE_CATEGORY_LABELS = {
  TRAVEL: 'Travel',
  MEALS: 'Meals',
  ACCOMMODATION: 'Accommodation',
  SUPPLIES: 'Supplies',
  OTHER: 'Other',
};
/** Leave categories shown on the form (the server stores leave as one type; the category goes into the reason) */
export const LEAVE_CATEGORIES = ['Casual leave', 'Annual leave', 'Sick leave', 'Personal leave'];

/** Audit actions → timeline verb, icon and tone */
export const ACTION_META = {
  CREATED: { label: 'Submitted', verb: 'raised', icon: 'send', tone: 'primary' },
  APPROVE: { label: 'Approved', verb: 'approved', icon: 'circle-check', tone: 'approved' },
  REJECT: { label: 'Rejected', verb: 'rejected', icon: 'circle-x', tone: 'rejected' },
  SEND_BACK: { label: 'Sent back', verb: 'sent the request back', icon: 'corner-up-left', tone: 'sent-back' },
  RESUBMIT: { label: 'Resubmitted', verb: 'edited and resubmitted', icon: 'refresh-cw', tone: 'primary' },
  WITHDRAW: { label: 'Withdrawn', verb: 'withdrew the request', icon: 'corner-up-left', tone: 'withdrawn' },
  CANCEL: { label: 'Cancelled', verb: 'cancelled the leave', icon: 'ban', tone: 'cancelled' },
  ESCALATE: { label: 'Escalated', verb: 'escalated', icon: 'forward', tone: 'escalated' },
  USER_UPDATED: { label: 'User updated', verb: 'updated a user', icon: 'user-cog', tone: 'neutral' },
  MANAGER_CHANGE_REQUESTED: { label: 'Manager request', verb: 'asked for a new manager', icon: 'user-cog', tone: 'neutral' },
  MANAGER_CHANGE_APPROVED: { label: 'Manager approved', verb: 'approved a manager request', icon: 'user-check', tone: 'approved' },
  MANAGER_CHANGE_REJECTED: { label: 'Manager rejected', verb: 'rejected a manager request', icon: 'user-x', tone: 'rejected' },
  WORKFLOW_CREATED: { label: 'Workflow created', verb: 'created a workflow', icon: 'workflow', tone: 'neutral' },
  WORKFLOW_UPDATED: { label: 'Workflow updated', verb: 'updated a workflow', icon: 'workflow', tone: 'neutral' },
  DELEGATION_CREATED: { label: 'Delegated', verb: 'delegated approvals to', icon: 'arrow-right-left', tone: 'primary' },
  DELEGATION_REMOVED: { label: 'Delegation ended', verb: 'ended a delegation', icon: 'arrow-right-left', tone: 'neutral' },
};
export const ACTION_LABELS = Object.fromEntries(Object.entries(ACTION_META).map(([k, v]) => [k, v.label]));
/** Lifecycle actions counted as "Decisions" in timeline filters */
export const DECISION_ACTIONS = ['APPROVE', 'REJECT', 'SEND_BACK'];

export const APPROVER_ROLES = [ROLES.MANAGER, ROLES.HR, ROLES.ADMIN];
export const CONDITION_FIELDS_BY_TYPE = { LEAVE: ['days'], WFH: ['days'], EXPENSE: ['amount'] };
export const CONDITION_FIELD_LABELS = { days: 'Days', amount: 'Amount' };
export const OPERATOR_SYMBOLS = { gt: '>', gte: '≥', lt: '<', lte: '≤', eq: '=' };
/** The operator that describes when a step is skipped (the opposite of its condition) */
export const OPERATOR_INVERSE = { gt: 'lte', gte: 'lt', lt: 'gte', lte: 'gt', eq: 'eq' };

/** Quick replies offered in the comment composer */
export const QUICK_REPLIES = ['Dates clash with release', 'Needs the bill', 'Check with HR'];

export const PAGE_SIZES = [5, 10, 20, 50];

export const toOptions = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));
