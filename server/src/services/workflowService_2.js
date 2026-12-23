/**
 * @layer service
 * @module workflowService
 * @spec 2.1 Workflow CRUD + server-side evaluation that selects the steps that apply to a request
 */
const Workflow = require('../models/Workflow_2');
const Request = require('../models/Request_2');
const User = require('../models/User_1');
const approverService = require('./approverService_2');
const AppError = require('../utils/AppError_1');
const auditService = require('./auditService_3');
const { parsePagination, paginate } = require('../utils/pagination_2');
const { CONDITION_FIELDS, ACTIONS, ENTITY_TYPES, REQUEST_STATUS } = require('../constants/enums_1');

const OPERATORS = {
  gt: (a, b) => a > b,
  gte: (a, b) => a >= b,
  lt: (a, b) => a < b,
  lte: (a, b) => a <= b,
  eq: (a, b) => a === b,
};

/** True when a step's condition holds for the given request data (no condition = always). */
function matchesCondition(condition, data) {
  if (!condition) return true;
  const actual = Number(data[condition.field]);
  if (Number.isNaN(actual)) return false;
  const op = OPERATORS[condition.operator];
  return op ? op(actual, condition.value) : false;
}

/** Selects, in order, the workflow steps that apply to `data` (e.g. { days: 5 } or { amount: 1200 }). */
function evaluate(workflow, data) {
  return workflow.steps.filter((s) => matchesCondition(s.condition, data));
}

/** Cross-field rules: condition fields must suit the type; at least one unconditional step. */
function assertStepRules(requestType, steps) {
  const allowed = CONDITION_FIELDS[requestType] || [];
  const fieldErrors = {};
  steps.forEach((s, i) => {
    if (s.condition && !allowed.includes(s.condition.field)) {
      fieldErrors[`steps.${i}.condition.field`] = `Must be one of: ${allowed.join(', ')}`;
    }
  });
  if (!steps.some((s) => !s.condition)) {
    fieldErrors.steps = 'At least one step must apply to every request (have no condition)';
  }
  if (Object.keys(fieldErrors).length) throw AppError.badRequest('Invalid workflow configuration', fieldErrors);
}

async function list(query) {
  const p = parsePagination(query, { allowedSort: ['requestType', 'name', 'updatedAt'], defaultSort: 'requestType,asc' });
  const filter = {};
  if (query.requestType) filter.requestType = query.requestType;
  if (query.search) filter.name = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const [page, open] = await Promise.all([
    paginate(Workflow, filter, p, { map: (w) => w.toPublic() }),
    Request.aggregate([{ $match: { status: REQUEST_STATUS.PENDING } }, { $group: { _id: '$type', n: { $sum: 1 } } }]),
  ]);
  const inProgress = Object.fromEntries(open.map((o) => [o._id, o.n]));
  return { ...page, items: page.items.map((w) => ({ ...w, inProgress: inProgress[w.requestType] || 0 })) };
}

const timeoutMinutes = (t) => (t.unit === 'HOURS' ? t.value * 60 : t.value);

/**
 * The exact chain a request with these values would go through, resolved to people, so the
 * request form can show it before submitting. Uses the same evaluate() as raising a request.
 */
async function preview(user, { type, days = 0, amount = 0 }) {
  const workflow = await getForType(type);
  const owner = await User.findById(user._id).populate('manager', 'name email role');
  const base = { type, hasManager: Boolean(owner.manager), manager: owner.manager ? { id: String(owner.manager._id), name: owner.manager.name } : null };
  if (!workflow) return { ...base, configured: false, name: null, steps: [], skipped: [] };
  const data = { days: Number(days), amount: Number(amount) };
  const describe = async (s, applies) => {
    let approver = null;
    if (applies && owner.manager !== null) {
      try {
        const id = await approverService.resolveAssignee(s, { _id: owner._id, manager: owner.manager?._id || null });
        const u = await User.findById(id).select('name email role');
        approver = u ? { id: String(u._id), name: u.name, role: u.role } : null;
      } catch {
        approver = null;
      }
    }
    return {
      id: String(s._id),
      name: s.name || '',
      approverType: s.approverType,
      role: s.role || null,
      condition: s.condition ? { field: s.condition.field, operator: s.condition.operator, value: s.condition.value } : null,
      timeoutMinutes: timeoutMinutes(s.timeout),
      approver,
    };
  };
  const steps = [];
  const skipped = [];
  for (const s of workflow.steps) {
    const applies = matchesCondition(s.condition, data);
    // eslint-disable-next-line no-await-in-loop
    (applies ? steps : skipped).push(await describe(s, applies));
  }
  return { ...base, configured: true, name: workflow.name, steps, skipped };
}

async function get(id) {
  const wf = await Workflow.findById(id);
  if (!wf) throw AppError.notFound('Workflow not found');
  return wf.toPublic();
}

async function getForType(requestType) {
  return Workflow.findOne({ requestType });
}

async function create(admin, body) {
  assertStepRules(body.requestType, body.steps);
  if (await Workflow.exists({ requestType: body.requestType })) {
    throw new AppError(409, 'A workflow for this request type already exists', {
      fieldErrors: { requestType: 'Already configured: edit the existing workflow' },
    });
  }
  const wf = await Workflow.create({ ...body, updatedBy: admin._id });
  await auditService.record({ entityType: ENTITY_TYPES.WORKFLOW, entityId: wf._id, action: ACTIONS.WORKFLOW_CREATED, actor: admin, details: { requestType: wf.requestType, steps: body.steps.length } });
  return wf.toPublic();
}

async function update(admin, id, body) {
  const wf = await Workflow.findById(id);
  if (!wf) throw AppError.notFound('Workflow not found');
  if (body.version !== undefined && body.version !== wf.__v) {
    throw AppError.conflict('This workflow was changed by someone else. Reload it and try again.');
  }
  assertStepRules(wf.requestType, body.steps);
  wf.name = body.name;
  wf.steps = body.steps;
  wf.updatedBy = admin._id;
  await wf.save(); // optimisticConcurrency bumps __v and rejects stale saves
  await auditService.record({ entityType: ENTITY_TYPES.WORKFLOW, entityId: wf._id, action: ACTIONS.WORKFLOW_UPDATED, actor: admin, details: { requestType: wf.requestType, steps: body.steps.length } });
  return wf.toPublic();
}

module.exports = { list, get, getForType, create, update, evaluate, matchesCondition, assertStepRules, preview };
