const AppError = require('../utils/AppError');

/** Allow the request only when req.user.role is one of `roles`. */
const authorize =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new AppError(`Forbidden: role '${req.user.role}' cannot perform this action`, 403));
    }
    next();
  };

/** Fields each role may change through PATCH /api/projects/:id/bugs/:bugId. */
const BUG_FIELD_PERMISSIONS = {
  reporter: ['title', 'description', 'priority'],
  developer: ['status'],
  admin: ['title', 'description', 'priority', 'status', 'assignedTo', 'tags'],
};

/** Reject (403) a bug update that touches any field the caller's role may not change. */
const restrictBugFields = (req, res, next) => {
  const fields = Object.keys(req.body || {});
  if (fields.length === 0) return next(new AppError('No fields provided to update', 400));

  const allowed = BUG_FIELD_PERMISSIONS[req.user.role] || [];
  const forbidden = fields.filter((field) => !allowed.includes(field));
  if (forbidden.length) {
    return next(
      new AppError(`Forbidden: role '${req.user.role}' cannot update field(s): ${forbidden.join(', ')}`, 403)
    );
  }
  next();
};

/** Reporters may only edit bugs they reported. Runs after loadBug. */
const reporterOwnsBug = (req, res, next) => {
  if (req.user.role === 'reporter' && !req.bug.reportedBy.equals(req.user._id)) {
    return next(new AppError('Forbidden: reporters can only update their own bugs', 403));
  }
  next();
};

/** Owner of req[resourceKey] (by `ownerField`) or an admin. Runs after the resource loader. */
const ownerOrAdmin = (resourceKey, ownerField) => (req, res, next) => {
  const resource = req[resourceKey];
  if (req.user.role === 'admin' || resource[ownerField].equals(req.user._id)) return next();
  next(new AppError(`Forbidden: you can only modify your own ${resourceKey}`, 403));
};

module.exports = { authorize, restrictBugFields, reporterOwnsBug, ownerOrAdmin, BUG_FIELD_PERMISSIONS };
