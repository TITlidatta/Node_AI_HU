/**
 * @layer validator
 * @module userSchemas
 * @spec 2.3 UserEditForm validation (role, reporting manager, leave balance) · user list filters
 */
const { Joi, objectId, paginationQuery } = require('./common_1');
const { ROLES } = require('../constants/enums_1');

const update = Joi.object({
  role: Joi.string().valid(...Object.values(ROLES)).label('Role'),
  managerId: objectId.allow(null).label('Reporting manager'),
  leaveBalance: Joi.number().min(0).max(365).precision(1).label('Leave balance'),
})
  .min(1)
  .messages({ 'object.min': 'Provide at least one field to update' });

const listQuery = Joi.object({
  ...paginationQuery,
  role: Joi.string().valid(...Object.values(ROLES)),
  hasManager: Joi.boolean(),
});

module.exports = { update, listQuery };
