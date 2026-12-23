/**
 * @atomic organism
 * @component DecisionDialog
 * @spec Approver dialogs (pages 27–28): Approve (optional note, says what happens next — "moves to HR
 *       approval" / "final approval, 4 days deducted"), Reject (comment required, final), Send back (comment
 *       required, requester can edit & resubmit). Owner dialogs: Withdraw, Cancel approved leave (page 29).
 *       Shows the request summary; comment errors inline; Esc / Cancel close.
 * @composedOf organisms/Dialog, molecules/CommentComposer, molecules/AlertBanner, atoms/Button, atoms/Icon
 */
import { useEffect, useState } from 'react';
import { Dialog } from './Modal_1';
import { CommentComposer } from '../molecules/CommentComposer_3';
import { AlertBanner } from '../molecules/AlertBanner_1';
import { Button } from '../atoms/Button_1';
import { Icon } from '../atoms/Icon_1';
import { REQUEST_TYPE_ICONS } from '../../utils/constants_1';
import { requestTitle, requestRef, daysLabel } from '../../utils/format_1';

export const DECISION_COPY = {
  APPROVE: { title: 'Approve request', icon: 'circle-check', tone: 'approved', button: 'Approve', variant: 'success', loading: 'Approving', comment: false },
  REJECT: { title: 'Reject request', icon: 'circle-x', tone: 'rejected', button: 'Reject request', variant: 'danger', loading: 'Rejecting', comment: true, desc: 'Rejecting is final. The requester will see your comment.' },
  SEND_BACK: { title: 'Send back for changes', icon: 'corner-up-left', tone: 'sent-back', button: 'Send back', variant: 'primary', loading: 'Sending back', comment: true, desc: 'The requester can edit and resubmit. Approval restarts from step 1.' },
  WITHDRAW: { title: 'Withdraw this request?', icon: 'corner-up-left', tone: 'withdrawn', button: 'Withdraw', variant: 'danger', loading: 'Withdrawing', comment: false, desc: 'Approvers stop seeing it. This can’t be undone — you’d need to raise a new request.' },
  CANCEL: { title: 'Cancel approved leave?', icon: 'ban', tone: 'cancelled', button: 'Cancel leave', variant: 'danger', loading: 'Cancelling', comment: false, desc: 'Your manager is notified and the days go back to your balance.' },
};

/** "What happens next" line for approve */
export function nextStepText(request) {
  const steps = request.steps || [];
  const idx = request.currentStep?.index ?? steps.findIndex((s) => s.status === 'IN_PROGRESS');
  const next = steps[idx + 1];
  if (next) return `It moves to ${next.name}${next.assignee?.name ? ` (${next.assignee.name})` : ''}.`;
  // Inbox rows carry only a summary (no steps): fall back to the step count
  if (!steps.length && request.totalSteps && idx + 1 < request.totalSteps) return `It moves to step ${idx + 2} of ${request.totalSteps}.`;
  return request.type === 'LEAVE' ? `This is the final approval — ${daysLabel(request.days)} will be deducted from ${request.owner?.name?.split(' ')[0] || 'their'}’s balance.` : 'This is the final approval.';
}

/**
 * @param {{ action: string|null, request: object, onClose: () => void, onConfirm: (comment: string) => Promise<any>, onBehalfOf?: string }} props
 */
export function DecisionDialog({ action, request, onClose, onConfirm, onBehalfOf }) {
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setComment(''); setError(''); }, [action]);
  if (!action || !request) return null;
  const copy = DECISION_COPY[action];

  const confirm = async () => {
    if (copy.comment && comment.trim().length < 3) { setError(`A comment is required to ${action === 'REJECT' ? 'reject' : 'send back'} (at least 3 characters)`); return; }
    setBusy(true);
    try {
      await onConfirm(comment.trim());
    } catch (err) {
      if (err?.fieldErrors?.comment) setError(err.fieldErrors.comment);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onClose={busy ? undefined : onClose}
      title={copy.title}
      description={copy.desc || (action === 'APPROVE' ? nextStepText(request) : undefined)}
      icon={copy.icon}
      tone={copy.tone}
      footer={<><Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button><Button variant={copy.variant} onClick={confirm} loading={busy} loadingText={copy.loading}>{copy.button}</Button></>}
    >
      <div className="decision-sum" data-component="DecisionDialog">
        <span className={`mini-row__icon mini-row__icon--${request.type.toLowerCase()}`}><Icon name={REQUEST_TYPE_ICONS[request.type]} size={18} /></span>
        <div style={{ minWidth: 0 }}>
          <p className="decision-sum__title">{requestTitle(request)} <span style={{ color: 'var(--text-tertiary)', fontWeight: 500 }}>{requestRef(request)}</span></p>
          <p className="decision-sum__sub">{request.owner?.name}{request.type !== 'EXPENSE' && request.days ? ` · ${daysLabel(request.days)}` : ''}</p>
        </div>
      </div>
      {onBehalfOf && ['APPROVE', 'REJECT', 'SEND_BACK'].includes(action) && <AlertBanner tone="primary" icon="arrow-right-left">You’re deciding on behalf of {onBehalfOf}. It’s recorded under both names.</AlertBanner>}
      {['APPROVE', 'REJECT', 'SEND_BACK'].includes(action) && (
        <CommentComposer
          value={comment}
          onChange={(v) => { setComment(v); if (error) setError(''); }}
          required={copy.comment}
          error={error}
          label={copy.comment ? 'Comment' : 'Note for the requester'}
          placeholder={action === 'SEND_BACK' ? 'What should they change?' : action === 'REJECT' ? 'Why are you rejecting this?' : 'Optional'}
          quickReplies={action === 'APPROVE' ? ['Enjoy your time off!', 'Approved — thanks for the notice'] : undefined}
          autoFocus
        />
      )}
    </Dialog>
  );
}

export default DecisionDialog;
