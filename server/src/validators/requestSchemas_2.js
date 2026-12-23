/**
 * @layer validator
 * @module requestSchemas
 * @spec 2.2 RequestForm fields change by type, validated on the server · 3.1 action payloads
 */
const { Joi, objectId, paginationQuery } = require('./common_1');
const { REQUEST_TYPES, REQUEST_STATUS, EXPENSE_CATEGORIES } = require('../constants/enums_1');

const reason = Joi.string().trim().min(5).max(500).label('Reason');

const dateRange = {
  startDate: Joi.date().iso().required().label('Start date'),
  endDate: Joi.date().iso().min(Joi.ref('startDate')).required().label('End date').messages({
    'date.min': 'End date must be on or after the start date',
  }),
};

const payload = Joi.object({
  type: Joi.string().valid(...Object.values(REQUEST_TYPES)).required().label('Request type'),
  reason: reason.required(),
  startDate: Joi.when('type', { is: Joi.valid('LEAVE', 'WFH'), then: dateRange.startDate, otherwise: Joi.forbidden() }),
  endDate: Joi.when('type', { is: Joi.valid('LEAVE', 'WFH'), then: dateRange.endDate, otherwise: Joi.forbidden() }),
  amount: Joi.when('type', {
    is: 'EXPENSE',
    then: Joi.number().positive().max(1000000).precision(2).required().label('Amount'),
    otherwise: Joi.forbidden(),
  }),
  category: Joi.when('type', {
    is: 'EXPENSE',
    then: Joi.string().valid(...EXPENSE_CATEGORIES).required().label('Category'),
    otherwise: Joi.forbidden(),
  }),
  expenseDate: Joi.when('type', {
    is: 'EXPENSE',
    then: Joi.date().iso().max('now').required().label('Expense date').messages({ 'date.max': 'Expense date cannot be in the future' }),
    otherwise: Joi.forbidden(),
  }),
  version: Joi.number().integer().min(0),
});

const action = Joi.object({
  action: Joi.string().valid('APPROVE', 'REJECT', 'SEND_BACK').required().label('Action'),
  comment: Joi.when('action', {
    is: Joi.valid('REJECT', 'SEND_BACK'),
    then: Joi.string().trim().min(3).max(500).required().label('Comment').messages({
      'any.required': 'A comment is required to reject or send back',
      'string.empty': 'A comment is required to reject or send back',
    }),
    otherwise: Joi.string().trim().max(500).allow(''),
  }),
  version: Joi.number().integer().min(0),
});

const ownerAction = Joi.object({ version: Joi.number().integer().min(0), comment: Joi.string().trim().max(500).allow('') });

const status = Joi.string().valid(...Object.values(REQUEST_STATUS));
const type = Joi.string().valid(...Object.values(REQUEST_TYPES));

const listQuery = Joi.object({ ...paginationQuery, status, type, from: Joi.date().iso(), to: Joi.date().iso() });

const inboxQuery = Joi.object({
  ...paginationQuery,
  type,
  scope: Joi.string().valid('all', 'mine', 'delegated', 'decided'),
  from: Joi.date().iso(),
  to: Joi.date().iso(),
});

const allQuery = Joi.object({
  ...paginationQuery,
  status,
  type,
  employeeId: objectId,
  from: Joi.date().iso(),
  to: Joi.date().iso(),
});

module.exports = { payload, action, ownerAction, listQuery, inboxQuery, allQuery };
