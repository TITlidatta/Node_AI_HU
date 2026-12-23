/**
 * @layer controller
 * @module delegationController
 * @spec 3.3 GET/POST /delegations, DELETE /delegations/{id} (204)
 */
const delegationService = require('../services/delegationService_3');

exports.list = async (req, res) => res.json(await delegationService.list(req.user, req.query));
exports.create = async (req, res) => res.status(201).json(await delegationService.create(req.user, req.body));
exports.remove = async (req, res) => {
  await delegationService.remove(req.user, req.params.id);
  res.status(204).end();
};
