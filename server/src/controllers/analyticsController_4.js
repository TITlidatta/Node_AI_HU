/**
 * @layer controller
 * @module analyticsController
 * @spec Brownie · GET /analytics (HR / Admin)
 */
const analyticsService = require('../services/analyticsService_4');

exports.summary = async (req, res) => res.json(await analyticsService.summary(req.query));
