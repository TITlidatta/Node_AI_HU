/**
 * @layer controller
 * @module miscController
 * @spec 1.1 GET /health · 4.1 GET /dashboard/summary · 4.2 GET /audit · 4.4 GET /notifications, POST /notifications/{id}/read
 */
const healthService = require('../services/healthService_1');
const dashboardService = require('../services/dashboardService_4');
const auditService = require('../services/auditService_3');
const notificationService = require('../services/notificationService_4');

exports.health = async (_req, res) => {
  const h = healthService.check();
  res.status(h.database === 'UP' ? 200 : 503).json(h);
};
exports.dashboard = async (req, res) => res.json(await dashboardService.summary(req.user));
exports.audit = async (req, res) => res.json(await auditService.list(req.query));
exports.notifications = async (req, res) => res.json(await notificationService.list(req.user, req.query));
exports.markRead = async (req, res) => res.json(await notificationService.markRead(req.user, req.params.id));
exports.markAllRead = async (req, res) => res.json(await notificationService.markAllRead(req.user));
