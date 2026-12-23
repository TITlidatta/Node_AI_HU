/**
 * @layer controller
 * @module workflowController
 * @spec 2.1 GET/POST /workflows, GET/PUT /workflows/{id} · 2.2 GET /workflows/preview (approval path preview)
 */
const workflowService = require('../services/workflowService_2');

exports.preview = async (req, res) => res.json(await workflowService.preview(req.user, req.query));
exports.list = async (req, res) => res.json(await workflowService.list(req.query));
exports.get = async (req, res) => res.json(await workflowService.get(req.params.id));
exports.create = async (req, res) => res.status(201).json(await workflowService.create(req.user, req.body));
exports.update = async (req, res) => res.json(await workflowService.update(req.user, req.params.id, req.body));
