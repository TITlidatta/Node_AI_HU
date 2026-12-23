# ApproveIt

ApproveIt handles multi-step approvals for leave, work-from-home and expense requests. Admins set up one approval workflow per request type. Employees raise requests, and managers and HR approve them. Approvers can delegate while they are away, and a step that times out escalates automatically. Every action is audited.

The UI follows the **ApproveIt design PDF**: its tokens, atoms, molecules and organisms, every screen, the redlines, and the accessibility and motion rules.

- **server/**: Node.js, Express 4, MongoDB (Mongoose 8), JWT and Joi. The REST API is at `/api/v1` and Swagger UI is at `/api-docs`. Passwords are hashed with Node's built-in **`crypto.scrypt`** and no other hashing library.
- **client/**: React 18, Vite, Redux Toolkit with RTK Query, and React Router 6. Components follow **atomic design**. Styling uses **SCSS only**: no UI or component library, no CSS framework, and every icon is an inline SVG.

---

## 1. Run it locally

You need Node 18+ and MongoDB. Without Docker or a local MongoDB, use the in-memory option.

```bash
# 1. Database (pick one)
docker compose up -d                 # MongoDB 7 on :27017
# or
cd server && npm run db:memory       # throwaway in-memory MongoDB on :27017

# 2. API
cd server
cp .env.example .env                 # set JWT_SECRET to a long random string
npm install
npm run seed                         # demo accounts + 3 workflows (safe to re-run)
npm run dev                          # http://localhost:5000  (docs: /api-docs)

# 3. UI
cd client
npm install
npm run dev                          # http://localhost:5173  (proxies /api → :5000)
```

Tests and coverage:

```bash
cd server && npm run test:coverage   # Jest + Supertest + mongodb-memory-server
cd client && npm run test:coverage   # Jest + React Testing Library (jsdom)
```

| Suite  | Tests | Statements | Branches | Functions | Lines |
|--------|------:|-----------:|---------:|----------:|------:|
| server |    55 |     96.5 % |   80.6 % |    95.4 % | 98.3 % |
| client |    99 |     89.9 % |   81.5 % |    85.3 % | 93.3 % |

A suite fails if coverage drops below 75 %. The client Jest config only collects milestone files (`*_[1-5].jsx?`) and their tests.

### Environment variables

| Server (`server/.env`) | Purpose |
|---|---|
| `PORT` | API port (5000) |
| `MONGO_URI` | Mongo connection string |
| `JWT_SECRET` | **Required.** Signing secret. Never commit it. |
| `JWT_EXPIRES_IN` | Token lifetime (8h) |
| `CLIENT_ORIGIN` | CORS allow-list, comma separated |
| `ESCALATION_INTERVAL_MS` | How often the escalation scanner runs (15000) |
| `SCRYPT_COST` | scrypt cost N, a power of two (16384; tests use 1024) |

The client has one variable, `VITE_API_BASE_URL` (default `/api/v1`).

### Demo accounts (password `Test@1234`)

The login page shows these as one-click chips.

| Email | Role | Reports to |
|---|---|---|
| dev.patel@approveit.test | Admin | — |
| isha.rao@approveit.test | HR | — |
| priya.nair@approveit.test | Manager | Isha Rao |
| rahul.menon@approveit.test | Manager | Isha Rao |
| alex.smith, jane.wilson, laura.kim, tom.reed @approveit.test | Employee (20 leave days) | Priya Nair |
| chris.jones, mei.tan @approveit.test | Employee (20 leave days) | Rahul Menon |

Seeded workflows:

| Type | Steps |
|---|---|
| Leave | Reporting manager (48 h), then HR (24 h) if days > 3 |
| WFH | Reporting manager (48 h) |
| Expense | Reporting manager (48 h), then HR (24 h) if amount > ₹5,000 |

---

## 2. Milestone file naming

Each file that belongs to milestone *X* has `_X` at the end of its name, for example `RequestForm_2.jsx`, `lifecycleService_3.js` and `_dashboard_4.scss`. Entry points and tooling keep their usual names: `server.js`, `main.jsx`, configs and test helpers.

| Milestone | Server | Client |
|---|---|---|
| **M1 Foundation** | `app_1`, `config/env_1`, `db_1`, `swagger_1`, `authenticate_1`, `authorize_1`, `validate_1`, `errorHandler_1`, `User_1`, `authService_1`, `healthService_1`, `password_1` (scrypt), `AppError_1`, `seed_1` | Design tokens and mixins, base styles, atoms, form molecules, `Modal_1`, `TopNav_1`, `MobileTabBar_1`, `UserMenu_1`, `AppShell_1`, `AuthLayout_1`, Login and Register, `SystemPages_1` (401/404/500/offline), `HealthPage_1`, `baseApi_1`, auth slice and API, `routes/AppRouter_1` and `guards_1`, `useForm_1` |
| **M2 Configuration** | Workflow, Request and Counter models; workflow, request, user, approver and manager-request services; `pagination_2`, `dates_2` (working days and holidays), `requestPresenter_2` | `RequestForm_2` (Leave, Expense, WFH), `ApprovalPathPreview_2`, `DateRangePicker_2`, `LeaveBalanceMeter_2`, `WorkflowBuilder_2` + `StepCard_2`, `ReportingTreePicker_2`, `UserEditDrawer_2`, My Requests, New Request, Workflows, Users, Manager Requests |
| **M3 Lifecycle** | `lifecycleService_3` (state machine), `escalationService_3`, `delegationService_3`, `auditService_3`, AuditLog and Delegation models | `RequestDetailPage_3`, `ApprovalStepper_3`, `ActionBar_3` (A/R/S shortcuts), `DecisionDialog_3`, `ConflictNotice_3` (409), `AuditTimeline_3`, `InboxPage_3` (J/K navigation, bulk approve), `DelegationsPage_3`, `EditRequestPage_3` |
| **M4 Visibility** | `dashboardService_4`, `analyticsService_4`, `notificationService_4`, `metrics_4`, audit schemas | Employee, Manager and HR/Admin dashboards, `AllRequestsPage_4` (CSV export), `AuditPage_4`, `AnalyticsPage_4`, `NotificationsPage_4`, `NotificationBell_4`, toasts, filter slices |
| **M5 Polish** | — | `DataTable_5` (turns into cards below 768 px), `FilterBar_5` (bottom sheet on mobile), `Pagination_5`, `EmptyState_5` (empty, error and skeleton states), `Skeleton_5`, `useInfiniteList_5`, `useMediaQuery_5`, `useTheme_5`, `_lists_5.scss` |

---

## 3. Client

### Routes

The access rules mirror the server's `authorize(...)` rules exactly.

| Path | Roles | Screen |
|---|---|---|
| `/login`, `/register` | signed out | Auth (split layout, demo chips, password strength) |
| `/health` | public | System status (polls every 15 s) |
| `/dashboard` | all | Role-aware: Employee, Manager, or HR & Admin |
| `/notifications` | all | Notifications (infinite scroll) |
| `/requests`, `/requests/new`, `/requests/:id/edit` | Employee, Manager, HR | My requests, new request, edit a sent-back request |
| `/requests/:id` | owner, approver, HR, Admin | Request detail (stepper, timeline, actions) |
| `/inbox`, `/delegations` | Manager, HR | Approval inbox, delegations |
| `/requests/all`, `/audit`, `/analytics` | HR, Admin | All requests, audit explorer, analytics |
| `/admin/workflows`, `/admin/workflows/:type` | Admin | Workflow list and builder |
| `/admin/users`, `/admin/manager-requests` | Admin | Users (reporting-line tree picker), manager change requests |
| `/unauthorized`, `*` | — | 403 and 404 system pages |

Request URLs use the human request number (`/requests/2041`). The API accepts either the number or the id.

### Structure

```
src/
  api/          baseApi_1: token, error mapping, 401 logout, toasts (409s show inline instead)
  features/*    RTK Query endpoints and slices per domain (auth, requests, workflows, inbox, analytics …)
  components/
    atoms/      Icon, Button, Input, Badge, Avatar, Card, Tooltip, Spinner, Skeleton
    molecules/  FormField, PasswordField, DateRangePicker, RequestCard, SlaRing, StatCard, Tabs, Pagination …
    organisms/  Modal, TopNav, RequestForm, WorkflowBuilder, ApprovalStepper, DecisionDialog, DataTable …
    templates/  AppShell, AuthLayout, PageHeader
    pages/      one page per route
  hooks/        useForm, useFilters, useDebounce, useMediaQuery, useTheme, useInfiniteList …
  routes/       AppRouter + guards (Protected, Role, PublicOnly)
  styles/       abstracts/ (tokens, mixins) · base/ · components/ (one partial per milestone area) · main_1.scss
  utils/        constants, format (₹, dates, relative time), dates (working days), navigation per role
```

### Brownie points implemented

- **Analytics** (`/analytics`): average approval time per week, rejection rate by type, an approver heatmap and the slowest requests. The charts are hand-drawn SVG with no chart library.
- **Dark mode**: follows the system setting, can be toggled from the user menu, and the choice persists. Every colour is a token.
- **Infinite scroll**: notifications load more through an IntersectionObserver sentinel, with a "Load more" button as a fallback.

---

## 4. API

Base URL `/api/v1`. The full OpenAPI spec is at `/api-docs`.

**Pagination.** Every list takes `?page=1&size=10&sort=field,dir` and returns `{ items, page, size, totalItems, totalPages, sort }`. `size` is capped at 100. Each list only accepts sort fields from its whitelist.

**Errors.** Every error has the same shape: `{ status, code, message, fieldErrors?, path, timestamp }`. A 409 means a stale `version`, an invalid transition, a duplicate, or a manager change already pending.

| Method & path | Who | Notes |
|---|---|---|
| `GET /health` | public | `{ status, database, version, uptimeSeconds, timestamp }`. Returns 503 when the DB is down. |
| `POST /auth/register` · `POST /auth/login` | public | New users are always EMPLOYEE |
| `GET /auth/email-available?email=` | public | Async check used on the registration form |
| `POST /auth/logout` · `GET /auth/me` | any | Logout bumps `tokenVersion`, which revokes every token already issued |
| `GET /users` · `PUT /users/:id` | any · Admin | Filters: `role`, `hasManager`. Reporting-line cycles are rejected. |
| `GET /leave-balance` | any | |
| `POST/GET /manager-change-requests`, `POST …/:id/decision` | requester / Admin | One pending request per user |
| `GET /workflows/preview?type=&days=&amount=` | Employee, Manager, HR | Live approval path, with skipped steps and resolved approvers |
| `GET/POST /workflows`, `GET/PUT /workflows/:id` | Admin | One workflow per type. `PUT` needs `version`. |
| `POST /requests` · `GET /requests` · `PUT /requests/:id` | Employee, Manager, HR | Raise a request, list your own, or edit and resubmit one that was sent back |
| `GET /requests/inbox?scope=all\|mine\|delegated\|decided` | Manager, HR | Adds `counts { mine, delegated }`. Each row has a `viaDelegation` flag. |
| `GET /requests/all` | HR, Admin | Filters: status, type, owner, dates, search |
| `GET /requests/:ref` · `/history` | owner, approver, HR, Admin | `ref` is an id or a request number. Returns `allowedActions`, plus `requesterContext` or `ownerBalance`. |
| `POST /requests/:ref/actions` | approver / delegate | `{ action: APPROVE\|REJECT\|SEND_BACK, comment?, version }` |
| `POST /requests/:ref/withdraw` · `/cancel` | owner | `{ version }` |
| `GET /audit` | HR, Admin | Filters: action, entityType, actorId, requestNumber, from, to |
| `GET /analytics?weeks=8` | HR, Admin | Feeds the analytics brownie |
| `GET/POST /delegations`, `DELETE /delegations/:id` | Manager, HR | |
| `GET /notifications`, `POST /notifications/:id/read`, `POST /notifications/read-all` | any | |
| `GET /dashboard/summary` | any | Employee, Manager or organisation shape, depending on the role |

---

## 5. Lifecycle and design decisions

```
           APPROVE (more steps) ──┐
PENDING ── APPROVE (last step) ──► APPROVED ── CANCEL (leave, before start) ──► CANCELLED
   │  ▲
   │  └── RESUBMIT ◄── SENT_BACK ◄── SEND_BACK (comment required)
   ├── REJECT (comment required) ──► REJECTED
   └── WITHDRAW (also from SENT_BACK) ──► WITHDRAWN
```

- **Transitions are data.** `lifecycleService_3.RULES` drives the server-side checks and the `allowedActions` sent to the UI, so the buttons always match what the server allows.
- **Workflow snapshot.** The steps whose conditions match are copied onto the request when it is raised or resubmitted. Editing a workflow therefore affects only new requests.
- **Approver resolution.**
  - A reporting-manager step goes to the owner's manager.
  - A role step goes to a user with that role.
  - If nobody fits, the step falls back to HR, then Admin. The UI warns about a missing manager but still allows the request.
  - An active delegation redirects the step to the delegate, who decides "on behalf of" the original approver.
- **Optimistic concurrency.** Requests and workflows carry a `version`. A stale write returns 409, and the UI shows the conflict notice from the design.
- **Escalation.** A scheduler finds steps past their deadline. Each one is reassigned with a single atomic conditional update, so a step escalates exactly once even across several instances. Escalations are audited as system actions.
- **Leave.** Days count working days only, skipping weekends and the holiday list in `dates_2`. Days are deducted atomically on final approval and restored on cancel.
- **Auth.**
  - Passwords are stored as `scrypt$N$r$p$salt$hash` using `crypto.scrypt` with a random 16-byte salt, and compared with `crypto.timingSafeEqual`.
  - JWTs carry `tokenVersion`, so logout revokes them on the server too.
  - The client keeps the token in `sessionStorage`.
- **Notifications** and the inbox count are fetched by polling every 30 s. They are not pushed.
