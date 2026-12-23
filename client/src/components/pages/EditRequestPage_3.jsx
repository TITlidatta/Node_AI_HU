/**
 * @atomic page
 * @component EditRequestPage
 * @spec Requester · Edit & resubmit (page 29) · route /requests/:id/edit (owner, only while Sent back):
 *       the approver's comment on top, same form pre-filled (type locked), Resubmit restarts approval
 *       from step 1 (PUT /requests/:id with version)
 * @composedOf templates/PageHeader, organisms/RequestForm, molecules/EmptyState
 */
import { useCallback, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '../templates/PageHeader_1';
import { RequestForm, fromRequest } from '../organisms/RequestForm_2';
import { stepState } from '../organisms/ApprovalStepper_3';
import { EmptyState, ErrorState, ListSkeleton } from '../molecules/EmptyState_5';
import { NotFoundPage } from './SystemPages_1';
import { useGetRequestQuery, useUpdateRequestMutation } from '../../features/requests/requestsApi_2';
import { useAppSelector } from '../../app/hooks_1';
import { selectCurrentUser } from '../../features/auth/authSlice_1';
import { toastService } from '../../services/toastService_4';
import { requestRef, requestTitle } from '../../utils/format_1';

export function EditRequestPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const me = useAppSelector(selectCurrentUser);
  const { data: r, isLoading, error, refetch } = useGetRequestQuery(id);
  const [update] = useUpdateRequestMutation();
  useEffect(() => { document.title = 'Edit request · ApproveIt'; }, []);

  const onSubmit = useCallback(async (payload) => {
    const res = await update({ id, version: r.version, ...payload }).unwrap();
    toastService.success(`Request ${requestRef(res)} resubmitted`);
    navigate(`/requests/${id}`, { replace: true });
    return res;
  }, [update, id, r, navigate]);

  if (error?.status === 404 || error?.status === 400) return <NotFoundPage />;
  if (error) return <ErrorState onRetry={refetch} />;
  if (isLoading || !r) return <div className="card"><ListSkeleton rows={4} /></div>;

  const canEdit = r.owner?.id === me?.id && r.status === 'SENT_BACK';
  const decider = r.steps?.find((s) => stepState(s, r) === 'sent-back')?.decidedBy?.name;
  return (
    <div data-atomic="page" data-component="EditRequestPage">
      <PageHeader breadcrumb={[{ label: 'My Requests', to: '/requests' }, { label: requestRef(r), to: `/requests/${id}` }, { label: 'Edit' }]} title={`Edit ${requestTitle(r)}`} subtitle="Make the changes your approver asked for, then resubmit." />
      {canEdit ? (
        <RequestForm mode="edit" lockType initial={fromRequest(r)} onSubmit={onSubmit} onCancel={() => navigate(`/requests/${id}`)} hasManager comment={r.lastComment ? { by: decider || 'Your approver', text: r.lastComment } : undefined} balance={r.type === 'LEAVE' && r.ownerBalance ? { total: r.ownerBalance.leaveBalance, available: r.ownerBalance.leaveAvailable } : undefined} />
      ) : (
        <div className="card"><EmptyState icon="lock" tone="neutral" title="This request can’t be edited" text="Only requests that were sent back to you can be edited." actions={<Link className="btn btn--secondary" to={`/requests/${id}`}>View request</Link>} /></div>
      )}
    </div>
  );
}

export default EditRequestPage;
