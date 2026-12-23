/**
 * @atomic page
 * @component ManagerRequestsPage
 * @spec Admin · Manager requests (page 38 / 2.3) · route /admin/manager-requests (Admin): pending requests
 *       from employees asking for a reporting manager — employee → requested manager (and current one),
 *       reason, Approve / Reject (comment required); Pending / Decided tabs
 * @composedOf templates/PageHeader, molecules/Tabs, molecules/EmptyState, molecules/CommentComposer, organisms/Dialog, atoms/Avatar, atoms/Button
 */
import { useEffect, useState } from 'react';
import { PageHeader } from '../templates/PageHeader_1';
import { Tabs } from '../molecules/Tabs_3';
import { EmptyState, ErrorState, ListSkeleton } from '../molecules/EmptyState_5';
import { Pagination } from '../molecules/Pagination_5';
import { CommentComposer } from '../molecules/CommentComposer_3';
import { Dialog } from '../organisms/Modal_1';
import { Avatar } from '../atoms/Avatar_1';
import { Button } from '../atoms/Button_1';
import { Badge, RoleChip } from '../atoms/Badge_1';
import { Icon } from '../atoms/Icon_1';
import { useGetManagerRequestsQuery, useDecideManagerRequestMutation } from '../../features/managerRequests/managerRequestsApi_2';
import { relativeDay, formatDateTime } from '../../utils/format_1';

export function ManagerRequestCard({ item, onDecide }) {
  return (
    <article className="mr-card" data-component="ManagerRequestCard">
      <div style={{ minWidth: 0 }}>
        <div className="mr-card__people">
          <Avatar name={item.employee?.name} size="sm" /><strong>{item.employee?.name}</strong>
          <span style={{ color: 'var(--text-tertiary)' }}>wants to report to</span>
          <Avatar name={item.requestedManager?.name} size="sm" /><strong>{item.requestedManager?.name}</strong>
          <RoleChip role={item.requestedManager?.role} size="sm" withIcon={false} />
        </div>
        <p className="t-small" style={{ color: 'var(--text-tertiary)', marginTop: 4 }}>
          Currently {item.previousManager ? `reports to ${item.previousManager.name}` : 'has no manager'} · asked {relativeDay(item.createdAt)}
        </p>
        <p className="mr-card__reason">“{item.reason}”</p>
        {item.status !== 'PENDING' && (
          <p className="t-small" style={{ marginTop: 8, color: 'var(--text-secondary)' }}>
            <Badge tone={item.status === 'APPROVED' ? 'success' : 'danger'} size="sm" dot>{item.status === 'APPROVED' ? 'Approved' : 'Rejected'}</Badge>{' '}
            by {item.decidedBy?.name} · {formatDateTime(item.decidedAt)}{item.decisionComment ? ` — “${item.decisionComment}”` : ''}
          </p>
        )}
      </div>
      {item.status === 'PENDING' && (
        <div className="mr-card__actions">
          <Button variant="secondary" icon="circle-x" onClick={() => onDecide(item, 'REJECT')}>Reject</Button>
          <Button variant="success" icon="check" onClick={() => onDecide(item, 'APPROVE')}>Approve</Button>
        </div>
      )}
    </article>
  );
}

export function ManagerRequestsPage() {
  const [tab, setTab] = useState('PENDING');
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch } = useGetManagerRequestsQuery({ status: tab === 'PENDING' ? 'PENDING' : undefined, page, size: 10, sort: 'createdAt,desc' });
  const { data: pending } = useGetManagerRequestsQuery({ status: 'PENDING', size: 1 });
  const [decide, { isLoading: deciding }] = useDecideManagerRequestMutation();
  const [dialog, setDialog] = useState(null);
  const [comment, setComment] = useState('');
  const [commentError, setCommentError] = useState('');
  useEffect(() => { document.title = 'Manager requests · ApproveIt'; }, []);
  useEffect(() => setPage(1), [tab]);

  const items = (data?.items || []).filter((m) => (tab === 'PENDING' ? m.status === 'PENDING' : m.status !== 'PENDING'));
  const confirm = async () => {
    if (dialog.decision === 'REJECT' && comment.trim().length < 3) { setCommentError('A comment is required to reject'); return; }
    try {
      await decide({ id: dialog.item.id, decision: dialog.decision, comment: comment.trim() }).unwrap();
      setDialog(null);
    } catch (err) {
      if (err?.fieldErrors?.comment) setCommentError(err.fieldErrors.comment);
    }
  };

  return (
    <div data-atomic="page" data-component="ManagerRequestsPage">
      <PageHeader title="Manager requests" subtitle="People asking to be assigned a reporting manager." />
      <div style={{ marginBottom: 16 }}>
        <Tabs label="Manager requests" value={tab} onChange={setTab} tabs={[{ value: 'PENDING', label: 'Pending', count: pending?.totalItems }, { value: 'DECIDED', label: 'Decided' }]} />
      </div>
      {error ? <ErrorState onRetry={refetch} /> : isLoading ? <div className="card"><ListSkeleton rows={3} /></div> : !items.length ? (
        <div className="card"><EmptyState icon={tab === 'PENDING' ? 'circle-check' : 'history'} tone={tab === 'PENDING' ? 'success' : 'neutral'} title={tab === 'PENDING' ? 'Nothing waiting' : 'No decisions yet'} text={tab === 'PENDING' ? 'When someone asks for a manager, it shows up here.' : 'Approved and rejected requests will be listed here.'} /></div>
      ) : (
        <div className="stack" style={{ gap: 12 }}>
          {items.map((m) => <ManagerRequestCard key={m.id} item={m} onDecide={(item, decision) => { setDialog({ item, decision }); setComment(''); setCommentError(''); }} />)}
          {data && <Pagination page={data.page} size={data.size} totalItems={data.totalItems} totalPages={data.totalPages} onPage={setPage} bare />}
        </div>
      )}
      <Dialog
        open={Boolean(dialog)}
        onClose={() => setDialog(null)}
        icon={dialog?.decision === 'APPROVE' ? 'user-check' : 'user-x'}
        tone={dialog?.decision === 'APPROVE' ? 'approved' : 'rejected'}
        title={dialog?.decision === 'APPROVE' ? 'Approve manager change' : 'Reject manager change'}
        description={dialog && (dialog.decision === 'APPROVE' ? `${dialog.item.employee?.name} will report to ${dialog.item.requestedManager?.name}. Their pending requests stay with the current approver.` : `${dialog.item.employee?.name} will see your comment.`)}
        footer={<><Button variant="secondary" onClick={() => setDialog(null)}>Cancel</Button><Button variant={dialog?.decision === 'APPROVE' ? 'success' : 'danger'} onClick={confirm} loading={deciding} loadingText="Saving">{dialog?.decision === 'APPROVE' ? 'Approve' : 'Reject'}</Button></>}
      >
        <CommentComposer value={comment} onChange={(v) => { setComment(v); setCommentError(''); }} required={dialog?.decision === 'REJECT'} error={commentError} quickReplies={[]} placeholder={dialog?.decision === 'REJECT' ? 'Why not?' : 'Optional note'} />
        <p className="t-small row" style={{ gap: 6, color: 'var(--text-tertiary)' }}><Icon name="history" size={14} /> Recorded in the audit log.</p>
      </Dialog>
    </div>
  );
}

export default ManagerRequestsPage;
