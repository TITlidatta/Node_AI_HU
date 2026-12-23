/**
 * @atomic molecule
 * @component RequestCard · RequestMiniRow · TypeIcon
 * @spec My Requests mobile cards (page 20) and dashboard "Recent requests" rows (page 15):
 *       type icon tile, "Leave · Dec 21–25", #number, status badge, current step / approver, age
 * @composedOf atoms/Icon, atoms/StatusBadge, atoms/Avatar
 */
import { Link } from 'react-router-dom';
import { Icon } from '../atoms/Icon_1';
import { StatusBadge } from '../atoms/Badge_1';
import { Avatar } from '../atoms/Avatar_1';
import { REQUEST_TYPE_ICONS } from '../../utils/constants_1';
import { requestTitle, requestRef, requestKey, daysOrAmount, ageLabel, shortName } from '../../utils/format_1';

export function TypeIcon({ type, size = 18 }) {
  return <span className={`mini-row__icon mini-row__icon--${String(type).toLowerCase()}`} aria-hidden="true"><Icon name={REQUEST_TYPE_ICONS[type]} size={size} /></span>;
}

/** Where the request is now: "With Priya N. · Manager approval" / last comment for sent back */
export function whereNow(r) {
  if (r.status === 'PENDING' && r.currentStep) return `${r.currentStep.approver?.name ? `With ${shortName(r.currentStep.approver.name)}` : 'Waiting'} · Step ${r.currentStep.index + 1} of ${r.totalSteps}`;
  if (r.status === 'SENT_BACK') return 'Needs your changes';
  if (r.status === 'APPROVED') return 'All steps approved';
  if (r.status === 'REJECTED') return 'Closed';
  return '';
}

/** @param {{ request: object, showOwner?: boolean }} props */
export function RequestCard({ request: r, showOwner = false }) {
  return (
    <Link to={`/requests/${requestKey(r)}`} className="rcard" data-atomic="molecule" data-component="RequestCard">
      <div className="rcard__top">
        <span className="row" style={{ gap: 10, minWidth: 0 }}>
          <TypeIcon type={r.type} />
          <span style={{ minWidth: 0 }}>
            <span className="rcard__title">{requestTitle(r)}</span>
            <br />
            <span className="t-small" style={{ color: 'var(--text-tertiary)' }}>{requestRef(r)} · {daysOrAmount(r)}</span>
          </span>
        </span>
        <StatusBadge status={r.status} size="sm" />
      </div>
      {showOwner && r.owner && <div className="rcard__meta"><Avatar name={r.owner.name} size="xs" /> {r.owner.name}</div>}
      <div className="rcard__foot"><span>{whereNow(r)}</span><span>{ageLabel(r.createdAt)} ago</span></div>
    </Link>
  );
}

/** @param {{ request: object, showOwner?: boolean, end?: React.ReactNode }} props */
export function RequestMiniRow({ request: r, showOwner = false, end }) {
  return (
    <Link to={`/requests/${requestKey(r)}`} className="mini-row" data-component="RequestMiniRow">
      <TypeIcon type={r.type} />
      <span className="mini-row__body">
        <span className="mini-row__title" style={{ display: 'block' }}>{showOwner && r.owner ? `${r.owner.name} · ` : ''}{requestTitle(r)}</span>
        <span className="mini-row__sub" style={{ display: 'block' }}>{requestRef(r)} · {whereNow(r) || daysOrAmount(r)}</span>
      </span>
      <span className="mini-row__end">{end || <StatusBadge status={r.status} size="sm" />}</span>
    </Link>
  );
}

export default RequestCard;
