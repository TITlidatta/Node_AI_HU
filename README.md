# Bug Tracker

Full-stack bug tracker:

- **`bug-tracker-api/`**: REST API (Node, Express, MongoDB/Mongoose, JWT, express-validator, Swagger)
- **`bug-tracker-ui/`**: frontend (React 18, Vite, React Router v6, Redux Toolkit + RTK Query, Axios, Context API)

All core features and all bonus features are implemented: edit bug, comments, assign bug, member management and tags.

## Prerequisites

- Node.js 18+
- MongoDB, either a local `mongod` on `mongodb://127.0.0.1:27017` or a MongoDB Atlas connection string

## 1. Run the API

```bash
cd bug-tracker-api
npm install
cp .env.example .env      # then set MONGO_URI and JWT_SECRET
npm run seed              # optional: demo data (WIPES the bug-tracker collections first)
npm run dev               # http://localhost:5000
```

Swagger docs are at **http://localhost:5000/api-docs**. Log in through `POST /api/auth/login`, click **Authorize** and paste the token.

| Variable | Purpose |
| --- | --- |
| `PORT` | API port (default 5000) |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign tokens |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `7d` |
| `CLIENT_URL` | Allowed CORS origin(s), comma-separated |

### Seeded accounts (password `password123`)

| Email | Role |
| --- | --- |
| admin@example.com | admin |
| sarah@example.com, james@example.com | developer |
| john@example.com, priya@example.com | reporter |

## 2. Run the UI

```bash
cd bug-tracker-ui
npm install
npm run dev               # http://localhost:5173
```

`.env` holds `VITE_API_URL=http://localhost:5000`.

## How the spec maps to the code

### API (`bug-tracker-api/`)

| Requirement | Where |
| --- | --- |
| JWT auth middleware | `middleware/auth.js` (`protect`) |
| Role middleware (no inline role checks in routes) | `middleware/role.js`: `authorize(...roles)`, `restrictBugFields`, `reporterOwnsBug`, `ownerOrAdmin` |
| Project/bug loading and membership checks | `middleware/loaders.js` |
| express-validator rules and the 400 response | `middleware/validators.js`, `middleware/validate.js` |
| Global error handler `{ success:false, message }` | `middleware/error.js` |
| Bug PATCH field permissions (403 on restricted fields) | `restrictBugFields` in `middleware/role.js` |
| Filters, search and pagination | `controllers/bugController.js` → `getBugs` |
| Project delete cascade (bugs and comments) | `controllers/projectController.js` → `deleteProject` |
| Swagger | `config/swagger.js` plus `@openapi` blocks in `routes/*.js` |

Response shapes:

- Success: `{ success: true, data: {...} }`
- Error: `{ success: false, message }`
- Validation error: also has `errors: [{ field, message }]`
- `DELETE`: `204` with no body

Other API behaviour:

- Admins can see every project. Everyone else sees only the projects they are members of.
- A bug can only be assigned to a user with the `developer` role.
- The bug list's `assignee` filter takes a user id, `me` or `unassigned`.

### UI (`bug-tracker-ui/src/`)

| Layer | Where |
| --- | --- |
| Context (auth only) | `context/AuthContext.jsx`: `user`, `token`, `isAuthenticated`, `login`, `logout`, saved to localStorage |
| RTK Query (server state) | `api/`: `projectsApi`, `bugsApi`, `usersApi`, `tagsApi`, `profileApi`, `commentsApi`, all injected into one `baseApi` so cache tags can cross-invalidate |
| Axios (login/register only) | `utils/axiosInstance.js`: Bearer request interceptor; on a 401 response it logs out and redirects to `/login` |
| Custom hooks | `hooks/useAuth.js`, `useDebounce.js`, `useBugFilters.js`, plus `useFlashMessage.js` (messages that clear after 3 s) |
| Route guards | `components/ProtectedRoute.jsx`, `components/PublicRoute.jsx`, and the 404 in `pages/NotFoundPage.jsx` |

What each role sees:

- **Admin:** Delete Bug, the Assign dropdown, member management and New Project.
- **Developer and admin:** the Status field in Edit Bug.
- **Reporter:** can edit only their own bugs (title, description, priority). Status and assignment controls are hidden.
