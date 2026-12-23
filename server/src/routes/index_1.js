/**
 * @layer route
 * @module routes/index
 * @spec API Documentation · Endpoints table (base /api/v1). Access rules are declared here, next to each path.
 */
const express = require('express');
const h = require('../utils/asyncHandler_1');
const authenticate = require('../middleware/authenticate_1');
const authorize = require('../middleware/authorize_1');
const validate = require('../middleware/validate_1');
const { idParam, refParam } = require('../validators/common_1');
const authSchemas = require('../validators/authSchemas_1');
const userSchemas = require('../validators/userSchemas_2');
const workflowSchemas = require('../validators/workflowSchemas_2');
const requestSchemas = require('../validators/requestSchemas_2');
const delegationSchemas = require('../validators/delegationSchemas_3');
const managerRequestSchemas = require('../validators/managerRequestSchemas_2');
const auditSchemas = require('../validators/auditSchemas_4');
const auth = require('../controllers/authController_1');
const users = require('../controllers/userController_2');
const workflows = require('../controllers/workflowController_2');
const requests = require('../controllers/requestController_2');
const delegations = require('../controllers/delegationController_3');
const managerRequests = require('../controllers/managerRequestController_2');
const misc = require('../controllers/miscController_4');
const analytics = require('../controllers/analyticsController_4');
const { ROLES } = require('../constants/enums_1');

const { EMPLOYEE, MANAGER, HR, ADMIN } = ROLES;
const r = express.Router();
const id = validate({ params: idParam });
const ref = validate({ params: refParam });
const REQUESTERS = [EMPLOYEE, MANAGER, HR];

// ── Public ─────────────────────────────────────────────── 1.1 / 1.3
r.get('/health', h(misc.health));
r.post('/auth/register', validate({ body: authSchemas.register }), h(auth.register));
r.post('/auth/login', validate({ body: authSchemas.login }), h(auth.login));
r.get('/auth/email-available', validate({ query: authSchemas.emailCheck }), h(auth.emailAvailable));

// ── Everything below requires a valid JWT ───────────────── 1.2
r.use(authenticate);

r.post('/auth/logout', h(auth.logout));
r.get('/auth/me', h(auth.me));

// Users & leave balance ─────────────────────────────────── 2.3
r.get('/users', validate({ query: userSchemas.listQuery }), h(users.list));
r.put('/users/:id', authorize(ADMIN), id, validate({ body: userSchemas.update }), h(users.update));
r.get('/leave-balance', h(users.leaveBalance));

// Manager-change requests ───────────────────────────────── 2.3
r.post('/manager-change-requests', authorize(...REQUESTERS), validate({ body: managerRequestSchemas.create }), h(managerRequests.create));
r.get('/manager-change-requests', authorize(...REQUESTERS, ADMIN), validate({ query: managerRequestSchemas.listQuery }), h(managerRequests.list));
r.post('/manager-change-requests/:id/decision', authorize(ADMIN), id, validate({ body: managerRequestSchemas.decision }), h(managerRequests.decide));

// Workflows ─────────────────────────────────────────────── 2.1
// (static path before /workflows/:id) — any requester can preview the path their request will take
r.get('/workflows/preview', authorize(...REQUESTERS), validate({ query: workflowSchemas.previewQuery }), h(workflows.preview));
r.get('/workflows', authorize(ADMIN), validate({ query: workflowSchemas.listQuery }), h(workflows.list));
r.get('/workflows/:id', authorize(ADMIN), id, h(workflows.get));
r.post('/workflows', authorize(ADMIN), validate({ body: workflowSchemas.create }), h(workflows.create));
r.put('/workflows/:id', authorize(ADMIN), id, validate({ body: workflowSchemas.update }), h(workflows.update));

// Requests ──────────────────────────────────────────────── 2.2 / 3.1 / 3.2 / 4.2
// (static paths must be declared before /requests/:id)
r.get('/requests/inbox', authorize(MANAGER, HR), validate({ query: requestSchemas.inboxQuery }), h(requests.inbox));
r.get('/requests/all', authorize(HR, ADMIN), validate({ query: requestSchemas.allQuery }), h(requests.listAll));
r.post('/requests', authorize(...REQUESTERS), validate({ body: requestSchemas.payload }), h(requests.raise));
r.get('/requests', authorize(...REQUESTERS), validate({ query: requestSchemas.listQuery }), h(requests.listMine));
r.get('/requests/:id', ref, h(requests.get));
r.put('/requests/:id', authorize(...REQUESTERS), ref, validate({ body: requestSchemas.payload }), h(requests.update));
r.post('/requests/:id/withdraw', ref, validate({ body: requestSchemas.ownerAction }), h(requests.withdraw));
r.post('/requests/:id/cancel', ref, validate({ body: requestSchemas.ownerAction }), h(requests.cancel));
r.post('/requests/:id/actions', ref, validate({ body: requestSchemas.action }), h(requests.act));
r.get('/requests/:id/history', ref, h(requests.history));

// Oversight ─────────────────────────────────────────────── 4.2
r.get('/audit', authorize(HR, ADMIN), validate({ query: auditSchemas.listQuery }), h(misc.audit));
r.get('/analytics', authorize(HR, ADMIN), validate({ query: auditSchemas.analyticsQuery }), h(analytics.summary));

// Delegations ───────────────────────────────────────────── 3.3
r.get('/delegations', authorize(MANAGER, HR), validate({ query: delegationSchemas.listQuery }), h(delegations.list));
r.post('/delegations', authorize(MANAGER, HR), validate({ body: delegationSchemas.create }), h(delegations.create));
r.delete('/delegations/:id', authorize(MANAGER, HR), id, h(delegations.remove));

// Notifications & dashboard ─────────────────────────────── 4.1 / 4.4
r.get('/notifications', validate({ query: auditSchemas.notificationsQuery }), h(misc.notifications));
r.post('/notifications/read-all', h(misc.markAllRead));
r.post('/notifications/:id/read', id, h(misc.markRead));
r.get('/dashboard/summary', h(misc.dashboard));

module.exports = r;
