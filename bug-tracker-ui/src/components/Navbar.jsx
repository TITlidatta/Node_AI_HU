import { Link, NavLink, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { RoleBadge } from './Badges';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/dashboard" className="brand">
          <img src="/bug.svg" alt="" width="22" height="22" />
          Bug Tracker
        </Link>
        <nav className="nav-links">
          <NavLink to="/dashboard">Dashboard</NavLink>
        </nav>
        <div className="nav-user">
          <NavLink to="/profile" className="nav-username" title="View your profile">
            {user?.name}
          </NavLink>
          {user && <RoleBadge role={user.role} />}
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
