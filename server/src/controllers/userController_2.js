/**
 * @layer controller
 * @module userController
 * @spec 2.3 GET /users, PUT /users/{id}, GET /leave-balance
 */
const userService = require('../services/userService_2');

exports.list = async (req, res) => res.json(await userService.list(req.query, req.user));
exports.update = async (req, res) => res.json(await userService.update(req.user, req.params.id, req.body));
exports.leaveBalance = async (req, res) => res.json(await userService.leaveBalance(req.user));
