# 2. Backend, file by file

This goes through every file in `server/` in the order a request meets it. For each file you get: **what it is for**, **the key code**, and **why it is written that way**.

← [01 — Big picture](01-big-picture.md) · [03 — Frontend](03-frontend.md) → · [04 — Workflows](04-workflows.md)

---

## 2.1 Startup

### [server/src/server.js](../server/src/server.js): the entry point

```js
(async () => {
  try { await connectDB(env.mongoUri); } catch (err) { console.error(...) }
  const app = createApp();
  app.listen(env.port, ...);
  escalationService.start(env.escalationIntervalMs);
})();
```

- Wrapped in an `async` IIFE (a function that defines and calls itself) so it can use `await` at the top level.
- If the DB connection fails, the server **still starts**. The health endpoint then reports `database: DOWN` instead of the process crashing, which is easier to diagnose.
- `createApp()` is a separate module so **tests can build the app without listening on a port** (Supertest calls it directly).
- Last, it starts the escalation timer (§2.8).

### [server/src/app.js](../server/src/app.js): building the Express app

```js
app.use(helmet({ contentSecurityPolicy: false }));  // security headers
app.use(cors({ origin: env.clientOrigin }));          // which websites may call the API
app.use(express.json({ limit: '100kb' }));            // parse JSON bodies, cap their size
if (!env.isTest) app.use(morgan('dev'));              // log each request (not during tests)
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use('/api/v1', routes);                           // all endpoints
app.use(notFound);                                    // nothing matched → 404
app.use(errorHandler);                                // every error → one JSON shape
```

Order matters. Body parsing has to come before the routes, `notFound` after all routes, and `errorHandler` **last**. Express recognises an error handler because it takes **four** arguments `(err, req, res, next)`.

### [server/src/config/env.js](../server/src/config/env.js): configuration

- `require('dotenv').config()` loads `server/.env` into `process.env`.
- `required('JWT_SECRET', …)` **throws at startup** if the secret is missing. Failing fast beats running with an insecure default. In tests it falls back to `'test-secret'`.
- Everything else gets a sensible default: port 5000, 8-hour tokens, a 15-second escalation scan, and bcrypt cost 10 (4 in tests, for speed).
- `clientOrigin` is split on commas, so you can allow several front-end URLs.

### [server/src/config/db.js](../server/src/config/db.js)

`connectDB(uri)`, `disconnectDB()` and `dbStatus()`. `dbStatus` reads `mongoose.connection.readyState`, where `1` means connected; the health check uses it. `strictQuery: true` makes Mongoose ignore filter fields that aren't in the schema.

### [server/src/config/swagger.js](../server/src/config/swagger.js)

A hand-written OpenAPI 3 description of every endpoint. `app.js` serves it as an interactive page at `/api-docs` and as raw JSON at `/api/v1/api-docs.json`. Documentation only; no logic.

### [server/src/constants/enums.js](../server/src/constants/enums.js): the vocabulary

All fixed word lists: `ROLES`, `REQUEST_TYPES`, `REQUEST_STATUS`, `ACTIONS` (for the audit log), `ENTITY_TYPES`, `APPROVER_TYPES`, `CONDITION_FIELDS` (which request field each type's conditions may test: `days` for leave/WFH, `amount` for expenses), `CONDITION_OPERATORS` (`gt gte lt lte eq`), `TIMEOUT_UNITS` (`MINUTES`, `HOURS`), `EXPENSE_CATEGORIES` and `NOTIFICATION_TYPES`.

- `Object.freeze` stops accidental changes at runtime.
- Models use these lists as Mongoose `enum`s and validators use them as Joi `.valid(...)`, so a typo can't slip into the DB.
- Note what is **not** here: approval chains, thresholds and timeouts. Those are data in the `Workflow` collection, so admins can change them without a code change.

---

## 2.2 Routes: [server/src/routes/index.js](../server/src/routes/index.js)

The whole API surface in one file, so you can see every endpoint and who may call it at a glance.

```js
const h = require('../utils/asyncHandler');
const id = validate({ params: idParam });         // reusable ":id must be a 24-hex ObjectId"

r.get('/health', h(misc.health));                  // public
r.post('/auth/login', validate({ body: authSchemas.login }), h(auth.login));
r.use(authenticate);                               // ← everything below needs a valid token
r.get('/requests/inbox', authorize(MANAGER, HR), validate({ query: requestSchemas.listQuery }), h(requests.inbox));
r.get('/requests/:id', id, h(requests.get));
```

Things to notice:

- **`r.use(authenticate)` halfway down** splits public routes from protected ones.
- **Static paths before `/:id`.** `/requests/inbox` and `/requests/all` are declared before `/requests/:id`. Otherwise Express would treat the word "inbox" as an id.
- **`h(...)` wraps every controller.** Express 4 doesn't catch errors thrown inside `async` functions; `asyncHandler` does, and forwards them to the error handler.
- Some routes have **no `authorize`**, for example `GET /requests/:id`. Whether you can see one particular request depends on the data (are you the owner? an approver?), so that check happens in the service.

---

## 2.3 Middleware

### [authenticate.js](../server/src/middleware/authenticate.js): "who are you?"

```js
const [scheme, token] = (req.headers.authorization || '').split(' ');
if (scheme !== 'Bearer' || !token) throw AppError.unauthorized('Missing authentication token');
payload = jwt.verify(token, env.jwtSecret);         // checks signature AND expiry
const user = await User.findById(payload.sub).select('+tokenVersion');
if (!user || user.tokenVersion !== payload.tv) throw AppError.unauthorized('…no longer valid…');
req.user = user;
```

- There are distinct messages for an expired token and an invalid one, so the UI can say "your session expired".
- `.select('+tokenVersion')`: that field is hidden by default in the schema (`select: false`), so it has to be asked for explicitly.
- `req.user` is a full Mongoose document that every later layer can use.

### [authorize.js](../server/src/middleware/authorize.js): "is your role allowed?"

`authorize(...roles)` is a **factory**: it returns a middleware. `authorize(ADMIN)` creates one that calls `next()` if `req.user.role` is in the list, or passes a 403 error otherwise.

### [validate.js](../server/src/middleware/validate.js): "is the input valid?"

```js
for (const part of ['params', 'query', 'body']) {
  const { value, error } = schema.validate(req[part] ?? {}, { abortEarly: false, stripUnknown: true, convert: true });
  if (error) for (const d of error.details) fieldErrors[d.path.join('.')] ??= d.message.replace(/["]/g, '');
  else req[part] = value;   // replace with the cleaned, converted value
}
if (Object.keys(fieldErrors).length) return next(AppError.badRequest('Please correct the highlighted fields', fieldErrors));
```

- `abortEarly: false` collects **all** problems, not just the first.
- `convert: true` turns `"10"` into `10` and `"2030-01-01"` into a Date.
- `stripUnknown: true` silently drops unexpected fields. This is a security measure.
- Error keys use dot paths (`steps.0.timeout.value`), so the client can highlight a field nested inside an array.
- `req.query` is reassigned with `Object.defineProperty` because in some Express setups `query` is a read-only getter.

### [errorHandler.js](../server/src/middleware/errorHandler.js): one error shape for everything

`normalise(err)` translates known error types into an `AppError`:

| Thrown by | Becomes |
|---|---|
| our own `AppError` | itself |
| Mongoose `ValidationError` | 400 with a `fieldErrors` entry per field |
| Mongoose `CastError` (bad ObjectId) | 400 |
| Mongoose `VersionError` (stale workflow save) | 409 |
| MongoDB duplicate key (`code 11000`) | 409 "already exists" |
| malformed JSON body | 400 |
| anything else | 500 with a generic message; the real error is only logged on the server |

The response body is always:

```json
{ "status": 409, "code": "CONFLICT", "message": "…", "fieldErrors": { … }, "path": "/api/v1/…", "timestamp": "…" }
```

Never sending stack traces or raw DB errors to the client avoids leaking internals. `notFound` turns any unmatched route into a 404 that flows through the same handler.

---

## 2.4 Utils

### [AppError.js](../server/src/utils/AppError.js)

`class AppError extends Error` adds `status`, `code` and `fieldErrors`. Static helpers (`AppError.badRequest`, `unauthorized`, `forbidden`, `notFound`, `conflict`) keep the call sites short. `codeFor(status)` maps 400 → `VALIDATION_ERROR`, 401 → `UNAUTHENTICATED`, and so on.

**Why throw instead of `res.status(...)`?** A service deep in the call stack can just `throw AppError.conflict(...)` and never touch `res`. That keeps services HTTP-agnostic.

### [asyncHandler.js](../server/src/utils/asyncHandler.js)

```js
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
```

One line that makes `async` controllers safe: a rejected promise becomes `next(err)`.

### [pagination.js](../server/src/utils/pagination.js): one list format everywhere

- `parsePagination(query, { allowedSort, defaultSort })`:
  - `page` is at least 1; `size` is clamped to 1..100;
  - `sort="field,dir"` is checked against a **whitelist**, otherwise 400. This stops clients sorting by unindexed or private fields;
  - it adds `_id` as a tie-breaker so ordering is stable between pages.
- `paginate(Model, filter, p, { populate, map })` runs `find().sort().skip().limit()` and `countDocuments()` **in parallel** with `Promise.all`, then returns:
  ```json
  { "items": [...], "page": 1, "size": 10, "totalItems": 42, "totalPages": 5, "sort": "createdAt,desc" }
  ```
- `escapeRegex` makes user search text safe inside a `RegExp`, so typing `.*` doesn't match everything.

### [dates.js](../server/src/utils/dates.js)

- `startOfDay` and `endOfDay` work in **UTC**, so a date means the same calendar day for every user.
- `inclusiveDays(start, end)`: 1 Jan → 3 Jan = 3 days.
- `addMinutes` is used for step deadlines.

---

## 2.5 Models (the database shape)

### [User.js](../server/src/models/User.js)

Fields: `name`, `email` (unique, lowercased), `passwordHash` (`select: false`, so it's never returned by accident), `role`, `manager` (a reference to another User, which forms the reporting tree), `leaveBalance`, and `tokenVersion` (also hidden).

Two output methods control what leaves the server:

- `toPublic()`: full view for the user themselves and for admin/HR. `manager` becomes `{ id, name, email }` if populated.
- `toSummary()`: `{ id, name, email, role }` only, used when an employee or manager searches for people. They don't need to see others' balances.

### [Workflow.js](../server/src/models/Workflow.js)

```
Workflow { requestType (unique), name, steps: [Step], updatedBy }
Step     { name, approverType: REPORTING_MANAGER|ROLE, role, condition: {field, operator, value} | null,
           timeout: { value, unit: MINUTES|HOURS } }
```

- `requestType` is **unique**: one workflow per type.
- `optimisticConcurrency: true` makes Mongoose include `__v` in the save filter, so a stale save throws `VersionError`, which becomes a 409. `toPublic()` exposes `__v` as `version`.

### [Request.js](../server/src/models/Request.js): the central document

- **Owner and kind:** `owner`, `type`, `status`.
- **Leave/WFH fields:** `startDate`, `endDate`, `days`.
- **Expense fields:** `amount`, `category`, `expenseDate`.
- **Common:** `reason`.
- **Workflow state:**
  - `steps[]`: the snapshot. Each step has `assignee`, `originalAssignee`, `status` (`WAITING`/`IN_PROGRESS`/`APPROVED`), `enteredAt`, `escalated`, `decidedBy`, `onBehalfOf` and `decidedAt`.
  - `currentStepIndex`
  - `currentApprover`: copied out of the current step and **indexed**, so the inbox query ("pending where currentApprover = me") is fast.
  - `stepDeadline`: also indexed, so the escalation scan is fast.
- **Other:** `lastComment`, and `version` for optimistic concurrency.

The compound index `{owner, type, status, startDate, endDate}` speeds up the overlap check that runs when a request is raised.

### [AuditLog.js](../server/src/models/AuditLog.js)

An append-only history: `entityType` + `entityId` (what), `action` (which verb), `actor` (who; `null` means the system did it, e.g. escalation), `onBehalfOf` (set for delegated decisions), `fromStatus`/`toStatus`, `stepIndex`, `comment`, and `details` (free-form extra data). Only `createdAt` is kept, because entries are never updated.

### [Delegation.js](../server/src/models/Delegation.js)

`delegator` → `delegate`, between `startDate` and `endDate`. The end date is stored as end-of-day, so the last day is included.

### [Notification.js](../server/src/models/Notification.js)

`user`, `type`, `title`, `message`, `link` (a client route such as `/requests/123`) and `read`. `toPublic()` shapes the output.

### [ManagerChangeRequest.js](../server/src/models/ManagerChangeRequest.js)

An employee asks to report to a different manager. Its key line:

```js
schema.index({ employee: 1 }, { unique: true, partialFilterExpression: { status: 'PENDING' } });
```

The **database itself** refuses a second *pending* request for the same employee, even if two requests race past the service-level check.

---

## 2.6 Validators (Joi schemas)

| File | Covers |
|---|---|
| [common.js](../server/src/validators/common.js) | `objectId` (24 hex characters), `idParam`, and `paginationQuery` (page/size/sort/search) spread into every list schema |
| [authSchemas.js](../server/src/validators/authSchemas.js) | register: name 2–60 characters, email, and a password regex requiring lower + upper + digit + symbol and 8–64 characters. Login only checks presence (no hints about rules). Email check. |
| [requestSchemas.js](../server/src/validators/requestSchemas.js) | the request payload, actions, owner actions and list queries (below) |
| [workflowSchemas.js](../server/src/validators/workflowSchemas.js) | a step needs a `role` only when `approverType` is ROLE; condition is optional; timeout is a whole number from 1 to 10000; 1–10 steps |
| [userSchemas.js](../server/src/validators/userSchemas.js) | admin edit of `role`/`managerId`/`leaveBalance`; `.min(1)` requires at least one field |
| [delegationSchemas.js](../server/src/validators/delegationSchemas.js) | delegate, dates with end ≥ start, optional reason |
| [managerRequestSchemas.js](../server/src/validators/managerRequestSchemas.js) | create; decision where a comment is required only for REJECT |
| [auditSchemas.js](../server/src/validators/auditSchemas.js) | audit filters and the notifications query |

The request payload is the most interesting, because it uses `Joi.when` to switch fields by type:

```js
startDate: Joi.when('type', { is: Joi.valid('LEAVE','WFH'), then: required date, otherwise: Joi.forbidden() }),
amount:    Joi.when('type', { is: 'EXPENSE', then: Joi.number().positive().max(1000000).precision(2).required(), otherwise: Joi.forbidden() }),
```

`forbidden()` means a leave request can't carry an `amount`, and vice versa. In the action schema, `comment` becomes required when the action is REJECT or SEND_BACK.

Rules that need **several fields or the database** are not in Joi. Examples: "at least one unconditional step" and "condition field must suit the request type" live in `workflowService.assertStepRules`; "dates mustn't overlap" lives in `requestService`.

---

## 2.7 Controllers

Every controller is one line: read `req`, call a service, send JSON with the right status.

```js
exports.raise  = async (req, res) => res.status(201).json(await requestService.raise(req.user, req.body));
exports.logout = async (req, res) => { await authService.logout(req.user); res.status(204).end(); };
```

| File | Endpoints |
|---|---|
| [authController](../server/src/controllers/authController.js) | register (201), login, logout (204), me, emailAvailable |
| [userController](../server/src/controllers/userController.js) | list, update, leaveBalance |
| [workflowController](../server/src/controllers/workflowController.js) | list, get, create (201), update |
| [requestController](../server/src/controllers/requestController.js) | raise, listMine, inbox, listAll, get, history (wrapped as `{ items }`), update (edit + resubmit), withdraw, cancel, act |
| [delegationController](../server/src/controllers/delegationController.js) | list, create (201), remove (204) |
| [managerRequestController](../server/src/controllers/managerRequestController.js) | create (201), list, decide |
| [miscController](../server/src/controllers/miscController.js) | health (200, or **503** if the DB is down), dashboard, audit, notifications, markRead, markAllRead |

---

## 2.8 Services (the business logic)

### [authService.js](../server/src/services/authService.js)

- `signToken(user)`: `jwt.sign({ sub, role, tv }, secret, { expiresIn })`.
- `register`: a duplicate email → 409 with `fieldErrors.email`. The password is hashed with bcrypt. **The role is always EMPLOYEE and the manager is null**, whatever the body says.
- `login`: loads the user with the hidden fields, then `bcrypt.compare`. A wrong email and a wrong password give the **same** message, so attackers can't find out which emails exist.
- `logout`: `$inc: { tokenVersion: 1 }`, which invalidates every token issued so far.
- `me`: a fresh user with the manager populated (used to restore the session on page reload).
- `isEmailAvailable`: for the live check on the registration form.

### [userService.js](../server/src/services/userService.js)

- `assertValidReportingLine(userId, managerId)` walks **up** the chain from the proposed manager. If it reaches `userId`, the change would create a loop (A reports to B, B reports to A) and is rejected. A `seen` set protects against existing bad data looping forever.
- `list`: admin and HR get `toPublic()` with the manager populated; other roles get `toSummary()`.
- `update`:
  - builds a `diff` of what actually changed;
  - forbids an admin changing **their own** role, so the last admin can't lock themselves out;
  - checks the reporting line;
  - saves and writes a `USER_UPDATED` audit entry with the diff.
- `leaveBalance`: the current balance.

### [workflowService.js](../server/src/services/workflowService.js)

```js
const OPERATORS = { gt: (a,b) => a > b, gte: …, lt: …, lte: …, eq: (a,b) => a === b };
function matchesCondition(condition, data) {
  if (!condition) return true;                       // no condition = always applies
  const actual = Number(data[condition.field]);
  return OPERATORS[condition.operator](actual, condition.value);
}
const evaluate = (workflow, data) => workflow.steps.filter((s) => matchesCondition(s.condition, data));
```

- The operator table means no `eval` and no long `switch`.
- `assertStepRules` checks two things. Condition fields must be allowed for the type (expenses test `amount`, leave tests `days`). At least one step must have **no** condition, so every request gets at least one approver.
- `create`: 409 if that type already has a workflow. `update`: compares `version` with `__v`, then `save()`, where Mongoose's optimistic concurrency catches any remaining race. Both write audit entries.

### [approverService.js](../server/src/services/approverService.js): "who must approve this step?"

- `resolveAssignee(step, owner)`:
  - **REPORTING_MANAGER** → `owner.manager`. If there is none, fall back to HR, then Admin.
  - **ROLE** → `firstWithRole(role)`: the **oldest** user holding that role (`sort({ createdAt: 1 })`). It's deterministic, so routing is predictable and testable. The owner is always excluded, so nobody approves their own request.
  - Nobody found → 409 with an explanation.
- `escalationTarget(currentApproverId, ownerId)` → **the approver's own manager**. If they have none, it goes to HR. If nobody is available, it returns `null`; the step is still marked escalated.

### [delegationService.js](../server/src/services/delegationService.js)

- `isActiveDelegate(delegatorId, delegateId, at)`: does an active delegation exist right now?
- `activeDelegatorIds(delegateId)`: everyone who has delegated to me today. The inbox uses it to include their requests.
- `wouldCreateCycle` is a **breadth-first search**. Starting from the proposed delegate, it follows delegations that overlap the same dates. If it ever reaches the delegator, the new delegation would create a cycle (A → B → C → A) and is rejected.
- `create` rejects: delegating to yourself; an end date in the past; overlapping with your own existing delegation; or creating a cycle. On success it audits and notifies the delegate.
- `remove`: only the delegator can delete their own delegation (the filter includes `delegator: user._id`).

### [lifecycleService.js](../server/src/services/lifecycleService.js): the heart of the app

**This is the only place a request's status changes.**

**The RULES table** (the state machine as data):

```js
APPROVE:   { from: [PENDING], actor: 'APPROVER' },
REJECT:    { from: [PENDING], actor: 'APPROVER', to: REJECTED, commentRequired: true },
SEND_BACK: { from: [PENDING], actor: 'APPROVER', to: SENT_BACK, commentRequired: true },
RESUBMIT:  { from: [SENT_BACK], actor: 'OWNER', to: PENDING },
WITHDRAW:  { from: [PENDING, SENT_BACK], actor: 'OWNER', to: WITHDRAWN },
CANCEL:    { from: [APPROVED], actor: 'OWNER', to: CANCELLED,
             guard: (r, now) => r.type === LEAVE && today < startDate },
```

**`actorContext(request, user)`** works out who the caller is relative to this request:

- `isOwner`: you raised it.
- `isApprover`: the request is PENDING and you're the `currentApprover`, **or** you're the current approver's active delegate. In the delegate case `onBehalfOf` is set to the approver's id.

**`allowedActions(request, ctx)`** filters RULES with `isAllowed` and returns e.g. `['APPROVE','REJECT','SEND_BACK']`. This list is sent to the client and decides which buttons appear.

**`assertAllowed`** runs the same checks but throws the right error: 409 wrong status, 403 wrong person, 409 guard failed, 400 comment missing.

**`buildSteps(workflowSteps)`** creates the snapshot and converts timeouts to minutes.

**`enterStep(request, index)`** moves the request into a step. It resolves the assignee and sets the step's status to `IN_PROGRESS`, plus `enteredAt`, `currentStepIndex`, `currentApprover` and `stepDeadline = now + timeout`.

**`commit(request)`** saves with optimistic concurrency:

```js
const saved = await Request.findOneAndUpdate({ _id, version }, { $set: fields, $inc: { version: 1 } }, { new: true });
if (!saved) throw AppError.conflict('This request was changed by someone else…');
```

**`act(user, request, { action, comment, version })`** handles approve, reject and send back:

1. `assertVersion`, `actorContext`, `assertAllowed`.
2. Record `decidedBy`, `onBehalfOf` and `decidedAt` on the current step.
3. **APPROVE:**
   - If there's a next step → `enterStep(idx + 1)`.
   - If this was the last step → `APPROVED`. For leave, the balance is deducted **atomically**: `updateOne({ _id: owner, leaveBalance: { $gte: days } }, { $inc: { leaveBalance: -days } })`. If the balance no longer covers it, nothing changes and the result is 409.
4. **REJECT / SEND_BACK** → set the status from RULES and clear the current approver and deadline.
5. `commit`. If the commit fails after leave was deducted, the deduction is **given back**. This is a manual compensation, because the two writes aren't in a transaction.
6. Write the audit entry; notify the owner (and the next approver, if any).

The notification messages are **functions** (`APPROVE: () => [...]`), so only the chosen message is built. An eager version once crashed by reading `steps[idx+1]` on the last step.

**`withdraw`**: owner only, from PENDING or SENT_BACK; notifies the approver who was waiting.
**`cancel`**: owner, APPROVED leave, before its start date; **restores** the leave days.
**`resubmit`**: after edits, re-evaluates the workflow from scratch and restarts at step 0. Earlier approvals no longer count, because the content changed.

### [requestService.js](../server/src/services/requestService.js)

- `normalise(payload)` keeps only the fields for that type, normalises dates to UTC midnight, and computes `days`.
- `assertBusinessRules(owner, data, excludeId)`:
  - **No manager** → 409 `NO_MANAGER`. Requests are routed through managers.
  - **Start date in the past** → 400.
  - **Overlap.** Another active (PENDING, SENT_BACK or APPROVED) leave/WFH request overlaps when `existing.start ≤ new.end AND existing.end ≥ new.start`. That's the standard interval-overlap test.
  - **Leave balance.** An aggregation sums days already **reserved** by the employee's other open leave requests. If balance − reserved < requested → 409. Without this, someone with 5 days could raise two 5-day requests.
  - `excludeId` ignores the request being edited, so it doesn't clash with itself.
- `stepsFor(data)`: load the workflow and evaluate its conditions; 409 if none is configured.
- `raise`: rules → steps → `new Request` → `enterStep(0)` → save → audit `CREATED` → notify the first approver → return the populated detail.
- `listMine` (filters, plus search on reason), `inbox` (my id **plus my active delegators' ids** as `currentApprover`, oldest first, each row flagged `viaDelegation`), `listAll` (search matches the owner's name or email).
- `assertCanView`: HR and Admin see everything; otherwise you must be the owner, involved in any step (assignee, original assignee, decider, on-behalf-of), or an active delegate of the current approver. Anyone else → 403.
- `getById` returns the detail **plus** `allowedActions` and `viewer: { isOwner, isApprover, onBehalfOf }`.
- `editAndResubmit`: owner only; status must be SENT_BACK; the type can't change; re-run the rules; `lifecycleService.resubmit`.

### [escalationService.js](../server/src/services/escalationService.js)

- `escalateDue()` finds `PENDING` requests where `stepDeadline ≤ now` (at most 200 per run, oldest first) and calls `escalateOne` for each.
- `escalateOne`:
  ```js
  Request.findOneAndUpdate(
    { _id, version, status: PENDING, currentStepIndex: idx, [`steps.${idx}.escalated`]: { $ne: true } },
    { $set: { escalated: true, assignee: target, currentApprover: target, stepDeadline: null }, $inc: { version: 1 } })
  ```
  The filter is the safety net. If the request was approved meanwhile, or another server process already escalated it, nothing matches, nothing happens, and the function returns `false`.
- `stepDeadline: null` means each step escalates **once**. After that it waits with the new approver.
- The audit entry has `actor: null` (shown as "System"). Both the new approver and the owner are notified.
- `start(intervalMs)`:
  - A `running` flag stops two ticks overlapping if a run takes longer than the interval.
  - `timer.unref()` lets the process exit even though the timer exists, which matters in tests.

### [auditService.js](../server/src/services/auditService.js)

- `record(entry)` turns `actor`/`onBehalfOf` documents into ids.
- `historyFor(id)` returns a request's timeline, oldest first.
- `list(query)` powers the audit explorer, with filters by action, entity, actor and date. The search matches comments or actor names.

### [notificationService.js](../server/src/services/notificationService.js)

- `notify(userId, {...})` creates a notification.
- `notifyMany` de-duplicates the ids first.
- `list` returns the page **plus `unreadCount`** for the bell badge.
- `markRead` and `markAllRead` are always scoped to `user: req.user._id`, so you can't mark someone else's notifications.

### [managerRequestService.js](../server/src/services/managerRequestService.js)

- `create`: the target must hold the MANAGER role and not already be your manager; the line mustn't loop; no other pending request may exist. It audits and notifies every admin.
- `decide`:
  - The request must still be PENDING, and the status flip uses a **conditional update** (`{ _id, status: PENDING }`), so two admins can't both decide it.
  - On approve, the employee's `manager` is updated.
  - It audits, then notifies both the employee and the requested manager.

### [dashboardService.js](../server/src/services/dashboardService.js)

Builds role-specific stat cards with `stat(key, label, value, link, tone)`:

| Role | Shows |
|---|---|
| Employee | leave balance, pending, sent back and approved counts (one aggregation), the 5 latest requests, `hasManager` |
| Manager / HR | awaiting me, delegated to me, my decisions in the last 30 days (from the audit log), direct reports, the 5 oldest waiting. HR also sees the organisation-wide pending count. |
| Admin | users, employees without a manager, pending manager requests, workflows configured, organisation-wide pending |

`countsByStatus` pre-fills every status with 0, so the UI never sees `undefined`.

### [healthService.js](../server/src/services/healthService.js)

Returns `{ status: 'UP', database: 'UP'|'DOWN', version, uptimeSeconds, timestamp }`.

---

## 2.9 Presenter: [requestPresenter.js](../server/src/presenters/requestPresenter.js)

This separates **what's stored** from **what the API returns**.

- `POPULATE` lists which references to expand: the owner, current approver, and each step's people.
- `stepLabel(step)`: the step name, or a sensible default such as "Reporting manager" or "HR approval".
- `summary(r)`: the list-row shape, including a compact `currentStep: { index, name, approver, deadline, escalated }` (only when pending).
- `detail(r, extras)`: the summary plus every step, plus extras (`allowedActions`, `viewer`).
- `userRef(u)`: `{ id, name, email, role }`. Ids become strings.

---

## 2.10 Scripts

- [scripts/seed.js](../server/scripts/seed.js) creates the 8 demo users **through `authService.register`**, so passwords are hashed the normal way. It then sets roles, managers and balances, and creates the 3 workflows. It's **idempotent**: running it again skips anything that exists.
- [scripts/dev-memory-db.js](../server/scripts/dev-memory-db.js) starts a throwaway MongoDB on port 27017 (the same binary the tests use), for machines without Docker or MongoDB.

---

## 2.11 Tests: [server/tests/](../server/tests/)

- [helpers.js](../server/tests/helpers.js):
  - `useDb()` starts an **in-memory MongoDB** before the suite, empties every collection after each test, and stops it at the end. Tests are isolated and need no setup.
  - `makeUser()`, `makeOrg()` (a small company: admin, HR, manager, employee — each with a token) and `makeWorkflows()` create test data.
  - `api()` is Supertest wrapped around `createApp()`, so real HTTP requests run with no network port.
- The suites (`auth`, `users`, `workflows`, `requests`, `lifecycle`, `delegation-escalation`, `misc`) call the real endpoints and assert status codes, error shapes and DB effects. For example, escalation tests call `escalateDue(futureDate)` directly instead of waiting.
- `npm run test:coverage` enforces at least 75% coverage via the `coverageThreshold` in `package.json`.

Next: [03 — Frontend, file by file](03-frontend.md).
