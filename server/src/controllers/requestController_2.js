/**
 * @layer controller
 * @module requestController
 * @spec 2.2 raise/list/withdraw · 3.1 actions/edit/cancel · 3.2 inbox/detail/history · 4.2 all requests
 */
const requestService = require('../services/requestService_2');

exports.raise = async (req, res) => res.status(201).json(await requestService.raise(req.user, req.body));
exports.listMine = async (req, res) => res.json(await requestService.listMine(req.user, req.query));
exports.inbox = async (req, res) => res.json(await requestService.inbox(req.user, req.query));
exports.listAll = async (req, res) => res.json(await requestService.listAll(req.query));
exports.get = async (req, res) => res.json(await requestService.getById(req.user, req.params.id));
exports.history = async (req, res) => res.json({ items: await requestService.history(req.user, req.params.id) });
exports.update = async (req, res) => res.json(await requestService.editAndResubmit(req.user, req.params.id, req.body));
exports.withdraw = async (req, res) => res.json(await requestService.withdraw(req.user, req.params.id, req.body));
exports.cancel = async (req, res) => res.json(await requestService.cancel(req.user, req.params.id, req.body));
exports.act = async (req, res) => res.json(await requestService.act(req.user, req.params.id, req.body));
