/**
 * @atomic page
 * @component NotificationsPage
 * @spec Notifications (4.4 / Brownie infinite scroll, page 63) · route /notifications (everyone): All / Unread
 *       tabs, grouped Today / Earlier, mark all read, click → mark read + open link; more load as you scroll
 * @composedOf templates/PageHeader, molecules/Tabs, molecules/NotificationItem, molecules/EmptyState, atoms/Button, atoms/Spinner
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../templates/PageHeader_1';
import { Tabs } from '../molecules/Tabs_3';
import { NotificationItem } from '../molecules/NotificationItem_4';
import { EmptyState, ErrorState, ListSkeleton } from '../molecules/EmptyState_5';
import { Button } from '../atoms/Button_1';
import { Spinner } from '../atoms/Spinner_1';
import { useGetNotificationsQuery, useMarkNotificationReadMutation, useMarkAllNotificationsReadMutation } from '../../features/notifications/notificationsApi_4';
import { useInfiniteList } from '../../hooks/useInfiniteList_5';

const isToday = (d) => new Date(d).toDateString() === new Date().toDateString();

export function NotificationsPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('all');
  const [page, setPage] = useState(1);
  const { data, isFetching, isLoading, error, refetch } = useGetNotificationsQuery({ page, size: 15, unread: tab === 'unread' ? true : undefined });
  const { items, hasMore, loadMore, sentinelRef, page: wanted } = useInfiniteList({ data, isFetching, resetKey: tab });
  const [markRead] = useMarkNotificationReadMutation();
  const [markAll, { isLoading: marking }] = useMarkAllNotificationsReadMutation();
  useEffect(() => setPage(wanted), [wanted]);
  useEffect(() => { document.title = 'Notifications · ApproveIt'; }, []);

  const open = (n) => { if (!n.read) markRead(n.id); if (n.link) navigate(n.link); };
  const groups = [
    { label: 'Today', list: items.filter((n) => isToday(n.createdAt)) },
    { label: 'Earlier', list: items.filter((n) => !isToday(n.createdAt)) },
  ].filter((g) => g.list.length);

  return (
    <div data-atomic="page" data-component="NotificationsPage">
      <PageHeader title="Notifications" subtitle={data?.unreadCount ? `${data.unreadCount} unread` : 'You’re all caught up'} actions={data?.unreadCount > 0 && <Button variant="secondary" icon="check-check" onClick={() => markAll()} loading={marking} loadingText="Marking">Mark all read</Button>} />
      <div style={{ marginBottom: 16 }}><Tabs label="Notifications" value={tab} onChange={(t) => { setTab(t); setPage(1); }} tabs={[{ value: 'all', label: 'All' }, { value: 'unread', label: 'Unread', count: data?.unreadCount }]} /></div>
      <div className="card card--flush" style={{ overflow: 'hidden' }}>
        {error ? <ErrorState onRetry={refetch} /> : isLoading && !items.length ? <ListSkeleton rows={5} label="Loading notifications" /> : !items.length ? (
          <EmptyState icon="bell" tone="neutral" title={tab === 'unread' ? 'No unread notifications' : 'No notifications yet'} text="Assignments, decisions and escalations will show up here." />
        ) : (
          <>
            {groups.map((g) => (
              <section key={g.label} aria-label={g.label}>
                <h2 className="notif-group">{g.label}</h2>
                {g.list.map((n) => <NotificationItem key={n.id} item={n} onOpen={open} />)}
              </section>
            ))}
            <div ref={sentinelRef} className="load-more">
              {isFetching ? <><Spinner size={14} /> Loading more…</> : hasMore ? <Button variant="ghost" size="sm" onClick={loadMore}>Load more</Button> : <span>That’s everything</span>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default NotificationsPage;
