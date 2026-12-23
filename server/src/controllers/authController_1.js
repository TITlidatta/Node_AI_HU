/**
 * @layer controller
 * @module authController
 * @spec 1.3 POST /auth/register, /auth/login, /auth/logout (204), GET /auth/me · 5.4 GET /auth/email-available
 */
const authService = require('../services/authService_1');

exports.register = async (req, res) => res.status(201).json(await authService.register(req.body));
exports.login = async (req, res) => res.json(await authService.login(req.body));
exports.logout = async (req, res) => {
  await authService.logout(req.user);
  res.status(204).end();
};
exports.me = async (req, res) => res.json(await authService.me(req.user));
exports.emailAvailable = async (req, res) => res.json(await authService.isEmailAvailable(req.query.email));
