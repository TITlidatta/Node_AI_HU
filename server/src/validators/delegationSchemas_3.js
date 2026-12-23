/**
 * @layer validator
 * @module delegationSchemas
 * @spec 3.3 DelegationForm validation (delegate, date range)
 */
const { Joi, objectId, paginationQuery } = require('./common_1');

const create = Joi.object({
  delegateId: objectId.required().label('Delegate'),
  startDate: Joi.date().iso().required().label('Start date'),
  endDate: Joi.date().iso().min(Joi.ref('startDate')).required().label('End date').messages({
    'date.min': 'End date must be on or after the start date',
  }),
  reason: Joi.string().trim().max(200).allow('').label('Reason'),
});

const listQuery = Joi.object({ ...paginationQuery, scope: Joi.string().valid('given', 'received', 'all') });

module.exports = { create, listQuery };
