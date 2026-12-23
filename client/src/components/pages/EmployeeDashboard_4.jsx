/**
 * @atomic page-section
 * @component EmployeeDashboard
 * @spec Dashboard · Employee (page 15): greeting, no-manager banner (or the pending manager request), stat cards
 *       (open requests · leave available · approved this year · next leave), recent requests, latest request's
 *       approval progress, quick-start buttons per type
 * @composedOf molecules/StatCard, molecules/LeaveBalanceMeter, molecules/RequestMiniRow, organisms/ApprovalStepper, atoms/Card
 */
import { Link } from 'react-router-dom';
import { StatCard } from '../molecules/StatCard_4';
import { LeaveBalanceMeter } from '../molecules/LeaveBalanceMeter_2';
import { RequestMiniRow } from '../molecules/RequestCard_2';
import { EmptyState } from '../molecules/EmptyState_5';
import { ApprovalStepper } from '../organisms/ApprovalStepper_3';
import { Card } from '../atoms/Card_1';
import { Button } from '../atoms/Button_1';
import { Badge, StatusBadge } from '../atoms/Badge_1';
import { Icon } from '../atoms/Icon_1';
import { dateRange, daysLabel, requestTitle, requestRef, requestKey, relativeDay } from '../../utils/format_1';

const QUICK = [
  { type: 'leave', label: 'Leave', icon: 'plane' },
  { type: 'wfh', label: 'Work from home', icon: 'house' },
  { type: 'expense', label: 'Expense', icon: 'receipt' },
];

export function NoManagerBanner({ managerRequest, onAsk }) {
  if (managerRequest?.status === 'PENDING') {
    return (
      <div className="no-manager" style={{ background: 'var(--primary-soft)', color: 'var(--primary-text)' }}>
        <span className="no-manager__icon"><Icon name="hourglass" size={22} /></span>
        <div><p className="no-manager__title">Manager request sent</p><p className="no-manager__text">You asked for {managerRequest.requestedManager?.name} {relativeDay(managerRequest.createdAt)}. An admin will decide soon.</p></div>
      </div>
    );
  }
  return (
    <div className="no-manager" role="status">
      <span className="no-manager__icon"><Icon name="user-x" size={22} /></span>
      <div>
        <p className="no-manager__title">You don’t have a reporting manager yet</p>
        <p className="no-manager__text">{managerRequest?.status === 'REJECTED' ? `Your last request was declined${managerRequest.decisionComment ? `: “${managerRequest.decisionComment}”` : ''}. ` : ''}Until one is assigned, manager steps go to HR.</p>
      </div>
      <Button variant="secondary" icon="user-plus" onClick={onAsk}>Ask for a manager</Button>
    </div>
  );
}

/** @param {{ data: object, onAskManager: () => void }} props */
export function EmployeeDashboard({ data, onAskManager }) {
  const { stats, recent = [], latest } = data;
  const leave = stats.leave;
  return (
    <div data-component="EmployeeDashboard">
      {!data.hasManager && <div style={{ marginBottom: 20 }}><NoManagerBanner managerRequest={data.managerRequest} onAsk={onAskManager} /></div>}
      <div className="dash-grid">
        <StatCard label="Open requests" value={stats.openRequests} icon="hourglass" tone="pending" to="/requests?status=PENDING" foot={stats.sentBack ? <span className="stat__delta stat__delta--warn"><Icon name="corner-up-left" size={13} /> {stats.sentBack} need your changes</span> : 'Pending or sent back'} />
        <StatCard label="Leave available" value={leave.available} unit={`/ ${leave.balance} d`} icon="tree-palm" to="/requests/new?type=leave" foot={leave.pending ? `${daysLabel(leave.pending)} pending approval` : `${daysLabel(leave.used)} used this year`} />
        <StatCard label="Approved this year" value={stats.approvedThisYear} icon="circle-check" tone="approved" to="/requests?status=APPROVED" foot={stats.rejectedThisYear ? `${stats.rejectedThisYear} rejected` : 'Nothing rejected'} />
        <StatCard
          label="Next leave"
          value={stats.nextLeave ? dateRange(stats.nextLeave.startDate, stats.nextLeave.endDate) : '—'}
          icon="calendar"
          to={stats.nextLeave ? `/requests/${stats.nextLeave.number || stats.nextLeave.id}` : '/requests/new?type=leave'}
          foot={stats.nextLeave ? <span className="row" style={{ gap: 6 }}>{daysLabel(stats.nextLeave.days)} <StatusBadge status={stats.nextLeave.status} size="sm" /></span> : 'Nothing planned yet'}
          className="stat--text"
        />
      </div>
      <div className="dash-split">
        <div className="dash-col">
          <Card title="Recent requests" actions={<Link to="/requests" className="t-small" style={{ fontWeight: 600 }}>View all</Link>}>
            {recent.length ? <div className="mini-list">{recent.map((r) => <RequestMiniRow key={r.id} request={r} />)}</div> : (
              <EmptyState compact icon="file-text" title="No requests yet" text="Raise your first request — it takes under a minute." actions={<Link className="btn btn--primary btn--sm" to="/requests/new"><Icon name="plus" size={16} /> New request</Link>} />
            )}
          </Card>
          {latest && (
            <Card title={<span className="row" style={{ gap: 8 }}>{requestTitle(latest)} <span style={{ color: 'var(--text-tertiary)', fontWeight: 500 }}>{requestRef(latest)}</span></span>} sub="Latest request" actions={<Link to={`/requests/${requestKey(latest)}`} className="btn btn--ghost btn--sm">Open <Icon name="chevron-right" size={14} /></Link>}>
              <ApprovalStepper request={latest} />
            </Card>
          )}
        </div>
        <div className="dash-col">
          <Card title="Leave balance" sub={`${leave.balance} days left this year`}>
            <LeaveBalanceMeter total={leave.total} used={leave.used} pending={leave.pending} available={leave.available} />
          </Card>
          <Card title="Start a request">
            <div className="stack" style={{ gap: 8 }}>
              {QUICK.map((q) => (
                <Link key={q.type} to={`/requests/new?type=${q.type}`} className="mini-row" style={{ padding: '10px 0' }}>
                  <span className={`mini-row__icon mini-row__icon--${q.type}`}><Icon name={q.icon} size={18} /></span>
                  <span className="mini-row__body"><span className="mini-row__title">{q.label}</span></span>
                  <Icon name="chevron-right" size={16} />
                </Link>
              ))}
            </div>
          </Card>
          {stats.sentBack > 0 && <Badge tone="sent-back" icon="corner-up-left">{stats.sentBack} sent back — check My Requests</Badge>}
        </div>
      </div>
    </div>
  );
}

export default EmployeeDashboard;
