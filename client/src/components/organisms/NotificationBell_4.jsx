/**
 * @atomic organism
 * @component NotificationBell
 * @spec Notifications (page 12 / 4.4): bell with unread count (polled every 30 s), dropdown with the latest
 *       10, "Mark all read", item click marks read and navigates; on mobile the bell opens /notifications
 * @composedOf atoms/IconButton, atoms/CountBadge, molecules/NotificationItem, molecules/EmptyState
 */
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { IconButton, Button } from '../atoms/Button_1';
import { CountBadge } from '../atoms/Badge_1';
import { NotificationItem } from '../molecules/NotificationItem_4';
import { EmptyState, ListSkeleton } from '../molecules/EmptyState_5';
import { useGetNotificationsQuery, useMarkNotificationReadMutation, useMarkAllNotificationsReadMutation, NOTIFICATION_POLL_MS } from '../../features/notifications/notificationsApi_4';
import { useMediaQuery, BREAKPOINTS } from '../../hooks/useMediaQuery_5';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();
  const mobile = useMediaQuery(BREAKPOINTS.mobile);
  const { data, isLoading } = useGetNotificationsQuery({ size: 10 }, { pollingInterval: NOTIFICATION_POLL_MS });
  const [markRead] = useMarkNotificationReadMutation();
  const [markAll, { isLoading: marking }] = useMarkAllNotificationsReadMutation();
  const unread = data?.unreadCount || 0;

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const openItem = (n) => {
    if (!n.read) markRead(n.id);
    setOpen(false);
    if (n.link) navigate(n.link);
  };

  return (
    <div className="bell" ref={ref} style={{ position: 'relative' }} data-atomic="organism" data-component="NotificationBell">
      <IconButton
        icon="bell"
        variant="ghost"
        label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (mobile ? navigate('/notifications') : setOpen((o) => !o))}
        badge={<CountBadge count={unread} />}
      />
      {open && (
        <div className="popover notif-panel" role="dialog" aria-label="Notifications">
          <div className="notif-panel__head">
            <span className="notif-panel__title">Notifications</span>
            {unread > 0 && <Button variant="ghost" size="sm" icon="check-check" onClick={() => markAll()} loading={marking} loadingText="Marking">Mark all read</Button>}
          </div>
          <div className="notif-panel__list">
            {isLoading && <ListSkeleton rows={3} label="Loading notifications" />}
            {!isLoading && !data?.items?.length && <EmptyState compact icon="bell" tone="neutral" title="You’re all caught up" text="Decisions, assignments and escalations will show up here." />}
            {data?.items?.map((n) => <NotificationItem key={n.id} item={n} onOpen={openItem} />)}
          </div>
          <div className="notif-panel__foot"><Link to="/notifications" onClick={() => setOpen(false)}>View all notifications</Link></div>
        </div>
      )}
    </div>
  );
}

export default NotificationBell;
