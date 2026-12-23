/**
 * @layer validator
 * @module common
 * @spec 1.2 Shared validation primitives (ids, pagination query) used by every schema
 */
const Joi = require('joi');

const objectId = Joi.string().hex().length(24).messages({ 'string.length': '{{#label}} must be a valid id', 'string.hex': '{{#label}} must be a valid id' });

const idParam = Joi.object({ id: objectId.required() });

/** Requests can be addressed by Mongo id or by their short number (/requests/2041) */
const requestRef = Joi.alternatives().try(Joi.number().integer().min(1), objectId).messages({ 'alternatives.match': 'Request id must be a request number or a valid id' });
const refParam = Joi.object({ id: requestRef.required() });

const paginationQuery = {
  page: Joi.number().integer().min(1),
  size: Joi.number().integer().min(1).max(100),
  sort: Joi.string().pattern(/^[A-Za-z.]+(,(asc|desc))?$/i).messages({ 'string.pattern.base': 'sort must look like field,asc or field,desc' }),
  search: Joi.string().trim().max(100).allow(''),
};

module.exports = { Joi, objectId, idParam, requestRef, refParam, paginationQuery };
