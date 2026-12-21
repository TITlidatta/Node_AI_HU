const { validationResult } = require('express-validator');

/** Ends the request with 400 and field-level errors if any express-validator rule failed. */
const validate = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  return res.status(400).json({
    success: false,
    message: 'Validation failed',
    errors: result.array({ onlyFirstError: true }).map((err) => ({
      field: err.path,
      location: err.location,
      message: err.msg,
    })),
  });
};

module.exports = validate;
