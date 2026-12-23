/**
 * @layer middleware
 * @module authenticate
 * @spec 1.2 JWT verification middleware → 401 for missing / invalid / expired / revoked token
 */
const jwt = require('jsonwebtoken');
const env = require('../config/env_1');
const User = require('../models/User_1');
const AppError = require('../utils/AppError_1');

async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw AppError.unauthorized('Missing authentication token');

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch (err) {
      throw AppError.unauthorized(
        err.name === 'TokenExpiredError' ? 'Your session has expired. Please sign in again.' : 'Invalid authentication token'
      );
    }

    // Re-read the user so role changes and logout take effect immediately.
    const user = await User.findById(payload.sub).select('+tokenVersion');
    if (!user || user.tokenVersion !== payload.tv) {
      throw AppError.unauthorized('Your session is no longer valid. Please sign in again.');
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = authenticate;
