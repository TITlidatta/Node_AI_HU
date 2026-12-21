import { Link, Navigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import Layout from '../components/Layout';
import Loader from '../components/Loader';

/** Catch-all: signed-in users see "Page not found"; everyone else goes to /login. */
export default function NotFoundPage() {
  const { isAuthenticated, isReady } = useAuth();

  if (!isReady) return <Loader fullPage />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;

  return (
    <Layout>
      <div className="not-found">
        <p className="not-found-code">404</p>
        <h1>Page not found</h1>
        <p className="muted">The page you are looking for doesn&apos;t exist or has moved.</p>
        <Link to="/dashboard" className="btn btn-primary">
          Back to Dashboard
        </Link>
      </div>
    </Layout>
  );
}
