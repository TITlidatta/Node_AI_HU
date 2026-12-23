/**
 * @atomic organism
 * @component UserMenu
 * @spec App shell (page 12): avatar + name + role in the top bar; menu with profile summary,
 *       reporting manager, theme toggle (Brownie: dark mode) and Sign out
 * @composedOf atoms/Avatar, atoms/RoleChip, atoms/Icon
 */
import { useEffect, useRef, useState } from 'react';
import { Avatar } from '../atoms/Avatar_1';
import { RoleChip } from '../atoms/Badge_1';
import { Icon } from '../atoms/Icon_1';
import { ROLE_LABELS } from '../../utils/constants_1';

/** @param {{ user: object, theme: string, onToggleTheme: () => void, onSignOut: () => void }} props */
export function UserMenu({ user, theme, onToggleTheme, onSignOut }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);
  if (!user) return null;
  return (
    <div style={{ position: 'relative' }} ref={ref} data-atomic="organism" data-component="UserMenu">
      <button type="button" className="topnav__user" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} aria-label={`Account menu for ${user.name}`}>
        <Avatar name={user.name} size="sm" />
        <span className="topnav__user-meta">
          <span className="topnav__user-name">{user.name}</span>
          <br />
          <span className="topnav__user-role">{ROLE_LABELS[user.role]}</span>
        </span>
        <Icon name="chevron-down" size={16} />
      </button>
      {open && (
        <div className="popover user-menu" role="menu">
          <div className="user-menu__head">
            <Avatar name={user.name} size="lg" />
            <div style={{ minWidth: 0 }}>
              <p className="user-menu__name">{user.name}</p>
              <p className="user-menu__email">{user.email}</p>
              <div style={{ marginTop: 6 }}><RoleChip role={user.role} size="sm" /></div>
            </div>
          </div>
          <div className="menu">
            <div className="menu__item" style={{ cursor: 'default' }}>
              <Icon name="user-check" size={16} />
              <span className="t-small">Reports to <strong>{user.manager?.name || 'no one yet'}</strong></span>
            </div>
            <div className="user-menu__sep" />
            <button type="button" role="menuitem" className="menu__item" onClick={onToggleTheme}>
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
              {theme === 'dark' ? 'Light mode' : 'Dark mode'}
            </button>
            <button type="button" role="menuitem" className="menu__item menu__item--danger" onClick={onSignOut}>
              <Icon name="log-out" size={16} />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default UserMenu;
