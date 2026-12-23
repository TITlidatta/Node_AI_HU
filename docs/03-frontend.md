# 3. Frontend, file by file

This goes through `client/src`, from the moment the page loads down to the smallest button.

← [02 — Backend](02-backend.md) · [04 — Workflows](04-workflows.md) → · [01 — Big picture](01-big-picture.md)

---

## 3.1 Boot sequence

```
index.html ─► main.jsx ─► <Provider store> ─► <BrowserRouter> ─► <App/> ─► useSessionRestore() + <AppRouter/>
```

### [client/index.html](../client/index.html)

The only HTML page. It contains `<div id="root">` and a small **inline script** that reads `localStorage['approveit.theme']` and sets `<html data-theme="dark">` **before React loads**. Without it, dark-mode users would see a white flash on every reload.

### [src/main.jsx](../client/src/main.jsx)

```jsx
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>      {/* makes Redux available to every component */}
      <BrowserRouter>             {/* makes the URL available (useNavigate, useParams…) */}
        <App />
      </BrowserRouter>
    </Provider>
  </StrictMode>
);
```

It also imports the CSS files in layer order: `tokens → base → atoms → molecules → organisms → templates`.

### [src/app/App.jsx](../client/src/app/App.jsx)

```jsx
export function App() { useSessionRestore(); return <AppRouter />; }
```

### [src/config/env.js](../client/src/config/env.js)

`apiBaseUrl` comes from `VITE_API_BASE_URL` (default `/api/v1`). Vite inlines `import.meta.env.VITE_*` values into the bundle at build time, so **secrets must never go here**. In Jest, `import.meta` doesn't exist, so `jest.config.cjs` maps this file to [src/test/envMock.js](../client/src/test/envMock.js).

---

## 3.2 The Redux store

### [src/app/store.js](../client/src/app/store.js)

```js
export const rootReducer = combineReducers({
  [baseApi.reducerPath]: baseApi.reducer,   // RTK Query's cache ("api")
  auth, toasts, requests, inbox, workflows, delegations,
});
export function makeStore(preloadedState) {
  const store = configureStore({ reducer: rootReducer, preloadedState,
    middleware: (getDefault) => getDefault().concat(baseApi.middleware), devTools: env.isDev });
  bindToastDispatch(store.dispatch);   // lets non-React code raise toasts
  setupListeners(store.dispatch);      // enables refetchOnFocus / refetchOnReconnect
  return store;
}
```

- `makeStore` is a **factory**, so each test gets a fresh store with its own `preloadedState` (e.g. "logged in as HR").
- `baseApi.middleware` is what makes RTK Query's caching, polling and invalidation work.
- Redux DevTools is enabled in development only.

### [src/app/hooks.js](../client/src/app/hooks.js)

`useAppDispatch` and `useAppSelector`: the normal hooks, plus JSDoc types so the editor autocompletes state.

### Slices: client-only state

| Slice | File | State | Notes |
|---|---|---|---|
| auth | [authSlice.js](../client/src/features/auth/authSlice.js) | `{ token, user, status }` | see below |
| toasts | [toastSlice.js](../client/src/features/notifications/toastSlice.js) | `{ visible: [], queue: [] }` | see below |
| requests / inbox / workflows / delegations | e.g. [requestsSlice.js](../client/src/features/requests/requestsSlice.js) | filters `{ page, size, sort, search, …}` | built by `createFilterSlice` |

**authSlice.** `status` is one of three values:

- `'restoring'`: a token was found in storage and we're checking it with the server;
- `'authenticated'`;
- `'anonymous'`.

The initial state is a **function** that reads the stored token when the store is created. The reducers are `signedIn` (after login) and `userLoaded` (after `/auth/me`). Two shared actions from [authActions.js](../client/src/features/auth/authActions.js), `loggedOut` and `sessionExpired`, both reset to anonymous. They live in their own file so `baseApi` can dispatch them without a circular import. Selectors (`selectRole`, `selectHasManager`, …) are the only way components read auth state.

**toastSlice.**

- `toastAdded` uses a `prepare` callback to add an `id` (`nanoid`).
- It drops **duplicates** (same message and variant already showing).
- At most `MAX_VISIBLE = 3` toasts show at once; extras wait in `queue`.
- `toastDismissed` removes one toast and promotes the next from the queue.

**[createFilterSlice.js](../client/src/features/shared/createFilterSlice.js).** A slice **factory**, so four lists share one implementation. `filtersChanged(patch)` merges the patch and **resets to page 1 unless the patch is itself a page change**: if you change a filter while on page 5, page 5 might not exist any more.

---

## 3.3 Talking to the server

### [src/api/baseApi.js](../client/src/api/baseApi.js): one fetch wrapper for every call

```js
const rawBaseQuery = fetchBaseQuery({
  baseUrl: env.apiBaseUrl,
  prepareHeaders: (headers) => { const t = getToken(); if (t) headers.set('Authorization', `Bearer ${t}`); return headers; },
});

export async function baseQueryWithErrorHandling(args, api, extraOptions = {}) {
  const result = await rawBaseQuery(args, api, extraOptions);
  if (!result.error) return result;
  const error = mapApiError(result.error);                 // one error shape
  if (error.status === 401 && api.endpoint !== 'login') {  // token invalid/expired/revoked
    clearToken(); api.dispatch(sessionExpired());           // → guards redirect to /login
  }
  if (!extraOptions.silent) toastService.error(error.message);  // global error toast
  return { error, meta: result.meta };
}
```

Every endpoint gets these behaviours for free:

- the token is attached;
- errors are mapped into one shape;
- **automatic logout on 401**. Login is excluded, because there a 401 just means wrong password;
- an error toast, unless the endpoint opts out with `extraOptions: { silent: true }`. Background calls like the notification poll or `/auth/me` opt out.

`createApi({ endpoints: () => ({}) })` starts **empty**. Each feature adds its own endpoints with `baseApi.injectEndpoints(...)`, so the API is split by domain but shares one cache. `TAGS` lists every cache tag. `cleanParams` drops empty filter values, so the URL doesn't contain `?status=&type=`.

### [src/api/errorMapper.js](../client/src/api/errorMapper.js)

It converts every kind of failure into `{ status, code, message, fieldErrors, data }`:

- a server JSON error → its own message and fieldErrors;
- a server error without a body → a default message for that status;
- `FETCH_ERROR` (server unreachable) → "Cannot reach the server…";
- `TIMEOUT_ERROR` and `PARSING_ERROR` → friendly messages.

Because errors always have `fieldErrors`, forms can display server validation messages next to the right inputs.

### Feature API files (RTK Query endpoints)

| File | Endpoints | Cache tags |
|---|---|---|
| [auth/authApi.js](../client/src/features/auth/authApi.js) | register, login, logout, me, checkEmail | `Me` |
| [requests/requestsApi.js](../client/src/features/requests/requestsApi.js) | getMyRequests, getInbox, getAllRequests, getRequest, getRequestHistory, raiseRequest, updateRequest, withdrawRequest, cancelRequest, actOnRequest | `Request` (per id and `LIST`), `History`, `Inbox` |
| [notifications/notificationsApi.js](../client/src/features/notifications/notificationsApi.js) | getNotifications, markNotificationRead, markAllNotificationsRead | `Notification` |
| [users/usersApi.js](../client/src/features/users/usersApi.js) | getUsers, updateUser, getLeaveBalance | `User`, `LeaveBalance` |
| [workflows/workflowsApi.js](../client/src/features/workflows/workflowsApi.js) | getWorkflows, getWorkflow, createWorkflow, updateWorkflow | `Workflow` |
| [delegations/delegationsApi.js](../client/src/features/delegations/delegationsApi.js) | getDelegations, createDelegation, deleteDelegation | `Delegation` |
| [managerRequests/managerRequestsApi.js](../client/src/features/managerRequests/managerRequestsApi.js) | getManagerRequests, createManagerRequest, decideManagerRequest | `ManagerRequest` |
| [dashboard/dashboardApi.js](../client/src/features/dashboard/dashboardApi.js) | getDashboard | `Dashboard` |
| [audit/auditApi.js](../client/src/features/audit/auditApi.js) | getAudit | `Audit` |
| [health/healthApi.js](../client/src/features/health/healthApi.js) | getHealth (silent) | — |

Two patterns to understand:

**Side effects with `onQueryStarted`** (in authApi):

```js
login: build.mutation({
  query: (body) => ({ url: '/auth/login', method: 'POST', body }),
  async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
    const { data } = await queryFulfilled;   // wait for the server
    setToken(data.token);                    // persist the token
    dispatch(signedIn(data));                // update Redux → guards let you in
  },
}),
```

`logout` clears the token **in a `finally` block**, so you're signed out locally even if the server call fails. It also calls `baseApi.util.resetApiState()` to wipe the cache, so the next user can't see the previous user's data. `me` dispatches `userLoaded` on success, or `sessionExpired` on failure.

**Invalidation after a lifecycle change** (in requestsApi):

```js
const afterChange = (id) => [{ type: 'Request', id }, { type: 'Request', id: 'LIST' }, { type: 'History', id },
  'Inbox', 'Dashboard', 'Notification', 'LeaveBalance', 'Audit'];
actOnRequest: build.mutation({ query: ({ id, ...body }) => ({ url: `/requests/${id}/actions`, method: 'POST', body }),
  invalidatesTags: (_r, _e, { id }) => afterChange(id) }),
```

One approval can change the detail page, the lists, the timeline, the inbox, the dashboard counters, the bell and the leave balance. Invalidating all those tags makes every mounted view refetch.

### [src/services/tokenStorage.js](../client/src/services/tokenStorage.js)

`getToken`, `setToken` and `clearToken`, backed by **sessionStorage**: the token survives a page refresh but not closing the tab. A `memoryBackend` is included as a stricter alternative (more resistant to XSS, but a refresh signs you out); switch by changing `STORAGE`. Every call is wrapped in `try/catch` because storage can be blocked, for example in some private-browsing modes.

### [src/services/toastService.js](../client/src/services/toastService.js)

`toastService.success(msg)`, `.error`, `.warning` and `.info` can be called from **anywhere**, including non-React code like `baseApi`. It works by keeping a reference to `store.dispatch` (set by `bindToastDispatch` in `makeStore`) and dispatching `toastAdded`.

---

## 3.4 Hooks

### [useSessionRestore.js](../client/src/hooks/useSessionRestore.js)

```js
const status = useAppSelector(selectAuthStatus);
useMeQuery(undefined, { skip: status !== 'restoring' });
```

On a page refresh with a stored token, the status starts as `'restoring'`, so `/auth/me` runs. Success → `authenticated`; failure → `anonymous`. Meanwhile, the guards show a spinner instead of bouncing you to login.

### [useForm.js](../client/src/hooks/useForm.js): every form uses this

State: `values`, `touched`, `serverErrors`, `submitted` and `submitting`.

- `errors = useMemo(() => validate(values))` re-validates on every change; `isValid` is true when there are no errors.
- `errorFor(name)` decides what to **show**: the server error if there is one; otherwise the client error, **only if the field was touched (blurred) or the form was submitted**.
- `setValue` also clears that field's server error, so once you edit the field the stale message disappears.
- `handleSubmit`: `preventDefault`, mark submitted, stop if invalid or already submitting, `await onSubmit(values)`. If it throws an object with `fieldErrors` (our mapped API error), those are stored as `serverErrors` and appear under the fields.
- `field(name)` returns `{ name, value, onChange, onBlur, invalid }`, so inputs are wired with one spread: `<Input {...form.field('email')} />`.

### [useFilters.js](../client/src/hooks/useFilters.js): every list uses this

- It works with a **Redux filter slice** (shared state; reset when the page unmounts) or with **local state** when no slice is passed.
- `set(patch)` → `filtersChanged`; `reset()` → `filtersReset`.
- `initial` applies URL parameters once on mount. The dashboard's "Pending" card links to `/requests?status=PENDING`, and `pickParams` reads that.
- **Debounced search.** The input updates `searchText` immediately (so typing feels instant), but the `search` filter (and so the API call) changes only after 400 ms without typing, via `useDebounce`.
- `queryArgs` is the cleaned filter object, passed straight into a query hook.
- `activeCount` is how many filters differ from their defaults. It drives the "Clear filters" button and the "No matching results" empty state.

### Small hooks

| Hook | What it does |
|---|---|
| [useDebounce](../client/src/hooks/useDebounce.js) | returns a value only after it has stopped changing for `delay` ms. A `setTimeout` is restarted on every change, and the cleanup clears the old one. |
| [useMediaQuery](../client/src/hooks/useMediaQuery.js) | `true` when a CSS media query matches; listens for changes. `BREAKPOINTS.mobile` is `max-width: 767.98px`. |
| [useTheme](../client/src/hooks/useTheme.js) | `theme` is `'light'` or `'dark'`. It starts from the saved value, otherwise the OS preference. It writes `data-theme` on `<html>` and saves to localStorage. |
| [useMutationAction](../client/src/hooks/useMutationAction.js) | wraps a mutation: `trigger(arg).unwrap()`, then a success toast. Errors are re-thrown so `useForm` can show `fieldErrors`. |

---

## 3.5 Routing and guards

### [src/routes/AppRouter.jsx](../client/src/routes/AppRouter.jsx)

```jsx
<Routes>
  <Route element={<PublicOnlyRoute />}>          {/* signed-in users bounce to /dashboard */}
    <Route path="/login" … /> <Route path="/register" … />
  </Route>
  <Route element={<AppShell />}>                 {/* NavBar + page + toasts */}
    <Route path="/health" … />                   {/* public, but inside the shell */}
    <Route element={<ProtectedRoute />}>         {/* must be signed in */}
      <Route path="/dashboard" … /> <Route path="/requests/:id" … /> …
      <Route element={<RoleRoute roles={ROUTE_ROLES.employee} />}> /requests, /requests/new, /requests/:id/edit, /my-manager </Route>
      <Route element={<RoleRoute roles={ROUTE_ROLES.approver} />}> /inbox, /delegations </Route>
      <Route element={<RoleRoute roles={ROUTE_ROLES.oversight} />}> /oversight/requests, /oversight/audit </Route>
      <Route element={<RoleRoute roles={ROUTE_ROLES.admin} />}> /admin/users, /admin/workflows, … </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  </Route>
</Routes>
```

Nested **layout routes** render nothing themselves except an `<Outlet/>`. That lets one guard protect a whole group of pages.

### [src/routes/guards.jsx](../client/src/routes/guards.jsx)

- `ProtectedRoute`:
  - `restoring` → full-page spinner;
  - not authenticated → `<Navigate to="/login" state={{ from: location }}>`. `from` is remembered so login can send you back where you were;
  - otherwise → `<Outlet/>`.
- `RoleRoute({ roles })`: the wrong role → `/unauthorized`.
- `PublicOnlyRoute`: already signed in → `/dashboard`.

### [src/utils/navigation.js](../client/src/utils/navigation.js): single source of truth

- `NAV_LINKS` pairs each path with its label and the roles allowed.
- `linksForRole(role)` builds the navbar.
- `ROUTE_ROLES` gives the role groups used by the router.
- `QUICK_ACTIONS` holds the dashboard shortcuts per role.

Changing who can see a page means editing one place.

---

## 3.6 Utils

| File | Contents |
|---|---|
| [constants.js](../client/src/utils/constants.js) | `ROLES`, labels (`REQUEST_TYPE_LABELS`, `STATUS_LABELS`, `ROLE_LABELS`, `EXPENSE_CATEGORY_LABELS`, `ACTION_LABELS`), status → badge colour, `CONDITION_FIELDS_BY_TYPE`, and `toOptions(labels)` to turn a label map into `<select>` options |
| [validation.js](../client/src/utils/validation.js) | `rules.*` are tiny functions `(value, allValues) => message \| undefined`. `createValidator({ field: [rule, rule] })` runs each field's rules in order and keeps the **first** failure. `PASSWORD_PATTERN` is the same regex as the server's. |
| [format.js](../client/src/utils/format.js) | `Intl` formatters for dates (UTC, to match the server), date-times and money; `inclusiveDays` (same maths as the server); `relativeTime` ("5 minutes ago"); `requestSummary` (one-line description of a request); `initials` for avatars |
| [cx.js](../client/src/utils/cx.js) | `cx('btn', active && 'is-active')` joins truthy class names |

---

## 3.7 Components by atomic layer

Every file starts with `@atomic`, `@component`, `@spec` and `@composedOf`, and its root element has `data-atomic` / `data-component`.

### Atoms: [components/atoms/](../client/src/components/atoms/)

Atoms are pure presentation: props in, markup out. They have no Redux and no API calls.

| Atom | Purpose and notable details |
|---|---|
| **Button** | variants (`primary`, `secondary`, `ghost`, `danger`, `success`, `link`) and sizes. `loading` swaps the icon for a spinner and **disables** the button, preventing double submits. If `to` is given, it renders a router `<Link>` with the same styling. `forwardRef` lets parents focus it. |
| **IconButton** | icon-only button with a required `label`, used as `aria-label` for screen readers. Has an optional `badge` (caps at `99+`) and a 44×44 px tap target. |
| **Icon** | inline SVG icon set; decorative (`aria-hidden`) unless given a `title`. |
| **Input / Select / Textarea** | native controls. `invalid` sets `aria-invalid`. Select takes `options=[{value,label}]` and an optional placeholder option. |
| **Label** | `<label>` with a required marker. |
| **Badge / StatusBadge** | coloured pill. StatusBadge maps a request status to a label and tone (e.g. `SENT_BACK` → "Sent back", info). |
| **Card** | surface container. |
| **Alert** | banner with a tone, optional title and optional action. Danger alerts use `role="alert"` (announced right away); others use `role="status"`. |
| **Avatar** | initials in a circle. |
| **Skeleton / LoadingSpinner** | loading placeholders. |

### Molecules: [components/molecules/](../client/src/components/molecules/)

Molecules are small groups of atoms; still props only.

**FormField** is the most important one:

```jsx
const control = cloneElement(children, { id, 'aria-describedby': describedBy, 'aria-required': required, invalid: Boolean(error) });
return (<div className="field"> <Label htmlFor={id}>…</Label> {control} {error ? <p id={`${id}-error`} role="alert">…</p> : hint…} </div>);
```

It takes **any** control as a child and injects an auto-generated `id` (`useId`), linking the label and the error message to it for accessibility. This is why page code can just write `<FormField label="Email" error={…}><Input …/></FormField>`.

| Molecule | Purpose |
|---|---|
| PasswordField (+ PasswordToggle) | input plus show/hide button (switches `type="password"` and `"text"`) |
| SearchInput | search icon, input and clear button. Debouncing happens in `useFilters`, not here. |
| DateRangeField | from/to date inputs |
| Pagination | "11–20 of 35", previous/next, rows-per-page. Calls `onChange({ page })` or `onChange({ size, page: 1 })`. Hidden when there are no items. |
| ToastItem | one toast. A `useEffect` starts a 5-second timer that calls `onDismiss`, and **clears it on unmount** to avoid leaks. Errors use `role="alert"`. |
| EmptyState / ErrorState / SkeletonLoader | the three list states (spec 5.2). ErrorState shows the server's message and a "Try Again" button that calls `refetch`. |
| StatCard / QuickActionCard / LeaveBalanceCard | dashboard tiles; a StatCard becomes a link when given `link` |
| NavItem | `NavLink` with an active style |
| NotificationItem | one notification. Clicking marks it read (if unread) and navigates to its `link`. |
| AuditEntry | one timeline row: actor (or "System"), "on behalf of …", status change, step name, comment, and escalation details |
| StepIndicator | the request's steps as a list with done, current and upcoming states; marks escalated steps and shows "Approved by X on behalf of Y" |
| DetailItem | `<dt>/<dd>` pair; shows "—" when empty |
| ThemeToggle | `useTheme().toggle`; the label says what it will switch *to* |
| WorkflowStepEditor | the fields for one workflow step: name, approver type, role (only when type is ROLE), optional condition (checkbox; field options depend on request type), timeout and unit, and move-up/move-down/remove buttons. Reports changes with `onChange(patch)`. |

### Organisms: [components/organisms/](../client/src/components/organisms/)

Organisms are full sections of a screen. Some hold state or call APIs.

**Forms** (each uses `useForm` + `createValidator` + FormField):

- **LoginForm**: email and password. Submits with the email trimmed and lowercased.
- **RegisterForm**: name, email, password and confirm. It adds a **live email check**:
  1. the email is debounced for 500 ms;
  2. if it looks valid, `checkEmail` is called (with a `cancelled` flag in the effect cleanup, so a slow old response can't overwrite a newer one);
  3. FormField shows a spinner meanwhile, then either "Email is available" or "already registered";
  4. submit stays disabled while checking or if the email is taken.

  There are **no role or manager fields**: new users are always employees.
- **RequestForm**: adapts to the type through `FIELDS_BY_TYPE`. `validatorFor(type)` builds the matching rules (dates for leave/WFH; amount, category and date for expenses). It shows a live "3 days requested · 20 in your balance" note, turning into a warning when over. `toPayload` sends **only** that type's fields, matching the server's `forbidden()` rules. `lockType` is used on the resubmit page.
- **WorkflowBuilder**: the name plus a list of `WorkflowStepEditor`s, with add (max 10), remove and reorder (swap neighbours). `validateWorkflow` mirrors the server's rules, including "at least one step without a condition". `toWorkflowPayload` converts strings to numbers.
- **UserEditForm**, **ManagerRequestForm**, **DelegationForm**: admin edit of role, manager and balance (your own role is locked); ask for a new manager; delegate to someone for a date range.
- **UserPicker**: a search box plus `<select>`. It queries `/users?search=…&role=…` with a debounce, removes `excludeIds` (e.g. your current manager), and keeps the selected person visible even if they're outside the current search results. `forwardRef` lets it work inside FormField like any input.

**Dialogs:**

- **Modal**: rendered with `createPortal` into `document.body`, so it sits above everything. It moves focus inside on open and **restores** it on close, closes on Esc or an overlay click, and locks page scroll. On mobile it goes full-screen (CSS).
- **CommentDialog**: Modal + Textarea. When `required`, the confirm button stays disabled until a comment is typed. The comment is trimmed before sending.
- **ConfirmDialog**: "Are you sure?" with confirm and cancel.

**Lists:**

- **DataTable**: one component, two layouts.
  - Desktop: a `<table>` with sortable headers. Clicking toggles `asc`/`desc` and `aria-sort` reports the state. Rows can be clicked or opened with **Enter** (`tabIndex=0`).
  - Mobile (`useMediaQuery`): a **card list**. The `primary` column becomes the card title and a "Sort by" select replaces the headers.
- **ListView** picks the right state for any list:
  ```
  isLoading → SkeletonLoader
  error     → ErrorState (Try Again → refetch)
  no items  → filters active ? "No matching results" + Clear filters : the page's own EmptyState
  otherwise → DataTable + Pagination
  ```
  While refetching it adds `is-refreshing` and `aria-busy` instead of blanking the list.
- **FilterBar**: SearchInput + one Select per filter + an optional DateRangeField + a "Clear filters" button when any filter is active. It takes the `filtering` object returned by `useFilters`, so every list page uses the same bar.
- **RequestLists.jsx**: `MyRequestsList`, `InboxList` (shows a "Delegated" badge using `viaDelegation`) and `AllRequestsTable`. Each is a ListView with its own column definitions.
- **AdminLists.jsx**: `UserList`, `WorkflowList`, `ManagerRequestList` (with approve/reject buttons for admins), `DelegationList` and `AuditExplorer`.

**Request detail:**

- **RequestDetailCard**: every field of the request plus the current step and the last comment.
- **AuditTimeline**: a list of AuditEntry, with loading, error and empty states.
- **RoleAwareActionBar**: shows **only** the buttons in `request.allowedActions`, which the server computed for this user.
  - Approve, Reject and Send back open a `CommentDialog`; the comment is required for reject and send back.
  - Withdraw and Cancel leave open a `ConfirmDialog`.
  - "Edit & resubmit" links to the edit page.
  - Each call sends `version` (for the 409 check) and shows a success toast; errors are already toasted by `baseApi`.
  - With no actions, it explains why: oversight view for HR/Admin, "this request is approved" for the owner, and so on.
  - When `viewer.onBehalfOf` is set, a warning says "Acting as a delegate".

**Global chrome:**

- **NavBar**: brand, `linksForRole(user.role)`, Health, theme toggle, NotificationBell, user name and role, and logout. Logout calls the mutation, then navigates to `/login`. On small screens a hamburger toggles the links; the menu closes automatically when the route changes.
- **NotificationBell**:
  - `useGetNotificationsQuery({ size: 8 }, { pollingInterval: 30000, refetchOnFocus: true })`: RTK Query re-fetches every 30 seconds and when you return to the tab.
  - The badge shows `unreadCount`. The panel lists items with "Mark all read".
  - It closes on an outside click (`mousedown` + `ref.contains`) or Esc. Its listeners are added only while open and removed in the cleanup.
- **ToastContainer**: renders the visible toasts from Redux plus "+N more" for the queue. `aria-live="polite"` makes screen readers announce new toasts.

### Templates: [components/templates/](../client/src/components/templates/)

| Template | Role |
|---|---|
| **AppShell** | skip-to-content link, NavBar, `<main>` containing `<Outlet/>` (the current page), ToastContainer |
| **AuthLayout** | split screen: brand panel and form card, with a theme toggle and toasts. Used by login and register. |
| **PageTemplate** | page frame: `<h1>` title, description, header actions, content. Also sets `document.title`. `narrow` limits the width for forms. |

### Pages: [components/pages/](../client/src/components/pages/)

Pages connect everything: read the route, call query hooks, pass data to organisms inside a template.

| File | Pages | What they do |
|---|---|---|
| [AuthPages.jsx](../client/src/components/pages/AuthPages.jsx) | Login, Register | Login: `login(...).unwrap()` → welcome toast → navigate to `location.state.from` or `/dashboard`. Register: on success → toast → `/login` with the email prefilled. |
| [DashboardPage.jsx](../client/src/components/pages/DashboardPage.jsx) | Dashboard | greeting by time of day; a "no manager" warning for employees; StatCards from `/dashboard/summary`; QuickActionCards; a recent/oldest-waiting table (not for admins) |
| [HealthPage.jsx](../client/src/components/pages/HealthPage.jsx) | Health | polls `/health` every 15 seconds. `deriveHealth` also handles the 503 case (its body still has `status`/`database`) and network errors (server DOWN). |
| [RequestPages.jsx](../client/src/components/pages/RequestPages.jsx) | MyRequests, NewRequest, RequestDetail, EditRequest | see below |
| [ApproverPages.jsx](../client/src/components/pages/ApproverPages.jsx) | Inbox, Delegations | Inbox polls every 30 seconds. Delegations: form + list + remove confirmation. |
| [OversightPages.jsx](../client/src/components/pages/OversightPages.jsx) | AllRequests, Audit | FilterBar + list, for HR and Admin |
| [AdminPages.jsx](../client/src/components/pages/AdminPages.jsx) | Users, Workflows, WorkflowEdit, ManagerRequests | Users: list + edit Modal. Workflows: list + "missing types" warning. WorkflowEdit: loads the type's workflow (or none) → WorkflowBuilder → create or update (with `version`). ManagerRequests: approve, or reject with a required comment. |
| [AccountPages.jsx](../client/src/components/pages/AccountPages.jsx) | MyManager, Notifications, Unauthorized, NotFound | MyManager: balance, current manager, ManagerRequestForm (disabled while one is pending) and history. Notifications: full paginated list with "mark all". |

The request pages in detail:

- **MyRequestsPage**: `useFilters({ slice: requestsSlice, initial: pickParams(url, ['status','type']) })` → `useGetMyRequestsQuery(filtering.queryArgs)` → FilterBar + MyRequestsList.
- **NewRequestPage**:
  - It re-fetches `/auth/me` (`refetchOnMountOrArgChange`), so a manager assigned since login is noticed.
  - It reads `?type=` from quick actions and passes the leave balance to the form.
  - Without a manager, it shows a notice and **disables** the form.
  - On submit: `raise(payload).unwrap()` → toast → navigate to the new request.
- **RequestDetailPage**: two queries (request + history) → RequestDetailCard, StepIndicator, RoleAwareActionBar and AuditTimeline in a two-column layout.
- **EditRequestPage**: only if `allowedActions` includes `RESUBMIT`. It shows the approver's comment and a prefilled RequestForm with the type locked. It submits with `version`.

---

## 3.8 Styles: [client/src/styles/](../client/src/styles/)

- [tokens.css](../client/src/styles/tokens.css) defines **design tokens** as CSS variables (`--color-bg`, `--color-primary`, spacing, radius…) under `:root`, and overrides them under `[data-theme="dark"]`. Components only use the variables, so **dark mode is just swapping variable values**.
- `base.css` has resets and typography. Then one file per atomic layer (`atoms.css`, `molecules.css`, `organisms.css`, `templates.css`), mirroring the component folders.
- Responsive rules use media queries at 768 px and 1024 px: the hamburger menu, full-screen dialogs, stacked forms.

---

## 3.9 Tests

Jest + React Testing Library + jsdom. Config is in [jest.config.cjs](../client/jest.config.cjs): CSS is mapped to `identity-obj-proxy`, and `config/env` to a mock.

- [src/test/utils.jsx](../client/src/test/utils.jsx):
  - `renderWithProviders(ui, { role, route })` renders with a real store (pre-logged-in as a demo user) and a MemoryRouter.
  - `mockApi({ 'GET /requests': body, 'POST /requests/:id/actions': fn })` replaces `fetch` with a tiny router, so tests run the **real** RTK Query code against fake responses.
  - `sampleRequest()` and `page()` build realistic data.
- Test files sit next to what they test:

| File | Covers |
|---|---|
| `atoms.test.jsx`, `molecules.test.jsx`, `organisms.test.jsx` | component behaviour |
| `pages.test.jsx` | the **whole app** (`<App/>` with guards and routing) per role: login, register, raise, approve, delegate, admin edits |
| `hooks.test.jsx`, `utils.test.js`, `services.test.js`, `baseApi.test.js` | logic |

- Tests query the DOM the way users and screen readers do (`getByRole('button', { name: 'Approve' })`). That also checks the accessibility wiring.

Next: [04 — End-to-end workflows](04-workflows.md).
