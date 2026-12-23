/**
 * @atomic page
 * @component RequestDetailPage
 * @spec Request detail (pages 26–30) · route /requests/:id (number or id). One page, three viewpoints:
 *       requester (status hero, withdraw / edit & resubmit / cancel leave), approver (requester context:
 *       balance, this year's history, team overlap; sticky Approve / Reject / Send back with A/R/S), delegate
 *       ("You're acting for Priya Nair"). 409 → ConflictNotice with who acted. Activity timeline below.
 * @composedOf templates/PageHeader, organisms/ApprovalStepper, organisms/AuditTimeline, organisms/ActionBar,
 *             organisms/DecisionDialog, organisms/ConflictNotice, molecules/LeaveBalanceMeter, atoms/*
 */
import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '../templates/PageHeader_1';
import { ApprovalStepper, stepState } from '../organisms/ApprovalStepper_3';
import { AuditTimeline } from '../organisms/AuditTimeline_3';
import { ActionBar, ShortcutHint } from '../organisms/ActionBar_3';
import { DecisionDialog } from '../organisms/DecisionDialog_3';
import { ConflictNotice } from '../organisms/ConflictNotice_3';
import { LeaveBalanceMeter } from '../molecules/LeaveBalanceMeter_2';
import { AlertBanner } from '../molecules/AlertBanner_1';
import { ErrorState, ListSkeleton } from '../molecules/EmptyState_5';
import { TypeIcon } from '../molecules/RequestCard_2';
import { Card } from '../atoms/Card_1';
import { StatusBadge, RoleChip, Badge } from '../atoms/Badge_1';
import { Avatar } from '../atoms/Avatar_1';
import { Icon } from '../atoms/Icon_1';
import { Skeleton } from '../atoms/Skeleton_5';
import { NotFoundPage } from './SystemPages_1';
import { useGetRequestQuery, useGetRequestHistoryQuery, useActOnRequestMutation, useWithdrawRequestMutation, useCancelRequestMutation } from '../../features/requests/requestsApi_2';
import { useAppSelector } from '../../app/hooks_1';
import { selectCurrentUser } from '../../features/auth/authSlice_1';
import { toastService } from '../../services/toastService_4';
import { REQUEST_TYPE_LONG } from '../../utils/constants_1';
import { requestTitle, requestRef, formatDateTime, formatDate, formatAmount, daysLabel, dateRange, categoryLabel, firstName } from '../../utils/format_1';

const SUCCESS = {
  APPROVE: 'Approved. The requester has been notified.',
  REJECT: 'Rejected. The requester has been notified.',
  SEND_BACK: 'Sent back for changes.',
  WITHDRAW: 'Request withdrawn.',
  CANCEL: 'Leave cancelled. Days returned to your balance.',
};

function StatusHero({ request, isOwner, onEdit, deciderName }) {
  const s = request.status;
  if (s === 'SENT_BACK') {
    return (
      <div className="hero hero--sent-back">
        <span className="hero__icon"><Icon name="corner-up-left" size={20} /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p className="hero__title">{isOwner ? `${deciderName || 'Your approver'} sent this back for changes` : `Sent back to ${firstName(request.owner?.name)}`}</p>
          <p className="hero__text">{isOwner ? 'Edit it and resubmit — approval starts again from step 1. Or withdraw it.' : 'Waiting for the requester to edit and resubmit.'}</p>
          {request.lastComment && <p className="hero__quote"><Icon name="message-square-text" size={16} /> “{request.lastComment}”</p>}
        </div>
        {isOwner && <div className="hero__actions"><button type="button" className="btn btn--primary" onClick={onEdit}><Icon name="pencil" size={16} /> Edit & resubmit</button></div>}
      </div>
    );
  }
  if (s === 'REJECTED') return <div className="hero hero--rejected"><span className="hero__icon"><Icon name="circle-x" size={20} /></span><div style={{ flex: 1 }}><p className="hero__title">Rejected{deciderName ? ` by ${deciderName}` : ''}</p><p className="hero__text">This decision is final.{isOwner ? ' You can raise a new request if things change.' : ''}</p>{request.lastComment && <p className="hero__quote"><Icon name="message-square-text" size={16} /> “{request.lastComment}”</p>}</div></div>;
  if (s === 'APPROVED') return <div className="hero hero--approved"><span className="hero__icon"><Icon name="circle-check" size={20} /></span><div><p className="hero__title">Approved</p><p className="hero__text">Every step signed off{request.type === 'LEAVE' ? ` · ${daysLabel(request.days)} deducted from the balance` : ''}.{isOwner && request.type === 'LEAVE' ? ' You can still cancel before it starts.' : ''}</p></div></div>;
  if (s === 'WITHDRAWN') return <div className="hero hero--withdrawn"><span className="hero__icon"><Icon name="corner-up-left" size={20} /></span><div><p className="hero__title">Withdrawn</p><p className="hero__text">The requester took this back. Nothing more to do.</p></div></div>;
  if (s === 'CANCELLED') return <div className="hero hero--cancelled"><span className="hero__icon"><Icon name="ban" size={20} /></span><div><p className="hero__title">Leave cancelled</p><p className="hero__text">{daysLabel(request.days)} returned to the balance.</p></div></div>;
  return null;
}

export function RequesterContext({ ctx, request }) {
  if (!ctx) return null;
  const after = request.type === 'LEAVE' && request.status === 'PENDING' ? ctx.leaveAvailable - (request.days || 0) : null;
  return (
    <Card title="About the requester" data-component="RequesterContext">
      <div className="ctx">
        <div className="ctx__row"><span className="ctx__label"><Icon name="tree-palm" size={16} /> Leave available</span><span className="ctx__value">{ctx.leaveAvailable} / {ctx.leaveBalance} d</span></div>
        {after !== null && <div className="ctx__row"><span className="ctx__label"><Icon name="calendar-range" size={16} /> After this request</span><span className="ctx__value" style={{ color: after < 0 ? 'var(--error-fg)' : undefined }}>{after} d</span></div>}
        <div className="ctx__row"><span className="ctx__label"><Icon name="circle-check" size={16} /> Approved this year</span><span className="ctx__value">{ctx.approvedThisYear}</span></div>
        <div className="ctx__row"><span className="ctx__label"><Icon name="circle-x" size={16} /> Rejected this year</span><span className="ctx__value">{ctx.rejectedThisYear}</span></div>
      </div>
      {request.type !== 'EXPENSE' && (
        <div style={{ marginTop: 14 }}>
          <p className="t-label" style={{ color: 'var(--text-tertiary)', marginBottom: 6 }}>Team overlap</p>
          {ctx.teamOverlap?.length ? ctx.teamOverlap.map((o) => (
            <div className="ctx__overlap" key={`${o.name}${o.startDate}`}><Avatar name={o.name} size="xs" away /><span style={{ flex: 1 }}><strong>{o.name}</strong> · {dateRange(o.startDate, o.endDate)}</span><StatusBadge status={o.status} size="sm" /></div>
          )) : <p className="t-small" style={{ color: 'var(--text-secondary)' }}><Icon name="circle-check" size={14} /> No one else on the team is away then.</p>}
        </div>
      )}
    </Card>
  );
}

export function RequestDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const me = useAppSelector(selectCurrentUser);
  const { data: r, isLoading, error, refetch } = useGetRequestQuery(id);
  const { data: history, isLoading: historyLoading, refetch: refetchHistory } = useGetRequestHistoryQuery(id);
  const [act] = useActOnRequestMutation();
  const [withdraw] = useWithdrawRequestMutation();
  const [cancel] = useCancelRequestMutation();
  const [dialog, setDialog] = useState(null);
  const [conflict, setConflict] = useState(null);
  const [busy, setBusy] = useState(null);

  useEffect(() => { document.title = r ? `${requestTitle(r)} ${requestRef(r)} · ApproveIt` : 'Request · ApproveIt'; }, [r]);
  const isOwner = r && me && r.owner?.id === me.id;
  const allowed = r?.allowedActions || [];
  const approverId = r?.currentStep?.approver?.id;
  const delegatedFor = allowed.includes('APPROVE') && approverId && approverId !== me?.id ? r.currentStep.approver.name : null;
  const deciderStep = r?.steps?.find((s) => ['rejected', 'sent-back'].includes(stepState(s, r)));

  const onAction = useCallback((action) => {
    if (action === 'RESUBMIT') navigate(`/requests/${id}/edit`);
    else setDialog(action);
  }, [navigate, id]);

  const confirm = useCallback(async (comment) => {
    const action = dialog;
    setBusy(action);
    try {
      if (action === 'WITHDRAW') await withdraw({ id, version: r.version }).unwrap();
      else if (action === 'CANCEL') await cancel({ id, version: r.version }).unwrap();
      else await act({ id, action, comment, version: r.version }).unwrap();
      toastService.success(SUCCESS[action]);
      setDialog(null);
      setConflict(null);
    } catch (err) {
      if (err?.status === 409) {
        setDialog(null);
        const fresh = await refetchHistory();
        const latest = [...(fresh.data || [])].reverse().find((e) => ['APPROVE', 'REJECT', 'SEND_BACK', 'WITHDRAW', 'CANCEL', 'ESCALATE', 'RESUBMIT'].includes(e.action));
        setConflict({ message: err.message, latest });
      } else throw err;
    } finally {
      setBusy(null);
    }
  }, [dialog, id, r, act, withdraw, cancel, refetchHistory]);

  if (error?.status === 404 || error?.status === 400) return <NotFoundPage />;
  if (error?.status === 403) { navigate('/unauthorized', { replace: true }); return null; }
  if (error) return <ErrorState onRetry={refetch} />;
  if (isLoading || !r) {
    return (
      <div aria-busy="true">
        <Skeleton w={180} h={12} /><div style={{ height: 10 }} /><Skeleton w="50%" h={30} /><div style={{ height: 24 }} />
        <div className="detail"><div className="detail__main"><div className="card"><ListSkeleton rows={3} /></div></div><div className="card"><ListSkeleton rows={2} /></div></div>
      </div>
    );
  }

  const crumbs = isOwner ? [{ label: 'My Requests', to: '/requests' }] : ['MANAGER', 'HR'].includes(me?.role) && (allowed.includes('APPROVE') || r.steps.some((s) => s.decidedBy?.id === me?.id)) ? [{ label: 'Inbox', to: '/inbox' }] : [{ label: 'All Requests', to: '/requests/all' }];

  return (
    <div data-atomic="page" data-component="RequestDetailPage" style={{ paddingBottom: allowed.length ? 24 : 0 }}>
      <PageHeader
        breadcrumb={[...crumbs, { label: requestRef(r) || 'Request' }]}
        title={<span className="detail__title">{requestTitle(r)} <StatusBadge status={r.status} /></span>}
        subtitle={
          <span className="detail__meta">
            <Avatar name={r.owner?.name} size="xs" /> {r.owner?.name} <RoleChip role={r.owner?.role} size="sm" withIcon={false} />
            <span aria-hidden="true">·</span> {requestRef(r)} <span aria-hidden="true">·</span> Submitted {formatDateTime(r.createdAt)}
          </span>
        }
        actions={allowed.includes('APPROVE') && <ShortcutHint />}
      />
      {location.state?.justSubmitted && r.status === 'PENDING' && <div style={{ marginBottom: 16 }}><AlertBanner tone="success" title={`Request ${requestRef(r)} submitted`}>{r.currentStep?.approver?.name ? `${r.currentStep.approver.name} has been notified.` : 'The first approver has been notified.'}</AlertBanner></div>}
      {delegatedFor && <div className="delegated-banner"><Icon name="arrow-right-left" size={18} /><span>You’re acting for <strong>{delegatedFor}</strong> while they’re away. Decisions are recorded under both names.</span></div>}
      {conflict && <div style={{ marginBottom: 16 }}><ConflictNotice message={conflict.message} latest={conflict.latest} onRefresh={() => { setConflict(null); refetch(); refetchHistory(); }} onDismiss={() => setConflict(null)} /></div>}
      <StatusHero request={r} isOwner={isOwner} onEdit={() => navigate(`/requests/${id}/edit`)} deciderName={deciderStep?.decidedBy?.name} />

      <div className="detail">
        <div className="detail__main">
          <Card title="Details" actions={<span className="row" style={{ gap: 8 }}><TypeIcon type={r.type} /> <strong>{REQUEST_TYPE_LONG[r.type]}</strong></span>}>
            <div className="detail__facts">
              {r.type === 'EXPENSE' ? (
                <>
                  <div className="detail__fact"><p className="detail__fact-label">Amount</p><p className="detail__fact-value">{formatAmount(r.amount)}</p></div>
                  <div className="detail__fact"><p className="detail__fact-label">Category</p><p className="detail__fact-value">{categoryLabel(r.category)}</p></div>
                  <div className="detail__fact"><p className="detail__fact-label">Spent on</p><p className="detail__fact-value">{formatDate(r.expenseDate)}</p></div>
                </>
              ) : (
                <>
                  <div className="detail__fact"><p className="detail__fact-label">From</p><p className="detail__fact-value">{formatDate(r.startDate)}</p></div>
                  <div className="detail__fact"><p className="detail__fact-label">To</p><p className="detail__fact-value">{formatDate(r.endDate)}</p></div>
                  <div className="detail__fact"><p className="detail__fact-label">Working days</p><p className="detail__fact-value">{daysLabel(r.days)}</p></div>
                </>
              )}
            </div>
            <p className="detail__reason">{r.reason}</p>
          </Card>
          <Card title="Approval progress" sub={r.status === 'PENDING' && r.currentStep ? `Step ${r.currentStep.index + 1} of ${r.totalSteps} · ${r.currentStep.name}` : `${r.totalSteps} ${r.totalSteps === 1 ? 'step' : 'steps'}`} actions={r.currentStep?.escalated && <Badge tone="escalated" size="sm" icon="forward">Escalated</Badge>}>
            <ApprovalStepper request={r} />
          </Card>
          <Card title="Activity">
            {historyLoading ? <ListSkeleton rows={3} /> : <AuditTimeline entries={history || []} />}
          </Card>
        </div>
        <aside className="detail__side">
          {r.requesterContext && <RequesterContext ctx={r.requesterContext} request={r} />}
          {isOwner && r.type === 'LEAVE' && r.ownerBalance && (
            <Card title="Your leave balance">
              <LeaveBalanceMeter total={r.ownerBalance.leaveBalance} available={r.ownerBalance.leaveAvailable} used={0} pending={Math.max(0, r.ownerBalance.leaveBalance - r.ownerBalance.leaveAvailable)} compact />
            </Card>
          )}
          {r.status === 'PENDING' && r.currentStep && (
            <Card title="Waiting on">
              <div className="row" style={{ gap: 12 }}>
                <Avatar name={r.currentStep.approver?.name} size="lg" />
                <div style={{ minWidth: 0 }}>
                  <p style={{ fontWeight: 700 }}>{r.currentStep.approver?.name || 'Unassigned'}</p>
                  <p className="t-small" style={{ color: 'var(--text-tertiary)' }}>{r.currentStep.name}</p>
                </div>
              </div>
              <p className="t-small" style={{ marginTop: 12, color: 'var(--text-secondary)' }}><Icon name="timer" size={14} /> Escalates {formatDateTime(r.currentStep.deadline)} if nobody acts.</p>
            </Card>
          )}
        </aside>
      </div>

      <ActionBar
        allowed={allowed}
        onAction={onAction}
        busy={busy}
        info={allowed.includes('APPROVE') ? <><Icon name="user-check" size={16} /> {delegatedFor ? `Acting for ${delegatedFor}` : 'You’re the approver'} · Step {r.currentStep.index + 1} of {r.totalSteps}</> : <><Icon name="info" size={16} /> {r.status === 'SENT_BACK' ? 'Edit and resubmit, or withdraw.' : 'You can still change your mind.'}</>}
      />
      <DecisionDialog action={dialog} request={r} onClose={() => setDialog(null)} onConfirm={confirm} onBehalfOf={delegatedFor} />
    </div>
  );
}

export default RequestDetailPage;
