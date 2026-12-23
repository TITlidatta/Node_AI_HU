/**
 * @layer validator
 * @module auditSchemas
 * @spec 4.2 AuditExplorer filters
 */
const { Joi, objectId, paginationQuery } = require('./common_1');
const { ACTIONS, ENTITY_TYPES } = require('../constants/enums_1');

const listQuery = Joi.object({
  ...paginationQuery,
  action: Joi.string().valid(...Object.values(ACTIONS)),
  entityType: Joi.string().valid(...Object.values(ENTITY_TYPES)),
  actorId: objectId,
  requestNumber: Joi.number().integer().min(1),
  from: Joi.date().iso(),
  to: Joi.date().iso(),
});

const analyticsQuery = Joi.object({ weeks: Joi.number().integer().min(2).max(26) });

const notificationsQuery = Joi.object({ ...paginationQuery, unread: Joi.boolean() });

module.exports = { listQuery, notificationsQuery, analyticsQuery };
