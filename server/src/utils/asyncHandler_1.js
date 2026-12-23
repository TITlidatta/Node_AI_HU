/**
 * @layer util
 * @module asyncHandler
 * @spec 1.2 Route async errors into the global error middleware
 */
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
