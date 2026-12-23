/**
 * @atomic organism
 * @component ApprovalStepper
 * @spec Request detail (pages 26–29): horizontal stepper (vertical on mobile) — Submitted → each step → Done.
 *       Node states: approved (green check), current (amber, pulsing; SLA ring), rejected (red ×),
 *       sent back (violet ↩), escalated (orange ↗), waiting (grey number). Shows who decided / who's on it,
 *       "on behalf of" for delegated decisions and when.
 * @composedOf atoms/Icon, atoms/Avatar, molecules/SlaRing
 */
import { Icon } from '../atoms/Icon_1';
import { Avatar } from '../atoms/Avatar_1';
import { SlaRing } from '../molecules/SlaRing_3';
import { cx } from '../../utils/cx_1';
import { formatDateTime, firstName } from '../../utils/format_1';

/** Visual state of one step given the request */
export function stepState(step, request) {
  if (step.status === 'APPROVED') return 'approved';
  if (step.status === 'IN_PROGRESS') {
    if (request.status === 'REJECTED' && step.decidedBy) return 'rejected';
    if (request.status === 'SENT_BACK' && step.decidedBy) return 'sent-back';
    if (request.status === 'PENDING') return step.escalated ? 'escalated' : 'current';
    return 'stopped';
  }
  return 'waiting';
}

const NODE_ICON = { approved: 'check', rejected: 'x', 'sent-back': 'corner-up-left', escalated: 'forward', stopped: 'minus' };
const STATE_TEXT = { approved: 'Approved', rejected: 'Rejected', 'sent-back': 'Sent back', current: 'Waiting', escalated: 'Escalated', waiting: 'Not started', stopped: 'Stopped' };

/** @param {{ request: object, now?: number }} props */
export function ApprovalStepper({ request, now = Date.now() }) {
  const steps = request.steps || [];
  const done = request.status === 'APPROVED';
  return (
    <ol className="stepper" aria-label="Approval progress" data-atomic="organism" data-component="ApprovalStepper">
      <li className="stepper__step is-approved">
        <div className="stepper__rail"><span className="stepper__node"><Icon name="send" size={14} /></span><span className="stepper__line" /></div>
        <div className="stepper__body">
          <span className="stepper__name">Submitted</span>
          <span className="stepper__who"><Avatar name={request.owner?.name} size="xs" /> {request.owner?.name}</span>
          <span className="stepper__when">{formatDateTime(request.createdAt)}</span>
        </div>
      </li>
      {steps.map((s, i) => {
        const state = stepState(s, request);
        const person = s.decidedBy || s.assignee;
        return (
          <li key={s.index ?? i} className={cx('stepper__step', `is-${state}`)} aria-current={state === 'current' || state === 'escalated' ? 'step' : undefined}>
            <div className="stepper__rail">
              <span className="stepper__node">{NODE_ICON[state] ? <Icon name={NODE_ICON[state]} size={14} strokeWidth={2.6} /> : i + 1}</span>
              <span className="stepper__line" />
            </div>
            <div className="stepper__body">
              <span className="stepper__name">{s.name}</span>
              {person?.name && (
                <span className="stepper__who">
                  <Avatar name={person.name} size="xs" />
                  {person.name}
                  {s.onBehalfOf && <span> for {firstName(s.onBehalfOf.name)}</span>}
                </span>
              )}
              <span className="stepper__when">
                <span className="sr-only">{STATE_TEXT[state]}. </span>
                {s.decidedAt ? `${STATE_TEXT[state]} · ${formatDateTime(s.decidedAt)}` : state === 'current' || state === 'escalated' ? (
                  request.currentStep ? <SlaRing deadline={request.currentStep.deadline} enteredAt={s.enteredAt} timeoutMinutes={s.timeoutMinutes} now={now} size={16} /> : STATE_TEXT[state]
                ) : STATE_TEXT[state]}
              </span>
              {s.escalated && s.originalAssignee && <span className="stepper__when">Escalated from {s.originalAssignee.name}</span>}
            </div>
          </li>
        );
      })}
      <li className={cx('stepper__step', done && 'is-approved')}>
        <div className="stepper__rail"><span className="stepper__node"><Icon name="circle-check" size={14} /></span></div>
        <div className="stepper__body"><span className="stepper__name">Done</span><span className="stepper__when">{done ? formatDateTime(request.updatedAt) : 'Final approval'}</span></div>
      </li>
    </ol>
  );
}

export default ApprovalStepper;
