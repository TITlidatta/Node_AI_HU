/**
 * @atomic template
 * @component AppShell
 * @spec App shell (page 12): skip link → top bar → main (max 1200 px) → mobile tab bar; toasts; offline bar
 *       (System pages, page 25: "You're offline — changes will sync when you reconnect")
 * @composedOf organisms/TopNav, organisms/MobileTabBar, organisms/NavDrawer, organisms/NotificationBell, organisms/ToastHost
 */
import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { TopNav } from '../organisms/TopNav_1';
import { MobileTabBar, NavDrawer } from '../organisms/MobileTabBar_1';
import { NotificationBell } from '../organisms/NotificationBell_4';
import { ToastHost } from '../organisms/ToastHost_4';
import { Icon } from '../atoms/Icon_1';
import { useAppSelector } from '../../app/hooks_1';
import { selectCurrentUser } from '../../features/auth/authSlice_1';
import { useLogoutMutation } from '../../features/auth/authApi_1';
import { useGetInboxQuery } from '../../features/requests/requestsApi_2';
import { useGetNotificationsQuery, NOTIFICATION_POLL_MS } from '../../features/notifications/notificationsApi_4';
import { useTheme } from '../../hooks/useTheme_5';

export function useOnline() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine !== false);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  return online;
}

export function AppShell() {
  const user = useAppSelector(selectCurrentUser);
  const { theme, toggle } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [logout] = useLogoutMutation();
  const navigate = useNavigate();
  const location = useLocation();
  const online = useOnline();
  const isApprover = ['MANAGER', 'HR'].includes(user?.role);
  const { data: inbox } = useGetInboxQuery({ size: 1 }, { skip: !isApprover, pollingInterval: NOTIFICATION_POLL_MS });
  const { data: notifications } = useGetNotificationsQuery({ size: 10 }, { pollingInterval: NOTIFICATION_POLL_MS });
  const counts = { inbox: inbox?.totalItems || 0, notifications: notifications?.unreadCount || 0 };

  useEffect(() => setMenuOpen(false), [location.pathname]);

  const signOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="shell" data-atomic="template" data-component="AppShell">
      <a href="#main" className="skip-link">Skip to content</a>
      <TopNav user={user} counts={counts} bell={<NotificationBell />} theme={theme} onToggleTheme={toggle} onSignOut={signOut} onOpenMenu={() => setMenuOpen(true)} />
      {!online && (
        <div className="offline-bar" role="status"><Icon name="wifi-off" size={16} /> You’re offline — we’ll reconnect automatically.</div>
      )}
      <main id="main" className="shell__main" tabIndex={-1}>
        <Outlet />
      </main>
      <MobileTabBar role={user?.role} counts={counts} onMore={() => setMenuOpen(true)} />
      <NavDrawer open={menuOpen} onClose={() => setMenuOpen(false)} role={user?.role} counts={counts} theme={theme} onToggleTheme={toggle} onSignOut={signOut} />
      <ToastHost />
    </div>
  );
}

export default AppShell;
