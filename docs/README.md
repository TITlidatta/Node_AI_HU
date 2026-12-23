# ApproveIt: code guide

A full walkthrough of the ApproveIt codebase: the theory behind each technology, every file and its key code blocks, and how features flow end to end.

| # | Guide | Read it to understand |
|---|---|---|
| 1 | [Big picture and theory](01-big-picture.md) | how client, server and database fit together; REST, middleware, JWT, Joi, Mongoose, optimistic concurrency, state machines, React hooks, Redux, RTK Query, routing, atomic design |
| 2 | [Backend, file by file](02-backend.md) | every file in `server/`: startup, routes, middleware, utils, models, validators, controllers, services, presenter, scripts, tests |
| 3 | [Frontend, file by file](03-frontend.md) | every file in `client/src`: boot, store and slices, API layer, hooks, routing and guards, atoms → molecules → organisms → templates → pages, styles, tests |
| 4 | [End-to-end workflows](04-workflows.md) | login, session restore, logout, workflow configuration, raising, multi-step approval, send back and resubmit, withdraw and cancel, delegation, escalation, manager change, lists and filters, notifications vs toasts, errors |

**Suggested order:** 1 → 4 → then 2 and 3 as reference while reading the code. Section 4.17 has a hands-on walkthrough with the demo accounts.

**Most important files to read in the code:**

1. [server/src/services/lifecycleService.js](../server/src/services/lifecycleService.js): the state machine and every status change
2. [server/src/services/requestService.js](../server/src/services/requestService.js): business rules for raising requests and who can see them
3. [server/src/routes/index.js](../server/src/routes/index.js): the whole API and its access rules
4. [client/src/api/baseApi.js](../client/src/api/baseApi.js) and [client/src/features/requests/requestsApi.js](../client/src/features/requests/requestsApi.js): how the client talks to the server and keeps its cache fresh
5. [client/src/components/organisms/RoleAwareActionBar.jsx](../client/src/components/organisms/RoleAwareActionBar.jsx): where server rules become buttons
6. [client/src/hooks/useForm.js](../client/src/hooks/useForm.js) and [client/src/hooks/useFilters.js](../client/src/hooks/useFilters.js): the two hooks behind every form and list
