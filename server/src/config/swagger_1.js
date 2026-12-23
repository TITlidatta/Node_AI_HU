/**
 * @layer config
 * @module swagger
 * @spec API Documentation: GET /api-docs (Swagger UI). Shapes match the README.
 */
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const page = (item) => ({
  type: 'object',
  properties: {
    items: { type: 'array', items: ref(item) },
    page: { type: 'integer' }, size: { type: 'integer' }, totalItems: { type: 'integer' }, totalPages: { type: 'integer' }, sort: { type: 'string' },
  },
});
const pq = [
  { in: 'query', name: 'page', schema: { type: 'integer', minimum: 1 } },
  { in: 'query', name: 'size', schema: { type: 'integer', minimum: 1, maximum: 100 } },
  { in: 'query', name: 'sort', schema: { type: 'string', example: 'createdAt,desc' } },
  { in: 'query', name: 'search', schema: { type: 'string' } },
];
const idp = [{ in: 'path', name: 'id', required: true, schema: { type: 'string' } }];
// Requests accept either the Mongo id or the human request number (e.g. 2041)
const ridp = [{ in: 'path', name: 'id', required: true, description: 'Request id or request number', schema: { type: 'string', example: '2041' } }];
const q = (name, schema, description) => ({ in: 'query', name, schema, ...(description ? { description } : {}) });
const json = (schema) => ({ content: { 'application/json': { schema } } });
const ok = (schema, code = 200) => ({ [code]: { description: 'OK', ...(schema ? json(schema) : {}) }, default: { description: 'Error', ...json(ref('Error')) } });
const op = (tag, summary, extra = {}) => ({ tags: [tag], summary, security: [{ bearer: [] }], ...extra });

module.exports = {
  openapi: '3.0.3',
  info: { title: 'ApproveIt API', version: '1.0.0', description: 'Configurable multi-step approval workflows. All paths are relative to /api/v1.' },
  servers: [{ url: '/api/v1' }],
  components: {
    securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Error: { type: 'object', properties: { status: { type: 'integer' }, code: { type: 'string' }, message: { type: 'string' }, fieldErrors: { type: 'object', additionalProperties: { type: 'string' } }, path: { type: 'string' }, timestamp: { type: 'string' } } },
      UserRef: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' }, email: { type: 'string' }, role: { type: 'string' } } },
      User: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' }, email: { type: 'string' }, role: { type: 'string', enum: ['EMPLOYEE', 'MANAGER', 'HR', 'ADMIN'] }, manager: ref('UserRef'), leaveBalance: { type: 'number' } } },
      Register: { type: 'object', required: ['name', 'email', 'password'], properties: { name: { type: 'string' }, email: { type: 'string' }, password: { type: 'string', example: 'Test@1234' } } },
      Login: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string' }, password: { type: 'string' } } },
      Step: { type: 'object', properties: { name: { type: 'string' }, approverType: { type: 'string', enum: ['REPORTING_MANAGER', 'ROLE'] }, role: { type: 'string', nullable: true }, condition: { type: 'object', nullable: true, properties: { field: { type: 'string', enum: ['days', 'amount'] }, operator: { type: 'string', enum: ['gt', 'gte', 'lt', 'lte', 'eq'] }, value: { type: 'number' } } }, timeout: { type: 'object', properties: { value: { type: 'integer' }, unit: { type: 'string', enum: ['MINUTES', 'HOURS'] } } } } },
      Workflow: { type: 'object', properties: { id: { type: 'string' }, requestType: { type: 'string', enum: ['LEAVE', 'WFH', 'EXPENSE'] }, name: { type: 'string' }, version: { type: 'integer' }, steps: { type: 'array', items: ref('Step') } } },
      RequestInput: { type: 'object', required: ['type', 'reason'], properties: { type: { type: 'string', enum: ['LEAVE', 'WFH', 'EXPENSE'] }, reason: { type: 'string' }, startDate: { type: 'string', format: 'date' }, endDate: { type: 'string', format: 'date' }, amount: { type: 'number' }, category: { type: 'string' }, expenseDate: { type: 'string', format: 'date' }, version: { type: 'integer' } } },
      Request: { type: 'object', properties: { id: { type: 'string' }, number: { type: 'integer', example: 2041 }, type: { type: 'string' }, status: { type: 'string', enum: ['PENDING', 'SENT_BACK', 'APPROVED', 'REJECTED', 'WITHDRAWN', 'CANCELLED'] }, owner: ref('UserRef'), days: { type: 'number' }, amount: { type: 'number' }, currentStep: { type: 'object' }, steps: { type: 'array', items: { type: 'object' } }, allowedActions: { type: 'array', items: { type: 'string' } }, version: { type: 'integer' } } },
      Action: { type: 'object', required: ['action'], properties: { action: { type: 'string', enum: ['APPROVE', 'REJECT', 'SEND_BACK'] }, comment: { type: 'string' }, version: { type: 'integer' } } },
      Audit: { type: 'object', properties: { id: { type: 'string' }, action: { type: 'string' }, actor: ref('UserRef'), onBehalfOf: ref('UserRef'), fromStatus: { type: 'string' }, toStatus: { type: 'string' }, comment: { type: 'string' }, createdAt: { type: 'string' } } },
      Delegation: { type: 'object', properties: { id: { type: 'string' }, delegator: ref('UserRef'), delegate: ref('UserRef'), startDate: { type: 'string' }, endDate: { type: 'string' }, active: { type: 'boolean' } } },
      ManagerChange: { type: 'object', properties: { id: { type: 'string' }, employee: ref('UserRef'), requestedManager: ref('UserRef'), reason: { type: 'string' }, status: { type: 'string' } } },
      Notification: { type: 'object', properties: { id: { type: 'string' }, type: { type: 'string' }, title: { type: 'string' }, message: { type: 'string' }, link: { type: 'string' }, read: { type: 'boolean' } } },
    },
  },
  paths: {
    '/health': { get: { tags: ['System'], summary: 'Server and database status', responses: ok({ type: 'object' }) } },
    '/auth/register': { post: { tags: ['Auth'], summary: 'Create an Employee account (role/manager ignored)', requestBody: json(ref('Register')), responses: ok(ref('User'), 201) } },
    '/auth/login': { post: { tags: ['Auth'], summary: 'Sign in', requestBody: json(ref('Login')), responses: ok({ type: 'object', properties: { token: { type: 'string' }, user: ref('User') } }) } },
    '/auth/email-available': { get: { tags: ['Auth'], summary: 'Async email availability check', parameters: [{ in: 'query', name: 'email', required: true, schema: { type: 'string' } }], responses: ok({ type: 'object' }) } },
    '/auth/logout': { post: op('Auth', 'Sign out (revokes tokens)', { responses: { 204: { description: 'No content' } } }) },
    '/auth/me': { get: op('Auth', 'Current user', { responses: ok(ref('User')) }) },
    '/users': { get: op('Users', 'Paginated users (Admin/HR full; others summary)', { parameters: [...pq, { in: 'query', name: 'role', schema: { type: 'string' } }, { in: 'query', name: 'hasManager', schema: { type: 'boolean' } }], responses: ok(page('User')) }) },
    '/users/{id}': { put: op('Users', 'Admin: update role, manager, leave balance', { parameters: idp, requestBody: json({ type: 'object', properties: { role: { type: 'string' }, managerId: { type: 'string', nullable: true }, leaveBalance: { type: 'number' } } }), responses: ok(ref('User')) }) },
    '/leave-balance': { get: op('Users', 'Own leave balance', { responses: ok({ type: 'object' }) }) },
    '/manager-change-requests': {
      post: op('Manager changes', 'Employee: ask to change manager', { requestBody: json({ type: 'object', properties: { requestedManagerId: { type: 'string' }, reason: { type: 'string' } } }), responses: ok(ref('ManagerChange'), 201) }),
      get: op('Manager changes', 'Own (Employee) or all (Admin)', { parameters: pq, responses: ok(page('ManagerChange')) }),
    },
    '/manager-change-requests/{id}/decision': { post: op('Manager changes', 'Admin: approve / reject (comment required to reject)', { parameters: idp, requestBody: json({ type: 'object', properties: { decision: { type: 'string', enum: ['APPROVE', 'REJECT'] }, comment: { type: 'string' } } }), responses: ok(ref('ManagerChange')) }) },
    '/workflows/preview': { get: op('Workflows', 'Requester: preview the approval path (skipped conditional steps, resolved approvers)', { parameters: [{ ...q('type', { type: 'string', enum: ['LEAVE', 'WFH', 'EXPENSE'] }), required: true }, q('days', { type: 'number' }), q('amount', { type: 'number' })], responses: ok({ type: 'object', properties: { type: { type: 'string' }, configured: { type: 'boolean' }, hasManager: { type: 'boolean' }, manager: ref('UserRef'), name: { type: 'string' }, steps: { type: 'array', items: ref('Step') }, skipped: { type: 'array', items: ref('Step') } } }) }) },
    '/workflows': {
      get: op('Workflows', 'List workflows', { parameters: pq, responses: ok(page('Workflow')) }),
      post: op('Workflows', 'Create workflow', { requestBody: json(ref('Workflow')), responses: ok(ref('Workflow'), 201) }),
    },
    '/workflows/{id}': {
      get: op('Workflows', 'Workflow detail', { parameters: idp, responses: ok(ref('Workflow')) }),
      put: op('Workflows', 'Update workflow (send version for optimistic locking)', { parameters: idp, requestBody: json(ref('Workflow')), responses: ok(ref('Workflow')) }),
    },
    '/requests': {
      post: op('Requests', 'Employee: raise a request', { requestBody: json(ref('RequestInput')), responses: ok(ref('Request'), 201) }),
      get: op('Requests', 'Employee: own requests', { parameters: [...pq, { in: 'query', name: 'status', schema: { type: 'string' } }, { in: 'query', name: 'type', schema: { type: 'string' } }], responses: ok(page('Request')) }),
    },
    '/requests/inbox': { get: op('Requests', 'Manager/HR: waiting for me (incl. delegated); response adds counts { mine, delegated }', { parameters: [...pq, q('scope', { type: 'string', enum: ['all', 'mine', 'delegated', 'decided'] }), q('type', { type: 'string', enum: ['LEAVE', 'WFH', 'EXPENSE'] }), q('from', { type: 'string', format: 'date' }), q('to', { type: 'string', format: 'date' })], responses: ok(page('Request')) }) },
    '/requests/all': { get: op('Requests', 'HR/Admin: all requests', { parameters: [...pq, { in: 'query', name: 'status', schema: { type: 'string' } }, { in: 'query', name: 'type', schema: { type: 'string' } }, { in: 'query', name: 'employeeId', schema: { type: 'string' } }, { in: 'query', name: 'from', schema: { type: 'string', format: 'date' } }, { in: 'query', name: 'to', schema: { type: 'string', format: 'date' } }], responses: ok(page('Request')) }) },
    '/requests/{id}': {
      get: op('Requests', 'Detail incl. allowedActions for the caller', { parameters: ridp, responses: ok(ref('Request')) }),
      put: op('Requests', 'Owner: edit a sent-back request and resubmit', { parameters: ridp, requestBody: json(ref('RequestInput')), responses: ok(ref('Request')) }),
    },
    '/requests/{id}/withdraw': { post: op('Requests', 'Owner: withdraw (Pending / Sent back)', { parameters: ridp, responses: ok(ref('Request')) }) },
    '/requests/{id}/cancel': { post: op('Requests', 'Owner: cancel approved leave before start', { parameters: ridp, responses: ok(ref('Request')) }) },
    '/requests/{id}/actions': { post: op('Requests', 'Approver/delegate: approve, reject, send back', { parameters: ridp, requestBody: json(ref('Action')), responses: ok(ref('Request')) }) },
    '/requests/{id}/history': { get: op('Requests', 'Audit timeline of one request', { parameters: ridp, responses: ok({ type: 'object', properties: { items: { type: 'array', items: ref('Audit') } } }) }) },
    '/audit': { get: op('Oversight', 'HR/Admin: system-wide audit', { parameters: [...pq, q('action', { type: 'string' }), q('entityType', { type: 'string' }), q('actorId', { type: 'string' }), q('requestNumber', { type: 'integer' }), q('from', { type: 'string', format: 'date' }), q('to', { type: 'string', format: 'date' })], responses: ok(page('Audit')) }) },
    '/analytics': { get: op('Oversight', 'HR/Admin: avg approval time, rejection rate, approver heatmap, slowest requests', { parameters: [q('weeks', { type: 'integer', minimum: 2, maximum: 26, default: 8 })], responses: ok({ type: 'object', properties: { weeks: { type: 'integer' }, avgApproval: { type: 'object' }, rejectionRate: { type: 'array', items: { type: 'object' } }, heatmap: { type: 'object' }, slowest: { type: 'array', items: ref('Request') } } }) }) },
    '/delegations': {
      get: op('Delegations', 'My delegations', { parameters: [...pq, { in: 'query', name: 'scope', schema: { type: 'string', enum: ['given', 'received', 'all'] } }], responses: ok(page('Delegation')) }),
      post: op('Delegations', 'Create delegation', { requestBody: json({ type: 'object', properties: { delegateId: { type: 'string' }, startDate: { type: 'string', format: 'date' }, endDate: { type: 'string', format: 'date' }, reason: { type: 'string' } } }), responses: ok(ref('Delegation'), 201) }),
    },
    '/delegations/{id}': { delete: op('Delegations', 'Remove delegation', { parameters: idp, responses: { 204: { description: 'No content' } } }) },
    '/notifications': { get: op('Notifications', 'My notifications (+ unreadCount)', { parameters: pq, responses: ok(page('Notification')) }) },
    '/notifications/{id}/read': { post: op('Notifications', 'Mark as read', { parameters: idp, responses: ok(ref('Notification')) }) },
    '/notifications/read-all': { post: op('Notifications', 'Mark all as read', { responses: ok({ type: 'object' }) }) },
    '/dashboard/summary': { get: op('Dashboard', 'Role-aware dashboard data', { responses: ok({ type: 'object' }) }) },
  },
};
