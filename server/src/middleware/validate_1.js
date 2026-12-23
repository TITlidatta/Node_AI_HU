/**
 * @layer middleware
 * @module validate
 * @spec 1.2 Request validation middleware → 400 with per-field errors (same shape for every endpoint)
 */
const AppError = require('../utils/AppError_1');

/**
 * @param {{ body?: import('joi').Schema, query?: import('joi').Schema, params?: import('joi').Schema }} schemas
 */
const validate = (schemas) => (req, _res, next) => {
  const fieldErrors = {};
  for (const part of ['params', 'query', 'body']) {
    const schema = schemas[part];
    if (!schema) continue;
    const { value, error } = schema.validate(req[part] ?? {}, {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });
    if (error) {
      for (const d of error.details) {
        const key = d.path.join('.') || part;
        if (!fieldErrors[key]) fieldErrors[key] = d.message.replace(/["]/g, '');
      }
    } else if (part === 'query') {
      // req.query is a getter in Express 5-style setups; assign safely
      Object.defineProperty(req, 'query', { value, writable: true, configurable: true });
    } else {
      req[part] = value;
    }
  }
  if (Object.keys(fieldErrors).length) {
    return next(AppError.badRequest('Please correct the highlighted fields', fieldErrors));
  }
  return next();
};

module.exports = validate;
