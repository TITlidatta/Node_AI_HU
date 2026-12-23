/**
 * @layer middleware
 * @module authorize
 * @spec 1.4 Server-side role-check middleware → 403 when the role is not allowed
 */
const AppError = require('../utils/AppError_1');

/** @param {...string} roles allowed roles */
const authorize = (...roles) => (req, _res, next) => {
  if (!req.user) return next(AppError.unauthorized());
  if (!roles.includes(req.user.role)) {
    return next(AppError.forbidden('Your role does not have access to this resource'));
  }
  return next();
};

module.exports = authorize;
