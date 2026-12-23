/**
 * @layer middleware
 * @module errorHandler
 * @spec 1.2 Global error-handling middleware: every failure → one consistent JSON error structure
 *
 * Error shape: { status, code, message, fieldErrors?, path, timestamp }
 */
const mongoose = require('mongoose');
const AppError = require('../utils/AppError_1');
const env = require('../config/env_1');

function normalise(err) {
  if (err instanceof AppError) return err;
  if (err instanceof mongoose.Error.ValidationError) {
    const fieldErrors = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
    return AppError.badRequest('Please correct the highlighted fields', fieldErrors);
  }
  if (err instanceof mongoose.Error.CastError) return AppError.badRequest(`Invalid ${err.path}`, { [err.path]: 'Invalid value' });
  if (err instanceof mongoose.Error.VersionError) {
    return AppError.conflict('This record was changed by someone else. Refresh and try again.');
  }
  if (err && err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || { value: 1 })[0];
    return new AppError(409, `A record with this ${field} already exists`, { fieldErrors: { [field]: 'Already exists' } });
  }
  if (err && err.type === 'entity.parse.failed') return AppError.badRequest('Malformed JSON body');
  return null;
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  const known = normalise(err);
  const appErr = known || new AppError(500, 'Something went wrong. Please try again later.');
  if (!known && (!env.isTest || process.env.DEBUG_ERRORS)) console.error(err); // eslint-disable-line no-console
  const body = {
    status: appErr.status,
    code: appErr.code,
    message: appErr.message,
    path: req.originalUrl,
    timestamp: new Date().toISOString(),
  };
  if (appErr.fieldErrors) body.fieldErrors = appErr.fieldErrors;
  res.status(appErr.status).json(body);
}

function notFound(req, _res, next) {
  next(AppError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
}

module.exports = { errorHandler, notFound, normalise };
