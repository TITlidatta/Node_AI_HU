/**
 * @atomic page
 * @component DashboardPage
 * @spec Dashboards (pages 15–16) · route /dashboard (everyone): greeting + date, role-specific body
 *       (Employee · Manager · HR & Admin) from GET /dashboard/summary; skeleton cards while loading
 *       (page 22), inline error with retry (page 24); "Ask for a manager" dialog for people without one
 * @composedOf pages/EmployeeDashboard, pages/ManagerDashboard, pages/OrgDashboard, organisms/RequestManagerDialog, atoms/Skeleton
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmployeeDashboard } from './EmployeeDashboard_4';
import { ManagerDashboard } from './ManagerDashboard_4';
import { OrgDashboard } from './OrgDashboard_4';
import { RequestManagerDialog } from '../organisms/RequestManagerDialog_2';
import { ErrorState } from '../molecules/EmptyState_5';
import { Skeleton } from '../atoms/Skeleton_5';
import { Icon } from '../atoms/Icon_1';
import { useGetDashboardQuery } from '../../features/dashboard/dashboardApi_4';
import { useGetUsersQuery } from '../../features/users/usersApi_2';
import { useCreateManagerRequestMutation } from '../../features/managerRequests/managerRequestsApi_2';
import { useAppSelector } from '../../app/hooks_1';
import { selectCurrentUser } from '../../features/auth/authSlice_1';
import { useMutationAction } from '../../hooks/useMutationAction_2';
import { greeting, firstName, longToday, plural } from '../../utils/format_1';

export function DashboardSkeleton() {
  return (
    <div aria-busy="true" role="status" aria-label="Loading dashboard">
      <div className="dash-grid">
        {[0, 1, 2, 3].map((i) => <div key={i} className="stat"><Skeleton w="50%" /><Skeleton w="40%" h={30} /><Skeleton w="70%" h={10} /></div>)}
      </div>
      <div className="dash-split">
        <div className="card"><Skeleton w="30%" h={16} />{[0, 1, 2].map((i) => <div key={i} className="row" style={{ gap: 12, marginTop: 16 }}><Skeleton w={36} h={36} /><div className="skeleton-stack"><Skeleton w="60%" /><Skeleton w="40%" h={10} /></div></div>)}</div>
        <div className="card"><Skeleton w="40%" h={16} /><div style={{ height: 16 }} /><Skeleton h={10} /><div style={{ height: 10 }} /><Skeleton w="70%" h={10} /></div>
      </div>
    </div>
  );
}

const SUBTITLE = {
  EMPLOYEE: (d) => (d.stats.openRequests ? `You have ${plural(d.stats.openRequests, 'open request')}.` : 'Nothing waiting on you. Need time off?'),
  MANAGER: (d) => (d.waiting.count ? `${plural(d.waiting.count, 'request')} waiting for your decision.` : 'Your queue is clear.'),
  ORG: (d) => (d.pending.count ? `${plural(d.pending.count, 'request')} pending across the organisation.` : 'Every request has been decided.'),
};

export function DashboardPage() {
  const user = useAppSelector(selectCurrentUser);
  const { data, isLoading, error, refetch } = useGetDashboardQuery(undefined, { refetchOnMountOrArgChange: 30 });
  const [askOpen, setAskOpen] = useState(false);
  const { data: people } = useGetUsersQuery({ size: 100 }, { skip: !askOpen });
  const [askTrigger] = useCreateManagerRequestMutation();
  const ask = useMutationAction(askTrigger, 'Sent to admins. You’ll be notified when they decide.');
  useEffect(() => { document.title = 'Dashboard · ApproveIt'; }, []);

  const canRaise = ['EMPLOYEE', 'MANAGER', 'HR'].includes(user?.role);
  return (
    <div data-atomic="page" data-component="DashboardPage">
      <header className="greet">
        <div>
          <p className="greet__date">{longToday()}</p>
          <h1 className="greet__title">{greeting()}, {firstName(user?.name)}</h1>
          {data && <p className="greet__sub">{SUBTITLE[data.kind]?.(data)}</p>}
        </div>
        {canRaise && <Link className="btn btn--primary" to="/requests/new"><Icon name="plus" size={18} /> New request</Link>}
      </header>
      {error ? <ErrorState onRetry={refetch} /> : isLoading || !data ? <DashboardSkeleton /> : (
        <>
          {data.kind === 'EMPLOYEE' && <EmployeeDashboard data={data} onAskManager={() => setAskOpen(true)} />}
          {data.kind === 'MANAGER' && <ManagerDashboard data={data} />}
          {data.kind === 'ORG' && <OrgDashboard data={data} />}
        </>
      )}
      {askOpen && <RequestManagerDialog open={askOpen} onClose={() => setAskOpen(false)} people={people?.items || []} onSubmit={async (v) => { await ask(v); refetch(); }} currentManagerId={user?.manager?.id} />}
    </div>
  );
}

export default DashboardPage;
