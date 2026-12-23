/**
 * @layer validator
 * @module workflowSchemas
 * @spec 2.1 Validation of workflow configuration (≥1 step, ≥1 unconditional step, valid approver/condition/timeout)
 */
const { Joi, paginationQuery } = require('./common_1');
const {
  REQUEST_TYPES,
  APPROVER_TYPES,
  ROLES,
  CONDITION_OPERATORS,
  TIMEOUT_UNITS,
} = require('../constants/enums_1');

const step = Joi.object({
  name: Joi.string().trim().max(60).allow('').label('Step name'),
  approverType: Joi.string().valid(...Object.values(APPROVER_TYPES)).required().label('Approver'),
  role: Joi.when('approverType', {
    is: APPROVER_TYPES.ROLE,
    then: Joi.string().valid(ROLES.MANAGER, ROLES.HR, ROLES.ADMIN).required().label('Approver role'),
    otherwise: Joi.valid(null).default(null),
  }),
  condition: Joi.object({
    field: Joi.string().required().label('Condition field'),
    operator: Joi.string().valid(...CONDITION_OPERATORS).required().label('Condition operator'),
    value: Joi.number().min(0).required().label('Condition value'),
  })
    .allow(null)
    .default(null),
  timeout: Joi.object({
    value: Joi.number().integer().min(1).max(10000).required().label('Timeout'),
    unit: Joi.string().valid(...Object.values(TIMEOUT_UNITS)).required().label('Timeout unit'),
  }).required(),
});

const base = {
  name: Joi.string().trim().min(3).max(80).required().label('Workflow name'),
  steps: Joi.array().items(step).min(1).max(10).required().label('Steps').messages({
    'array.min': 'A workflow needs at least one step',
  }),
};

// Cross-field rules (condition field per type, one unconditional step) live in workflowService.assertStepRules

const create = Joi.object({
  requestType: Joi.string().valid(...Object.values(REQUEST_TYPES)).required().label('Request type'),
  ...base,
});

const update = Joi.object({
  ...base,
  version: Joi.number().integer().min(0),
});

const listQuery = Joi.object({ ...paginationQuery, requestType: Joi.string().valid(...Object.values(REQUEST_TYPES)) });

/** Live approval-path preview on the request form */
const previewQuery = Joi.object({
  type: Joi.string().valid(...Object.values(REQUEST_TYPES)).required().label('Request type'),
  days: Joi.number().min(0),
  amount: Joi.number().min(0),
});

module.exports = { create, update, listQuery, previewQuery };
