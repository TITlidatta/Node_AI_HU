/**
 * @atomic page
 * @component NewRequestPage
 * @spec New Request · Leave / WFH / Expense (pages 17–19) · route /requests/new?type=leave|wfh|expense
 *       (Employee, Manager, HR). Leave balance from the dashboard summary; no manager → warning + "Ask for a manager". On success: toast "Request #2041 submitted" and open the detail page.
 * @composedOf templates/PageHeader, organisms/RequestForm, organisms/RequestManagerDialog
 */
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PageHeader } from '../templates/PageHeader_1';
import { RequestForm } from '../organisms/RequestForm_2';
import { RequestManagerDialog } from '../organisms/RequestManagerDialog_2';
import { Button } from '../atoms/Button_1';
import { useRaiseRequestMutation } from '../../features/requests/requestsApi_2';
import { useGetDashboardQuery } from '../../features/dashboard/dashboardApi_4';
import { useGetUsersQuery } from '../../features/users/usersApi_2';
import { useCreateManagerRequestMutation } from '../../features/managerRequests/managerRequestsApi_2';
import { useAppSelector } from '../../app/hooks_1';
import { selectCurrentUser } from '../../features/auth/authSlice_1';
import { useMutationAction } from '../../hooks/useMutationAction_2';

export function NewRequestPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const user = useAppSelector(selectCurrentUser);
  const [askOpen, setAskOpen] = useState(false);
  const typeParam = String(params.get('type') || '').toUpperCase();
  const defaultType = ['LEAVE', 'WFH', 'EXPENSE'].includes(typeParam) ? typeParam : undefined;
  const { data: dash } = useGetDashboardQuery();
  const { data: people } = useGetUsersQuery({ size: 100 }, { skip: !askOpen });
  const [raise] = useRaiseRequestMutation();
  const [askTrigger] = useCreateManagerRequestMutation();
  const ask = useMutationAction(askTrigger, 'Sent to admins. You’ll be notified when they decide.');
  useEffect(() => { document.title = 'New request · ApproveIt'; }, []);

  const hasManager = Boolean(user?.manager) || dash?.hasManager === true;
  const leave = dash?.stats?.leave;
  const balance = leave ? { total: leave.total, available: leave.available, used: leave.used, pending: leave.pending } : user ? { total: user.leaveBalance, available: user.leaveBalance } : undefined;

  const onSubmit = useCallback(async (payload) => {
    const r = await raise(payload).unwrap();
    navigate(`/requests/${r.number || r.id}`, { replace: true, state: { justSubmitted: true } });
    return r;
  }, [raise, navigate]);

  return (
    <div data-atomic="page" data-component="NewRequestPage">
      <PageHeader
        breadcrumb={[{ label: 'My Requests', to: '/requests' }, { label: 'New request' }]}
        title="New request"
        subtitle="Pick a type, fill in the details and we’ll route it to the right people."
        actions={!hasManager && <Button variant="secondary" icon="user-plus" onClick={() => setAskOpen(true)}>Ask for a manager</Button>}
      />
      <RequestForm mode="create" defaultType={defaultType} onSubmit={onSubmit} onCancel={() => navigate('/requests')} balance={balance} hasManager={hasManager} />
      <RequestManagerDialog open={askOpen} onClose={() => setAskOpen(false)} people={people?.items || []} onSubmit={ask} />
    </div>
  );
}

export default NewRequestPage;
