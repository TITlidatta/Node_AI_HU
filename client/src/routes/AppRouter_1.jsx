/**
 * @layer routing
 * @module AppRouter
 * @spec Page access matrix (page 01) — every client route mirrors an API resource:
 *   /login /register                     public only        POST /auth/login · /auth/register
 *   /health                              public             GET  /health
 *   /dashboard                           everyone           GET  /dashboard/summary
 *   /notifications                       everyone           GET  /notifications
 *   /requests  /requests/new             Employee·Manager·HR GET/POST /requests
 *   /requests/all                        HR·Admin           GET  /requests/all
 *   /requests/:id  /requests/:id/edit    viewers (server checks) GET/PUT /requests/:id (number or id)
 *   /inbox  /delegations                 Manager·HR         GET  /requests/inbox · /delegations
 *   /audit  /analytics                   HR·Admin           GET  /audit · /analytics
 *   /admin/workflows(/:type)             Admin              GET/POST/PUT /workflows
 *   /admin/users                         Admin              GET/PUT /users
 *   /admin/manager-requests              Admin              GET/POST /manager-change-requests
 *   /unauthorized · *                    system pages (page 25)
 * Pages are code-split with React.lazy so the first load stays small.
 */
import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute, RoleRoute, PublicOnlyRoute } from './guards_1';
import { AppShell } from '../components/templates/AppShell_1';
import { FullPageLoader, NotFoundPage, UnauthorizedPage } from '../components/pages/SystemPages_1';
import { ROUTE_ROLES } from '../utils/navigation_1';

const named = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })));
const LoginPage = named(() => import('../components/pages/LoginPage_1'), 'LoginPage');
const RegisterPage = named(() => import('../components/pages/RegisterPage_1'), 'RegisterPage');
const HealthPage = named(() => import('../components/pages/HealthPage_1'), 'HealthPage');
const DashboardPage = named(() => import('../components/pages/DashboardPage_4'), 'DashboardPage');
const MyRequestsPage = named(() => import('../components/pages/MyRequestsPage_2'), 'MyRequestsPage');
const NewRequestPage = named(() => import('../components/pages/NewRequestPage_2'), 'NewRequestPage');
const RequestDetailPage = named(() => import('../components/pages/RequestDetailPage_3'), 'RequestDetailPage');
const EditRequestPage = named(() => import('../components/pages/EditRequestPage_3'), 'EditRequestPage');
const InboxPage = named(() => import('../components/pages/InboxPage_3'), 'InboxPage');
const DelegationsPage = named(() => import('../components/pages/DelegationsPage_3'), 'DelegationsPage');
const AllRequestsPage = named(() => import('../components/pages/AllRequestsPage_4'), 'AllRequestsPage');
const AuditPage = named(() => import('../components/pages/AuditPage_4'), 'AuditPage');
const AnalyticsPage = named(() => import('../components/pages/AnalyticsPage_4'), 'AnalyticsPage');
const NotificationsPage = named(() => import('../components/pages/NotificationsPage_4'), 'NotificationsPage');
const WorkflowsPage = named(() => import('../components/pages/WorkflowsPage_2'), 'WorkflowsPage');
const WorkflowBuilderPage = named(() => import('../components/pages/WorkflowBuilderPage_2'), 'WorkflowBuilderPage');
const UsersPage = named(() => import('../components/pages/UsersPage_2'), 'UsersPage');
const ManagerRequestsPage = named(() => import('../components/pages/ManagerRequestsPage_2'), 'ManagerRequestsPage');

/** Route table without the BrowserRouter, so tests can mount it in a MemoryRouter */
export function AppRoutes() {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <Routes>
        <Route path="/health" element={<HealthPage />} />
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route element={<RoleRoute roles={ROUTE_ROLES.requester} />}>
              <Route path="/requests" element={<MyRequestsPage />} />
              <Route path="/requests/new" element={<NewRequestPage />} />
              <Route path="/requests/:id/edit" element={<EditRequestPage />} />
            </Route>
            <Route element={<RoleRoute roles={ROUTE_ROLES.oversight} />}>
              <Route path="/requests/all" element={<AllRequestsPage />} />
              <Route path="/audit" element={<AuditPage />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
            </Route>
            <Route path="/requests/:id" element={<RequestDetailPage />} />
            <Route element={<RoleRoute roles={ROUTE_ROLES.approver} />}>
              <Route path="/inbox" element={<InboxPage />} />
              <Route path="/delegations" element={<DelegationsPage />} />
            </Route>
            <Route element={<RoleRoute roles={ROUTE_ROLES.admin} />}>
              <Route path="/admin/workflows" element={<WorkflowsPage />} />
              <Route path="/admin/workflows/:type" element={<WorkflowBuilderPage />} />
              <Route path="/admin/users" element={<UsersPage />} />
              <Route path="/admin/manager-requests" element={<ManagerRequestsPage />} />
            </Route>
            <Route path="/unauthorized" element={<UnauthorizedPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default AppRouter;
