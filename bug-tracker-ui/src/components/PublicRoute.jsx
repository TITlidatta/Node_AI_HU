import { Navigate, Outlet } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import Loader from './Loader';

/** Login/register: signed-in users are redirected to /dashboard. */
export default function PublicRoute({ children }) {
  const { isAuthenticated, isReady } = useAuth();

  if (!isReady) return <Loader fullPage />;
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return children ?? <Outlet />;
}
