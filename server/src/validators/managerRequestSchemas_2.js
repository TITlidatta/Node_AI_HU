/**
 * @layer validator
 * @module managerRequestSchemas
 * @spec 2.3 ManagerRequestForm + Admin decision (comment required to reject)
 */
const { Joi, objectId, paginationQuery } = require('./common_1');
const { MANAGER_CHANGE_STATUS } = require('../constants/enums_1');

const create = Joi.object({
  requestedManagerId: objectId.required().label('Manager'),
  reason: Joi.string().trim().min(5).max(500).required().label('Reason'),
});

const decision = Joi.object({
  decision: Joi.string().valid('APPROVE', 'REJECT').required().label('Decision'),
  comment: Joi.when('decision', {
    is: 'REJECT',
    then: Joi.string().trim().min(3).max(500).required().label('Comment').messages({
      'any.required': 'A comment is required to reject',
      'string.empty': 'A comment is required to reject',
    }),
    otherwise: Joi.string().trim().max(500).allow(''),
  }),
});

const listQuery = Joi.object({ ...paginationQuery, status: Joi.string().valid(...Object.values(MANAGER_CHANGE_STATUS)) });

module.exports = { create, decision, listQuery };
