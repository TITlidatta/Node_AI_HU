/**
 * @layer service
 * @module authService
 * @spec 1.3 Registration (always EMPLOYEE, no manager, balance 0), login, logout · 5.4 async email check
 */
const { hashPassword, verifyPassword } = require('../utils/password_1');
const jwt = require('jsonwebtoken');
const env = require('../config/env_1');
const User = require('../models/User_1');
const AppError = require('../utils/AppError_1');
const { ROLES } = require('../constants/enums_1');

function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role, tv: user.tokenVersion || 0 }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

/** Only name / email / password are read; role and manager in the body are ignored by design. */
async function register({ name, email, password }) {
  if (await User.exists({ email })) {
    throw new AppError(409, 'An account with this email already exists', {
      fieldErrors: { email: 'This email is already registered' },
    });
  }
  const passwordHash = await hashPassword(password);
  const user = await User.create({ name, email, passwordHash, role: ROLES.EMPLOYEE, manager: null, leaveBalance: 0 });
  return user.toPublic();
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash +tokenVersion').populate('manager', 'name email');
  const ok = user && (await verifyPassword(password, user.passwordHash));
  if (!ok) throw AppError.unauthorized('Invalid email or password');
  return { token: signToken(user), user: user.toPublic() };
}

/** Revokes every token issued so far for this user. */
async function logout(user) {
  await User.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } });
}

async function me(user) {
  const fresh = await User.findById(user._id).populate('manager', 'name email');
  return fresh.toPublic();
}

async function isEmailAvailable(email) {
  return { available: !(await User.exists({ email })) };
}

module.exports = { register, login, logout, me, isEmailAvailable, signToken };
