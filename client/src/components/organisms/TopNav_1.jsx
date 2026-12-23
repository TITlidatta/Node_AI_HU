/**
 * @atomic organism
 * @component TopNav
 * @spec App shell (page 12): 64 px top bar — brand, role-based links with active underline and inbox count,
 *       notification bell, user menu. Below 1024 px the links collapse behind a hamburger (NavDrawer).
 * @composedOf atoms/Icon, atoms/IconButton, atoms/CountBadge, organisms/UserMenu, organisms/NotificationBell
 */
import { NavLink, Link } from 'react-router-dom';
import { Icon } from '../atoms/Icon_1';
import { IconButton } from '../atoms/Button_1';
import { CountBadge } from '../atoms/Badge_1';
import { UserMenu } from './UserMenu_1';
import { linksForRole } from '../../utils/navigation_1';

export function Brand({ size }) {
  return (
    <Link to="/dashboard" className={`brand${size === 'lg' ? ' brand--lg' : ''}`} aria-label="ApproveIt home">
      <span className="brand__mark"><Icon name="check-check" size={size === 'lg' ? 24 : 18} strokeWidth={2.4} /></span>
      ApproveIt
    </Link>
  );
}

/**
 * @param {{ user: object, counts?: { inbox?: number }, bell?: React.ReactNode, theme: string, onToggleTheme: () => void,
 *   onSignOut: () => void, onOpenMenu: () => void }} props
 */
export function TopNav({ user, counts = {}, bell, theme, onToggleTheme, onSignOut, onOpenMenu }) {
  const links = linksForRole(user?.role);
  return (
    <header className="topnav" data-atomic="organism" data-component="TopNav">
      <div className="topnav__inner">
        <IconButton icon="menu" label="Open navigation" variant="ghost" className="topnav__menu-btn" onClick={onOpenMenu} />
        <Brand />
        <nav className="topnav__links" aria-label="Main">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className="topnav__link">
              {l.label}
              {l.badge && <CountBadge count={counts[l.badge]} soft label={`${counts[l.badge]} waiting`} />}
            </NavLink>
          ))}
        </nav>
        <div className="topnav__end">
          {bell}
          <UserMenu user={user} theme={theme} onToggleTheme={onToggleTheme} onSignOut={onSignOut} />
        </div>
      </div>
    </header>
  );
}

export default TopNav;
