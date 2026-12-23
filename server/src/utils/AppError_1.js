/**
 * @layer util
 * @module AppError
 * @spec 1.2 One consistent error structure (status + code + message + fieldErrors)
 */
class AppError extends Error {
  /**
   * @param {number} status HTTP status
   * @param {string} message human-readable message
   * @param {{ code?: string, fieldErrors?: Record<string,string> }} [opts]
   */
  constructor(status, message, opts = {}) {
    super(message);
    this.status = status;
    this.code = opts.code || AppError.codeFor(status);
    this.fieldErrors = opts.fieldErrors;
  }

  static codeFor(status) {
    return (
      {
        400: 'VALIDATION_ERROR',
        401: 'UNAUTHENTICATED',
        403: 'FORBIDDEN',
        404: 'NOT_FOUND',
        409: 'CONFLICT',
      }[status] || 'INTERNAL_ERROR'
    );
  }

  static badRequest(message, fieldErrors) {
    return new AppError(400, message, { fieldErrors });
  }
  static unauthorized(message = 'Authentication required') {
    return new AppError(401, message);
  }
  static forbidden(message = 'You are not allowed to perform this action') {
    return new AppError(403, message);
  }
  static notFound(message = 'Resource not found') {
    return new AppError(404, message);
  }
  static conflict(message) {
    return new AppError(409, message);
  }
}

module.exports = AppError;
