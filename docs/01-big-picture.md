# 1. The big picture and the theory behind it

Read this first. It explains what the pieces are and why they exist. The other guides go file by file.

- [01 — Big picture](01-big-picture.md) (this file)
- [02 — Backend, file by file](02-backend.md)
- [03 — Frontend, file by file](03-frontend.md)
- [04 — End-to-end workflows](04-workflows.md)

---

## 1.1 What the app does, in one paragraph

ApproveIt is an approval system. An **employee** raises a request (leave, work from home, or an expense claim). The request walks through a chain of **approval steps** that an **admin** configured for that request type. Each step is assigned to one person: usually the employee's **manager**, sometimes **HR**. That person can **approve** (move to the next step), **reject** (end it), or **send it back** (the employee edits and resubmits). If an approver doesn't act in time, the step **escalates** to someone else automatically. Approvers who are away can **delegate** to a colleague. Every action is written to an **audit log**, and the people involved get **notifications**.

## 1.2 The two programs

```
 Browser                                   Your machine
┌──────────────────────────┐   HTTP/JSON   ┌───────────────────────────┐     ┌──────────┐
│  client/  (React app)    │ ────────────► │  server/  (Express API)   │ ──► │ MongoDB  │
│  runs at :5173 (Vite)    │ ◄──────────── │  runs at :5000            │ ◄── │  :27017  │
└──────────────────────────┘               └───────────────────────────┘     └──────────┘
```

- **client/** is a *single-page application* (SPA). The browser downloads it once, and from then on it only talks to the server to get or change **data** (JSON). It never asks the server for HTML pages.
- **server/** is a *REST API*. It receives HTTP requests like `POST /api/v1/requests`, checks who is asking and whether they're allowed, applies the business rules, reads or writes MongoDB, and replies with JSON.
- **MongoDB** stores *documents* (JSON-like objects) in *collections*: `users`, `requests`, `workflows`, `auditlogs`, `delegations`, `notifications` and `managerchangerequests`.

During development, Vite (the client's dev server) **proxies** any `/api/...` call to `localhost:5000` ([client/vite.config.js](../client/vite.config.js)). That's why the client can call `/api/v1/...` without knowing the server's address, and why there are no CORS problems in dev.

---

## 1.3 Backend theory

### REST and HTTP

A REST API exposes **resources** at URLs and uses **HTTP methods** as verbs:

| Method | Meaning | Example here |
|---|---|---|
| GET | read | `GET /requests/inbox` |
| POST | create, or perform an action | `POST /requests`, `POST /requests/:id/actions` |
| PUT | replace or update | `PUT /workflows/:id` |
| DELETE | remove | `DELETE /delegations/:id` |

The **status code** tells the client what happened: 200 OK, 201 Created, 204 No Content, 400 bad input, 401 not logged in, 403 logged in but not allowed, 404 not found, 409 conflict with the current state, 500 server bug.

### Express and the middleware chain

Express is a tiny web framework. Its core idea is the **middleware chain**: a request passes through a list of functions `(req, res, next) => …`. Each one can:

- change `req` (for example, attach `req.user`),
- end the request by sending a response,
- call `next()` to pass the request on,
- call `next(err)` to jump straight to the error handler.

One route in this project looks like this:

```js
r.put('/users/:id', authorize(ADMIN), id, validate({ body: userSchemas.update }), h(users.update));
//                  └── role check ─┘ └ id ┘ └──────── input check ───────────┘  └ controller ┘
```

And `authenticate` runs before every protected route because of `r.use(authenticate)`. So a request travels like this:

```
helmet → cors → json parser → morgan → /api/v1 router
   → authenticate (who are you?) → authorize (is your role allowed?) → validate (is the input valid?)
   → controller (HTTP) → service (rules) → model (database)
   → response   …or, at any point, next(err) → errorHandler → JSON error
```

### Layered architecture (why there are so many folders)

Each layer has **one job**, so each is easy to understand and test:

| Layer | Job | Knows about HTTP? | Knows about the DB? |
|---|---|---|---|
| `routes` | map URL + method → middleware + controller, and declare who may call it | yes | no |
| `middleware` | cross-cutting checks (auth, roles, validation, errors) | yes | auth only |
| `validators` | describe valid input shapes (Joi) | no | no |
| `controllers` | read `req`, call a service, send status + JSON | yes | no |
| `services` | **business rules**: who can do what, state changes | no | yes |
| `presenters` | turn DB documents into the JSON shape the client expects | no | no |
| `models` | database schemas (Mongoose) | no | yes |
| `utils` | small shared helpers | no | no |

The rule of thumb: controllers are thin, services are where the thinking happens.

### Authentication with JWT

1. On login, the server checks the password with **bcrypt**. Passwords are stored only as salted hashes, never as plain text.
2. If it matches, the server creates a **JSON Web Token** (JWT): a signed string containing `{ sub: userId, role, tv: tokenVersion }`. Signed means the server can later prove *it* issued the token and that nobody changed it. Only the server knows `JWT_SECRET`.
3. The client stores the token and sends it on every call as `Authorization: Bearer <token>`.
4. The `authenticate` middleware verifies the signature and expiry, then **re-reads the user from the database**. Two consequences:
   - role changes take effect immediately;
   - **logout really works**. Logout increments `tokenVersion` in the DB, so any old token's `tv` no longer matches and gets rejected.

A plain JWT setup can't revoke tokens. The `tokenVersion` counter is the standard trick to make that possible.

### Authorization (roles)

There are four roles: `EMPLOYEE`, `MANAGER`, `HR` and `ADMIN`.

- **Coarse checks** ("only admins can edit workflows") use `authorize(...roles)` in the route file.
- **Fine checks** ("only the *current approver of this request* can approve it") need data, so they live in services (`lifecycleService.assertAllowed`).

### Validation with Joi

A Joi schema describes valid input:

```js
amount: Joi.number().positive().max(1000000).precision(2).required()
```

The `validate` middleware runs it against `req.body`, `req.query` or `req.params`. If anything fails, it collects **every** error (`abortEarly: false`) into a `fieldErrors` object and returns 400. It also **strips unknown fields** (`stripUnknown`), so a client can't sneak in `role: 'ADMIN'` when registering.

### Mongoose and MongoDB

Mongoose adds **schemas** on top of MongoDB: field types, required fields, enums, defaults and indexes. A few MongoDB ideas used in this project:

- **Indexes** make lookups fast, and a **unique index** makes duplicates impossible: one user per email, one workflow per request type.
- A **partial unique index** is unique only among documents matching a filter. `ManagerChangeRequest` uses one so each employee can have only one *pending* request.
- **Atomic conditional updates.** `findOneAndUpdate({ _id, version: 3 }, { $set…, $inc: { version: 1 } })` only succeeds if the document still has version 3, and MongoDB does the check-and-write as one step. This is how the app avoids two people changing the same request at the same time (next section).
- **populate** replaces an ObjectId reference with the referenced document. For example, `owner: "65ab…"` becomes `owner: { name, email }`.
- **Aggregation** (`$match`, `$group`, `$sum`) computes totals inside the DB. It's used for status counts and reserved leave days.

### Optimistic concurrency (the `version` field)

Two managers open the same request. Both click Approve. Without protection, both writes would succeed and the second would overwrite the first.

*Optimistic* concurrency means: don't lock anything, but detect conflicts when writing.

1. Every request has a `version` number. The client receives it with the data.
2. When acting, the client sends back the version it saw.
3. The server writes only `where version = what you saw`, and increments it.
4. If someone else wrote first, the version no longer matches, nothing is written, and the server returns **409 Conflict**. The UI shows "changed by someone else, refresh".

Workflows use Mongoose's built-in `optimisticConcurrency` option, which does the same thing with `__v`.

### Workflow snapshot

Workflows are **configuration data**, not code. When a request is raised:

1. Load the workflow for that request type.
2. Keep only the steps whose **condition** matches. For example, a step with condition `days > 3` is skipped for a 2-day leave.
3. **Copy** those steps onto the request.

Because the steps are copied, an admin editing the workflow tomorrow does **not** change requests already in flight. That's predictable, and it's what the spec asks for.

### State machine (the request lifecycle)

A request is always in exactly one **status**, and only certain **transitions** are legal:

```
PENDING ──approve (last step)──► APPROVED ──cancel (leave, before start)──► CANCELLED
PENDING ──approve (more steps)─► PENDING (next step)
PENDING ──reject──► REJECTED
PENDING ──send back──► SENT_BACK ──resubmit──► PENDING (restarts at step 1)
PENDING / SENT_BACK ──withdraw──► WITHDRAWN
```

`lifecycleService.RULES` writes this machine down **as data**. The same table answers two questions:

- *Is this action legal?* The server checks before writing.
- *Which buttons should this user see?* That's the `allowedActions` list sent to the client.

Because both answers come from one table, the UI and the server can never disagree.

### Background jobs (escalation)

`escalationService.start()` runs `setInterval` every `ESCALATION_INTERVAL_MS`. Each tick finds `PENDING` requests whose `stepDeadline` has passed and escalates them. The escalation write is conditional ("only if not escalated yet"), so it's safe even if two server processes run the scanner at the same moment.

---

## 1.4 Frontend theory

### React in one minute

- A **component** is a function that returns UI (JSX) from its **props** (inputs) and **state** (its own memory).
- When props or state change, React re-runs the function and updates the page.
- **Hooks** are functions starting with `use…` that give components abilities:

| Hook | What it gives a component |
|---|---|
| `useState` | memory |
| `useEffect` | run code after render, e.g. start a timer or subscribe to an event; it can return a cleanup function |
| `useMemo` / `useCallback` | cache a computed value or function, so it isn't rebuilt every render |
| `useRef` | a mutable box that survives renders, e.g. a DOM element |
| `useId` | a unique id, used to link a `<label>` to its input |

You can write **custom hooks** (`useForm`, `useFilters`) to reuse stateful logic.

### Redux Toolkit: global state

Some state is needed by many components: who is logged in, which toasts are showing, the current filters. Redux keeps it in one **store**.

- A **slice** = a piece of state + **reducers** (pure functions `(state, action) → new state`) + auto-generated **action creators**.
- Components read with `useSelector(selector)` and change state with `dispatch(action)`.
- Redux Toolkit uses Immer, so reducers can *look* like they mutate (`state.user = x`) while actually producing a new immutable state.

### RTK Query: server state

Data that lives on the server (requests, users, notifications) is handled by **RTK Query**. You declare **endpoints** once:

```js
getInbox: build.query({ query: (params) => ({ url: '/requests/inbox', params }), providesTags: ['Inbox'] })
```

…and get a hook, `useGetInboxQuery(params)`, that returns `{ data, isLoading, isFetching, error, refetch }`. RTK Query handles fetching, caching, de-duplicating, polling and refetching.

The clever part is **tags**:

- Queries **provide** tags. The inbox provides `'Inbox'`.
- Mutations **invalidate** tags. Approving a request invalidates `'Inbox'`, `'Dashboard'`, `{ type: 'Request', id }` and others.
- Any mounted query whose tag was invalidated refetches automatically.

So after you approve something, the inbox, the dashboard counters and the detail page all refresh without any manual code.

### Routing (React Router)

`<Routes>` maps URL paths to components. **Layout routes** wrap groups of pages with `<Outlet/>`, the slot where the child page renders. The app uses this for:

- the **AppShell** (navbar + page), and
- **guards**: `ProtectedRoute` redirects to `/login` if you aren't signed in, and `RoleRoute` redirects to `/unauthorized` if your role isn't allowed.

Client-side guards are for **user experience only**. The server re-checks everything, because anyone can edit JavaScript in their browser.

### Atomic design: how the UI is organised

Atomic design is a way to build UIs from small pieces up:

| Level | Definition | Examples here | Knows about data or Redux? |
|---|---|---|---|
| **Atom** | smallest UI element; can't be broken down further | Button, Input, Badge, Icon | no |
| **Molecule** | a few atoms working as a unit | FormField (Label + Input + error), SearchInput, Pagination | no (props only) |
| **Organism** | a meaningful section of a screen; may hold logic and call APIs | NavBar, RequestForm, DataTable, RoleAwareActionBar | sometimes |
| **Template** | page layout with empty slots | AppShell, AuthLayout, PageTemplate | no |
| **Page** | a template filled with real data for one route | InboxPage, RequestDetailPage | yes: fetches data |

The direction is strict: **pages → templates/organisms → molecules → atoms**. An atom never imports a molecule. Data fetching happens at the page level (or in a few self-contained organisms such as NotificationBell), which keeps lower levels reusable and easy to test.

Every component is marked in three ways:

1. **Folder:** `components/atoms/…`, `components/molecules/…`, and so on.
2. **Header comment:**
   ```js
   /**
    * @atomic organism
    * @component RoleAwareActionBar
    * @spec 3.1 / 3.2 …            ← which part of the specification it implements
    * @composedOf atoms/Button + organisms/CommentDialog + …   ← what it is built from
    */
   ```
3. **DOM attributes** on its root element: `data-atomic="organism" data-component="RoleAwareActionBar"`. Open DevTools on the running app and you can see which component and layer every box belongs to.

### Controlled forms and validation

Inputs are **controlled**: their value lives in React state, and every keystroke updates it. `useForm` holds `values`, `touched` (which fields were blurred) and `serverErrors`. It computes `errors` by running a validator on every change. An error is **shown** only after a field is blurred or the form is submitted, so users aren't scolded while still typing.

The client validators mirror the server's Joi rules so feedback is instant, but the server is still the authority. Its `fieldErrors` are shown under the right fields too.

---

## 1.5 Folder map

```
lab5/
├── server/
│   ├── src/
│   │   ├── server.js          start: connect DB, listen, start escalation timer
│   │   ├── app.js             build the Express app (middleware + routes + errors)
│   │   ├── config/            env, db, swagger
│   │   ├── constants/enums.js all fixed vocab (roles, statuses, actions…)
│   │   ├── routes/index.js    every endpoint in one place
│   │   ├── middleware/        authenticate, authorize, validate, errorHandler
│   │   ├── validators/        Joi schemas
│   │   ├── controllers/       thin HTTP adapters
│   │   ├── services/          business logic  ← most important folder
│   │   ├── presenters/        DB doc → API JSON
│   │   ├── models/            Mongoose schemas
│   │   └── utils/             AppError, asyncHandler, pagination, dates
│   ├── scripts/               seed.js (demo data), dev-memory-db.js
│   └── tests/                 Jest + Supertest
└── client/
    └── src/
        ├── main.jsx           mount React with Redux Provider + Router
        ├── app/               store, typed hooks, <App/>
        ├── api/               baseApi (fetch wrapper), errorMapper
        ├── features/          one folder per domain: RTK Query endpoints + slices
        ├── services/          tokenStorage, toastService
        ├── hooks/             useForm, useFilters, useDebounce, …
        ├── routes/            guards + AppRouter
        ├── utils/             constants, navigation, format, validation
        ├── components/
        │   ├── atoms/ molecules/ organisms/ templates/ pages/
        ├── styles/            tokens.css (themes) + one CSS file per atomic layer
        └── test/              test helpers
```

Next: [02 — Backend, file by file](02-backend.md).
