/**
 * @layer controller
 * @module managerRequestController
 * @spec 2.3 POST/GET /manager-change-requests, POST /manager-change-requests/{id}/decision
 */
const managerRequestService = require('../services/managerRequestService_2');

exports.create = async (req, res) => res.status(201).json(await managerRequestService.create(req.user, req.body));
exports.list = async (req, res) => res.json(await managerRequestService.list(req.user, req.query));
exports.decide = async (req, res) => res.json(await managerRequestService.decide(req.user, req.params.id, req.body));
