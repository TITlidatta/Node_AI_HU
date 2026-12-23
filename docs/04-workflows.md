# 4. End-to-end workflows

Each section follows one feature from the user's click, through the client and server, to the database and back. File and function names match the code, so you can follow along.

← [03 — Frontend](03-frontend.md) · [01 — Big picture](01-big-picture.md) · [02 — Backend](02-backend.md)

---

## 4.1 Signing in

```
LoginForm ─submit─► LoginPage.onSubmit ─► useLoginMutation ─► baseApi ─POST /auth/login─► server
                                                                                        │
  validate(authSchemas.login) ─► authController.login ─► authService.login ◄────────────┘
      User.findOne(email) + bcrypt.compare ─► signToken({sub, role, tv}) ─► 200 { token, user }
                                                                                        │
authApi.login.onQueryStarted: setToken(token); dispatch(signedIn({token,user})) ◄───────┘
LoginPage: toast "Welcome back" → navigate(location.state.from || '/dashboard')
PublicOnlyRoute/ProtectedRoute now see status='authenticated' → AppShell + Dashboard render
```

1. **LoginForm** (`useForm`) validates on blur. The button stays disabled until both fields are filled.
2. **LoginPage** calls `login(credentials).unwrap()`. `unwrap()` turns RTK Query's result into a normal promise that **throws** on error.
3. **baseApi** sends `POST /api/v1/auth/login`. Vite proxies it to `:5000`.
4. **Server:**
   - `validate` lowercases the email and checks presence.
   - `authService.login` loads the user with the hidden `passwordHash` and `tokenVersion` fields, and bcrypt-compares the password.
   - Wrong email or password → `AppError.unauthorized('Invalid email or password')` → errorHandler → 401 JSON.
5. On success the server signs a JWT and returns `{ token, user }`.
6. **Client:**
   - `onQueryStarted` stores the token in sessionStorage and dispatches `signedIn`.
   - The guards re-render: you're in.
   - If you were bounced from a protected page, `location.state.from` returns you there.

**On failure:** baseApi sees a 401, but the endpoint is `login`, so it **doesn't** log you out. It just shows an error toast with the server's message.

## 4.2 Reloading the page (session restore)

1. `authSlice`'s initial state finds a token in sessionStorage → `status: 'restoring'`.
2. The guards show a "Restoring your session" spinner.
3. `useSessionRestore` runs `useMeQuery` → `GET /auth/me` with the token.
4. **Server:** `authenticate` verifies the token and that `tokenVersion` still matches, then returns the fresh user.
5. Success → `userLoaded` → `authenticated`. Failure (expired or revoked) → `clearToken` + `sessionExpired` → `anonymous` → the guard sends you to `/login`.

## 4.3 Logging out

1. NavBar → `logout()` → `POST /auth/logout`.
2. **Server:** `tokenVersion += 1`. Every token issued so far is now dead, including copies on other tabs or devices.
3. **Client** (`finally`, so this happens even if the server is unreachable):
   - `clearToken()`;
   - `dispatch(loggedOut())`;
   - `resetApiState()` wipes cached data;
   - navigate to `/login`.

## 4.4 Any request with a dead token (401 handling)

If an admin changes your account, or your token expires mid-session, the next API call returns 401. `baseQueryWithErrorHandling` then:

1. clears the token;
2. dispatches `sessionExpired`;
3. toasts the message ("Your session has expired…").

`ProtectedRoute` sees `anonymous` and redirects to `/login`. No page needs any code for this.

---

## 4.5 Admin configures a workflow

1. **WorkflowsPage** lists workflows and warns about request types that have none.
2. **WorkflowEditPage** (`/admin/workflows/LEAVE`) loads `GET /workflows?requestType=LEAVE`. If one exists it's edited; otherwise a new one is created.
3. **WorkflowBuilder** + **WorkflowStepEditor**: the admin adds, reorders and edits steps. `validateWorkflow` gives instant feedback (role required for ROLE steps, whole-number timeout ≥ 1, at least one step without a condition).
4. Save:
   - `toWorkflowPayload` converts strings to numbers;
   - the request is `POST /workflows` (new) or `PUT /workflows/:id` with `version` (existing).
5. **Server:**
   - `validate(workflowSchemas.*)` handles shapes and ranges;
   - `workflowService.assertStepRules` handles cross-field rules;
   - `create` returns 409 if the type already has a workflow;
   - `update` compares `version` with `__v`, then `save()` (optimistic concurrency);
   - an audit entry `WORKFLOW_CREATED` or `WORKFLOW_UPDATED` is written.
6. **Effect:** only requests raised **from now on** use the new steps. Existing requests keep their snapshot.

Seeded example: LEAVE = "Manager review" (1 minute timeout) → "HR review (> 3 days)" (condition `days gt 3`).

## 4.6 Employee raises a request

```
NewRequestPage ─► RequestForm(toPayload) ─► raiseRequest ─POST /requests─► validate(requestSchemas.payload)
   ─► requestService.raise:
        normalise → assertBusinessRules → stepsFor (workflowService.evaluate) → new Request
        → lifecycleService.buildSteps → enterStep(0) → save → audit CREATED → notify approver
   ◄─ 201 detail ─ toast + navigate(/requests/:id); invalidates Request LIST, Dashboard, Inbox
```

Step by step, for a 5-day leave by Eli, whose manager is Morgan:

1. **Client.**
   - NewRequestPage re-fetches `/auth/me` in case a manager was assigned since login.
   - No manager → the form is disabled with a notice.
   - RequestForm validates: start date not in the past, end ≥ start, reason 5–500 characters.
   - It shows "5 days requested · 20 days in your balance".
2. `toPayload` sends only `{ type, startDate, endDate, reason }`.
3. **Server.**
   1. **Joi:** an `amount` on a leave request would be `forbidden`; the dates are converted to Date objects.
   2. **`normalise`:** dates are set to UTC midnight and `days = 5`.
   3. **`assertBusinessRules`:**
      - Eli has a manager ✓
      - the start date isn't in the past ✓
      - no overlapping PENDING, SENT_BACK or APPROVED leave/WFH request ✓
      - balance check: 20 − (days reserved by Eli's other open leave requests) ≥ 5 ✓
   4. **`stepsFor`:** load the LEAVE workflow; `evaluate({ days: 5 })` keeps "Manager review" (no condition) **and** "HR review" (5 > 3).
   5. **`buildSteps`:** the snapshot, with timeouts converted to minutes.
   6. **`enterStep(0)`:**
      - `resolveAssignee(REPORTING_MANAGER)` → Morgan;
      - step 0 becomes `IN_PROGRESS`;
      - `currentApprover = Morgan`;
      - `stepDeadline = now + 1 minute`.
   7. **Save**, write the audit entry `CREATED`, notify Morgan ("New request awaiting your approval").
   8. Return 201 with the populated detail.
4. **Client.**
   - Success toast; navigate to `/requests/<id>`.
   - Invalidated tags refresh "My requests" and the dashboard.
   - Morgan's bell picks up the notification within 30 seconds (its polling interval).

Ways it can fail, and how each one shows up:

| Problem | Server response | What the user sees |
|---|---|---|
| no manager | 409 `NO_MANAGER` | toast with the message |
| overlap | 409 + `fieldErrors.startDate/endDate` | toast + red text under both date fields |
| balance | 409 + `fieldErrors.endDate` | toast + error under end date |
| no workflow for type | 409 | toast "No approval workflow is configured…" |

## 4.7 Approver approves (multi-step)

1. **Morgan's inbox.**
   - `GET /requests/inbox` → `requestService.inbox` finds `status = PENDING AND currentApprover ∈ [Morgan, …anyone who delegated to Morgan today]`, oldest first.
   - Rows reached through a delegation get a "Delegated" badge.
   - The page polls every 30 seconds.
2. **Morgan opens the request.**
   - `GET /requests/:id` → `assertCanView` (Morgan is involved in a step ✓).
   - `actorContext` gives `isApprover: true`.
   - `allowedActions` gives `['APPROVE','REJECT','SEND_BACK']`.
3. **RoleAwareActionBar** shows exactly those three buttons. Morgan clicks Approve and confirms in the CommentDialog (the comment is optional for approve).
4. `actOnRequest({ id, action: 'APPROVE', comment, version: 0 })` → `POST /requests/:id/actions`.
5. **Server, `lifecycleService.act`:**
   1. `assertVersion` (0 = 0 ✓), `actorContext`, `assertAllowed` (PENDING ✓, approver ✓).
   2. Step 0: `decidedBy = Morgan`, `decidedAt`, `status = APPROVED`.
   3. There's a next step → `enterStep(1)`:
      - `resolveAssignee(ROLE HR)` → the oldest HR user, Harper;
      - a new deadline is set.
   4. `commit` → `findOneAndUpdate({ _id, version: 0 }, …, $inc version)` → version 1.
   5. Audit `APPROVE` with `details: { step: 'Manager review', nextStep: 'HR review (> 3 days)' }`.
   6. Notify Eli ("moved to the next step") and Harper ("awaiting your approval").
6. **Client:** success toast; the `afterChange` tags refresh the detail page (now showing step 2 current), the timeline, Morgan's inbox (the request is gone) and the dashboard.
7. **Harper approves.** This is the **last** step:
   - `status = APPROVED`;
   - `currentApprover` and `stepDeadline` are cleared;
   - the leave is deducted atomically, `leaveBalance: 20 → 15`, only if `leaveBalance ≥ 5` at that moment;
   - Eli is notified "fully approved".

**Race condition example.** Morgan and his delegate both click Approve at the same moment. Both send `version: 0`. The first `findOneAndUpdate` matches and bumps the version to 1. The second finds no document with `version: 0`, so it gets **409 "changed by someone else"** and a toast. Nobody approves twice.

## 4.8 Reject, or send back and resubmit

**Reject:**

1. The CommentDialog **requires** a comment.
2. The server's Joi schema also requires one, and `assertAllowed` checks `commentRequired`.
3. `act` sets `status = REJECTED` and saves `lastComment`.
4. Eli is notified with the comment. The request is finished.

**Send back:**

1. As above, but `status = SENT_BACK`.
2. On the detail page, Eli's `allowedActions` becomes `['RESUBMIT','WITHDRAW']`, so the action bar shows "Edit & resubmit" and "Withdraw".
3. **EditRequestPage:**
   - shows the approver's comment;
   - RequestForm is prefilled, with the type locked;
   - it submits `PUT /requests/:id` with `version`.
4. **Server, `requestService.editAndResubmit`:**
   - owner ✓, status SENT_BACK ✓, type unchanged ✓;
   - `normalise`, then `assertBusinessRules` with `excludeId` (so the request doesn't clash with itself);
   - the workflow is re-evaluated (new days may add or remove the HR step);
   - `lifecycleService.resubmit` rebuilds the steps, sets `PENDING`, runs `enterStep(0)` and commits.

**Earlier approvals don't carry over**: the content changed, so everyone reviews again from step 1. Audit `RESUBMIT`; the first approver is notified "(resubmitted)".

## 4.9 Withdraw and cancel (owner actions)

- **Withdraw**:
  - allowed from PENDING or SENT_BACK;
  - a ConfirmDialog, then `POST /requests/:id/withdraw { version }`;
  - status becomes `WITHDRAWN` and the approver is cleared;
  - the approver who was waiting is told "Request withdrawn".
- **Cancel**:
  - only for **APPROVED leave**, and only **before its start date** (the RULES `guard`);
  - the button appears only when that's true, because the server leaves CANCEL out of `allowedActions` otherwise;
  - status becomes `CANCELLED` and the days are **returned** to the balance (`$inc: +days`);
  - audit `CANCEL` with `leaveRestored`.

## 4.10 Delegation

1. **Morgan** opens Delegations, picks Harper with UserPicker, sets the dates, and submits `POST /delegations`.
2. **Server, `delegationService.create`** checks:
   - not delegating to himself;
   - the delegate exists;
   - the end date isn't in the past;
   - no overlap with Morgan's other delegations;
   - **no cycle**: a BFS from Harper through date-overlapping delegations must not reach Morgan.

   It then saves (`endDate` as end-of-day), audits, and notifies Harper.
3. **While the delegation is active:**
   - **Harper's inbox** includes requests where `currentApprover = Morgan`, because `activeDelegatorIds(Harper)` contains Morgan.
   - **On the detail page**, `actorContext` sees that Harper isn't the approver but `isActiveDelegate(Morgan, Harper)` is true, so it returns `isApprover: true, onBehalfOf: Morgan`. The action bar shows a yellow "Acting as a delegate" warning.
   - **When Harper decides**, `act` stores `decidedBy = Harper, onBehalfOf = Morgan` on the step and in the audit entry. The timeline reads "Harper HR approved, on behalf of Morgan Manager".
4. Morgan can delete it (`DELETE /delegations/:id`, delegator only). After the end date, it simply stops matching the date queries.

## 4.11 Auto-escalation

Setup: the LEAVE "Manager review" step has a **1 minute** timeout. Locally the API runs with `ESCALATION_INTERVAL_MS=5000`.

1. Eli raises a leave. `stepDeadline = createdAt + 1 minute`. Morgan does nothing.
2. Every 5 seconds, `escalationService` runs `escalateDue()`: `find({ status: PENDING, stepDeadline ≤ now })`.
3. For the overdue request, `escalateOne`:
   1. `escalationTarget(Morgan, Eli)`: Morgan's own manager is Harper (HR), so the target is Harper. With no manager it would be the oldest HR user; with nobody, `null`.
   2. The **conditional** update:
      `findOneAndUpdate({ _id, version, status: PENDING, currentStepIndex: 0, 'steps.0.escalated': { $ne: true } }, { set escalated, assignee = currentApprover = Harper, stepDeadline = null, version + 1 })`.
      If Morgan approved a split-second earlier, the filter fails and nothing happens.
   3. Audit `ESCALATE` with `actor: null` (shown as **System**) and a comment such as `Step "Manager review" exceeded its 1-minute timeout`.
   4. Harper is notified "Request escalated to you"; Eli is notified "Your request was escalated to Harper HR".
4. `stepDeadline = null` means the step **won't escalate again**. It now waits for Harper.
5. **In the UI:**
   - the request appears in Harper's inbox;
   - StepIndicator shows an "Escalated" badge;
   - the timeline shows the System entry;
   - both bells light up within 30 seconds.

## 4.12 Manager-change request

1. **Eli**, on "My manager", picks Maya (only users with the MANAGER role are listed, and the current manager is excluded) and gives a reason → `POST /manager-change-requests`.
2. **Server, `create`:**
   - Maya holds MANAGER ✓ and isn't already Eli's manager ✓;
   - `assertValidReportingLine` finds no loop ✓;
   - no other pending request exists ✓. The partial unique index enforces this in the DB too.

   It audits, then **notifies every admin**.
3. **Admin**, on Manager requests, clicks Approve (or Reject, which requires a comment) → `POST /manager-change-requests/:id/decision`.
4. **Server, `decide`:**
   - the request is re-checked;
   - the status flips with a conditional update on `status: PENDING`, so two admins can't both decide;
   - on approve, `User.manager = Maya`;
   - it audits and notifies Eli and Maya.
5. Eli's **next** request routes to Maya. Requests already in flight keep their assigned approver.

## 4.13 Admin edits a user

UsersPage → "Edit" → Modal with UserEditForm → `PUT /users/:id { role, managerId, leaveBalance }`.

**Server, `userService.update`:**

- only the fields that actually changed are applied;
- an admin can't change **their own** role;
- the manager change passes `assertValidReportingLine` (no self, no loops);
- one `USER_UPDATED` audit entry is written with a from/to diff.

Because `authenticate` re-reads the user on every request, a role change applies to that user's **next API call**. Their next `/auth/me`, e.g. on reload, updates the UI.

## 4.14 Lists, filters and pagination (every list page)

Take MyRequestsPage, opened from the dashboard card link `/requests?status=PENDING`:

1. `useFilters({ slice: requestsSlice, initial: { status: 'PENDING' } })` dispatches `filtersChanged({ status: 'PENDING' })` once.
2. `filtering.queryArgs` = `{ page: 1, size: 10, sort: 'createdAt,desc', status: 'PENDING' }` (empty values removed).
3. `useGetMyRequestsQuery(queryArgs)` → `GET /requests?page=1&size=10&sort=createdAt,desc&status=PENDING`.
4. **Server:**
   - `validate(listQuery)`;
   - `parsePagination`: the sort field is checked against the whitelist;
   - `find` and `count` run in parallel;
   - the result is `{ items, page, size, totalItems, totalPages, sort }`.
5. **Client:**
   - ListView shows the skeleton, then DataTable + Pagination.
   - **Typing in search** updates `searchText` instantly; after 400 ms `set({ search })` fires, page resets to 1, and a new query runs. RTK Query keeps the old rows visible with `is-refreshing` while it loads.
   - **Clicking a column header** calls `set({ sort: 'type,asc' })`.
   - **Changing page** calls `set({ page: 3 })`. Page changes are the only filter change that doesn't reset to page 1.
   - **Zero results with filters** → "No matching results" + Clear filters → `filtersReset`.
6. On narrow screens the same data renders as cards with a "Sort by" select.
7. Leaving the page resets the slice, so the filters start clean next time.

## 4.15 Notifications and toasts: two different systems

| | **Toasts** | **Notifications** |
|---|---|---|
| What | short pop-ups about something **you just did** | messages about things **others did** that affect you |
| Stored | Redux only (`toastSlice`); gone on refresh | MongoDB `notifications` collection |
| Created by | client: `toastService.success/error(...)`, and baseApi for every error | server: `notificationService.notify(...)` inside services |
| Shown by | ToastContainer (max 3 + queue, 5 seconds each, deduplicated) | NotificationBell (polled every 30 seconds) and the Notifications page |
| Read state | — | `POST /notifications/:id/read` and `/read-all` |

## 4.16 Errors, end to end

```
service: throw AppError.conflict('…')            ← or Joi/Mongoose/Mongo error
  → asyncHandler → next(err) → errorHandler.normalise → { status, code, message, fieldErrors?, path, timestamp }
  → client baseQueryWithErrorHandling → mapApiError → toast (unless silent); 401 → sessionExpired
  → mutation.unwrap() throws the mapped error → useForm.handleSubmit catches → setServerErrors(fieldErrors)
  → FormField shows the message under the right input
```

For **queries**, the error lands in `result.error`, and ListView or the page shows an **ErrorState** with the server's message and a Try Again button (`refetch`).

---

## 4.17 Try it yourself

With the app running (see the root [README](../README.md)):

1. Sign in as `employee1@approveit.test` / `Test@1234`. Raise a **5-day leave**.
2. In a private window, sign in as `manager1@approveit.test`. Approve it from the Inbox. Watch it move to "HR review".
3. Sign in as `hr@approveit.test` and approve it. Back as employee1, the balance has gone from 20 to 15.
4. Raise another leave and **wait just over a minute** without approving. It escalates to Harper HR, shown with a "System" entry in the timeline.
5. As `admin@approveit.test`, open **Audit** to see every action you just took. Open DevTools → Elements to see the `data-atomic` / `data-component` attributes on every part of the page.
