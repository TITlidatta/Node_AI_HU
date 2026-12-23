/**
 * @atomic organism
 * @component MobileTabBar · NavDrawer
 * @spec App shell mobile (page 12): five bottom tabs (44 px targets) per role, "More" opens the full nav drawer;
 *       tablet uses the same drawer from the hamburger
 * @composedOf atoms/Icon, atoms/CountBadge, organisms/SideSheet
 */
import { NavLink } from 'react-router-dom';
import { Icon } from '../atoms/Icon_1';
import { CountBadge } from '../atoms/Badge_1';
import { IconButton, Button } from '../atoms/Button_1';
import { SideSheet } from './Modal_1';
import { Brand } from './TopNav_1';
import { tabsForRole, linksForRole } from '../../utils/navigation_1';

/** @param {{ role: string, counts?: object, onMore: () => void }} props */
export function MobileTabBar({ role, counts = {}, onMore }) {
  return (
    <nav className="tabbar" aria-label="Quick navigation" data-atomic="organism" data-component="MobileTabBar">
      {tabsForRole(role).map((t) => (t.action ? (
        <button key={t.label} type="button" className="tabbar__item" onClick={onMore}>
          <span className="tabbar__icon"><Icon name={t.icon} size={20} /></span>
          {t.label}
        </button>
      ) : (
        <NavLink key={t.to} to={t.to} end={t.end} className="tabbar__item">
          <span className="tabbar__icon"><Icon name={t.icon} size={20} /></span>
          {t.label}
          {t.to === '/inbox' && <CountBadge count={counts.inbox} />}
          {t.to === '/notifications' && <CountBadge count={counts.notifications} />}
        </NavLink>
      )))}
    </nav>
  );
}

/** @param {{ open: boolean, onClose: () => void, role: string, counts?: object, theme: string, onToggleTheme: () => void, onSignOut: () => void }} props */
export function NavDrawer({ open, onClose, role, counts = {}, theme, onToggleTheme, onSignOut }) {
  const links = [...linksForRole(role), { to: '/notifications', label: 'Notifications', icon: 'bell', badge: 'notifications' }];
  if (['HR', 'ADMIN'].includes(role)) links.push({ to: '/analytics', label: 'Analytics', icon: 'bar-chart' });
  return (
    <SideSheet open={open} onClose={onClose} label="Navigation">
      <div className="navdrawer__head">
        <Brand />
        <IconButton icon="x" label="Close navigation" variant="ghost" size="sm" onClick={onClose} />
      </div>
      <nav className="navdrawer__links" aria-label="All pages" data-component="NavDrawer">
        {links.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.end} className="navdrawer__link" onClick={onClose}>
            <Icon name={l.icon} size={18} />
            {l.label}
            {l.badge && <CountBadge count={counts[l.badge]} />}
          </NavLink>
        ))}
      </nav>
      <div className="navdrawer__foot">
        <Button variant="secondary" icon={theme === 'dark' ? 'sun' : 'moon'} onClick={onToggleTheme} block>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</Button>
        <Button variant="ghost" icon="log-out" onClick={onSignOut} block>Sign out</Button>
      </div>
    </SideSheet>
  );
}

export default MobileTabBar;
