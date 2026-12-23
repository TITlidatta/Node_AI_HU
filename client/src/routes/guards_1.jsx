/**
 * @layer routing
 * @module guards — ProtectedRoute · RoleRoute · PublicOnlyRoute
 * @spec 1.4 ProtectedRoute (session required → /login, remembers where you were going) and RoleRoute
 *       (role required → /unauthorized, page 25); 1.3 session restoration shows the branded loader
 */
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAppSelector } from '../app/hooks_1';
import { selectAuthStatus, selectRole } from '../features/auth/authSlice_1';
import { FullPageLoader } from '../components/pages/SystemPages_1';

export function ProtectedRoute() {
  const status = useAppSelector(selectAuthStatus);
  const location = useLocation();
  if (status === 'restoring') return <FullPageLoader label="Restoring your session" />;
  if (status !== 'authenticated') return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

/** @param {{ roles: string[] }} props */
export function RoleRoute({ roles }) {
  const role = useAppSelector(selectRole);
  if (!roles.includes(role)) return <Navigate to="/unauthorized" replace />;
  return <Outlet />;
}

export function PublicOnlyRoute() {
  const status = useAppSelector(selectAuthStatus);
  if (status === 'restoring') return <FullPageLoader label="Restoring your session" />;
  if (status === 'authenticated') return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
