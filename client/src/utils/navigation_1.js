/**
 * @layer util
 * @module navigation
 * @spec Page access matrix (page 01) · Top navigation links change by role (page 12)
 *       The same table drives the nav bars and the RoleRoute guards.
 */
import { ROLES, ALL_ROLES, REQUESTER_ROLES } from './constants_1';

const { EMPLOYEE, MANAGER, HR, ADMIN } = ROLES;

/** Desktop top-bar links, in the order the design shows them per role */
export const NAV_LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: 'layout-dashboard', roles: ALL_ROLES },
  { to: '/admin/workflows', label: 'Workflows', icon: 'workflow', roles: [ADMIN] },
  { to: '/admin/users', label: 'Users', icon: 'users', roles: [ADMIN] },
  { to: '/admin/manager-requests', label: 'Manager Requests', icon: 'user-cog', roles: [ADMIN] },
  { to: '/inbox', label: 'Inbox', icon: 'inbox', roles: [MANAGER, HR], badge: 'inbox' },
  { to: '/requests', label: 'My Requests', icon: 'file-text', roles: REQUESTER_ROLES, end: true },
  { to: '/requests/new', label: 'New Request', icon: 'plus', roles: [EMPLOYEE] },
  { to: '/delegations', label: 'Delegations', icon: 'arrow-right-left', roles: [MANAGER, HR] },
  { to: '/requests/all', label: 'All Requests', icon: 'file-text', roles: [HR, ADMIN] },
  { to: '/audit', label: 'Audit', icon: 'history', roles: [HR, ADMIN] },
];

/** Route groups for RoleRoute (Page access matrix) */
export const ROUTE_ROLES = {
  requester: REQUESTER_ROLES,
  approver: [MANAGER, HR],
  oversight: [HR, ADMIN],
  admin: [ADMIN],
};

export const linksForRole = (role) => NAV_LINKS.filter((l) => role && l.roles.includes(role));

/** Mobile bottom tabs (< 768 px): five one-thumb destinations */
export function tabsForRole(role) {
  const home = { to: '/dashboard', label: 'Home', icon: 'layout-dashboard' };
  const alerts = { to: '/notifications', label: 'Alerts', icon: 'bell' };
  const more = { action: 'more', label: 'More', icon: 'menu' };
  if (role === EMPLOYEE) return [home, { to: '/requests', label: 'Requests', icon: 'file-text', end: true }, { to: '/requests/new', label: 'New', icon: 'plus' }, alerts, more];
  if (role === MANAGER || role === HR) return [home, { to: '/inbox', label: 'Inbox', icon: 'inbox' }, { to: '/requests', label: 'Requests', icon: 'file-text', end: true }, alerts, more];
  return [home, { to: '/requests/all', label: 'Requests', icon: 'file-text' }, { to: '/admin/users', label: 'Users', icon: 'users' }, alerts, more];
}

/** Where to go after sign-in, or when a page is not for this role */
export const homeFor = () => '/dashboard';
