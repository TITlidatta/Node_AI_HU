/**
 * @atomic page-section
 * @component OrgDashboard
 * @spec Dashboard · HR & Admin (page 16): requests this month (vs last), pending (over 24 h), average decision
 *       time, escalations — each with a 7-week sparkline; longest waiting requests; requests by type (bars) and
 *       status mix (donut + legend). Admin also gets setup cards: workflows, users, manager requests, no manager.
 * @composedOf molecules/StatCard, molecules/Delta, molecules/RequestMiniRow, atoms/Card, atoms/Badge
 */
import { Link } from 'react-router-dom';
import { StatCard, Delta } from '../molecules/StatCard_4';
import { RequestMiniRow } from '../molecules/RequestCard_2';
import { EmptyState } from '../molecules/EmptyState_5';
import { Card } from '../atoms/Card_1';
import { Badge } from '../atoms/Badge_1';
import { Icon } from '../atoms/Icon_1';
import { REQUEST_TYPE_LABELS, STATUS_LABELS } from '../../utils/constants_1';
import { hoursLabel } from '../../utils/format_1';

const nums = (s = []) => s.map((v) => v ?? 0);
const STATUS_COLORS = { PENDING: 'var(--status-pending-dot)', APPROVED: 'var(--status-approved-dot)', REJECTED: 'var(--status-rejected-dot)', SENT_BACK: 'var(--status-sent-back-dot)', WITHDRAWN: 'var(--status-withdrawn-dot)', CANCELLED: 'var(--status-cancelled-dot)' };
const TYPE_COLORS = { LEAVE: 'var(--chart-1)', WFH: 'var(--chart-2)', EXPENSE: 'var(--chart-3)' };

export function Donut({ data, size = 132, label = 'Total' }) {
  const entries = Object.entries(data).filter(([, v]) => v > 0);
  const total = entries.reduce((a, [, v]) => a + v, 0);
  const r = size / 2 - 12;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg className="donut__svg" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={entries.map(([k, v]) => `${STATUS_LABELS[k] || k} ${v}`).join(', ') || 'No data'}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--gray-100)" strokeWidth="16" />
      {entries.map(([k, v]) => {
        const len = (v / total) * c;
        const el = <circle key={k} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={STATUS_COLORS[k] || TYPE_COLORS[k]} strokeWidth="16" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} transform={`rotate(-90 ${size / 2} ${size / 2})`} />;
        offset += len;
        return el;
      })}
      <text x="50%" y="48%" textAnchor="middle" className="donut__center">{total}</text>
      <text x="50%" y="62%" textAnchor="middle" className="donut__caption">{label}</text>
    </svg>
  );
}

/** @param {{ data: object }} props */
export function OrgDashboard({ data }) {
  const { requests, pending, avgDecision, escalations, byType = {}, statusMix = {}, longestWaiting = [], admin } = data;
  const maxType = Math.max(1, ...Object.values(byType));
  const hasHours = avgDecision.hours !== null && avgDecision.hours !== undefined;
  return (
    <div data-component="OrgDashboard">
      {admin && (
        <div className="dash-grid" style={{ marginBottom: 16 }}>
          <StatCard label="Workflows" value={admin.workflows} unit="/ 3" icon="workflow" to="/admin/workflows" foot={admin.workflows < 3 ? <span className="stat__delta stat__delta--warn">{3 - admin.workflows} type(s) not set up</span> : 'All types configured'} />
          <StatCard label="Users" value={admin.users} icon="users" to="/admin/users" foot="Roles & reporting lines" />
          <StatCard label="Manager requests" value={admin.managerRequests} icon="user-cog" tone={admin.managerRequests ? 'pending' : undefined} to="/admin/manager-requests" foot={admin.managerRequests ? 'Waiting for you' : 'Nothing waiting'} />
          <StatCard label="No manager" value={admin.noManager} icon="user-x" tone={admin.noManager ? 'rejected' : undefined} to="/admin/users?hasManager=false" foot={admin.noManager ? 'Assign reporting lines' : 'Everyone has a manager'} />
        </div>
      )}
      <div className="dash-grid">
        <StatCard label="Requests this month" value={requests.count} icon="file-text" to="/requests/all" spark={nums(requests.series)} sparkLabel="Requests raised per week" foot={<Delta value={requests.changePct} suffix="%">vs last month</Delta>} />
        <StatCard label="Pending" value={pending.count} icon="hourglass" tone="pending" to="/requests/all?status=PENDING" spark={nums(pending.series)} foot={pending.over24h ? <span className="stat__delta stat__delta--down"><Icon name="clock" size={13} /> {pending.over24h} over 24 h</span> : `${pending.newThisWeek} new this week`} />
        <StatCard label="Avg. decision time" value={hasHours ? hoursLabel(avgDecision.hours).split(' ')[0] : '—'} unit={hasHours ? hoursLabel(avgDecision.hours).split(' ')[1] : undefined} icon="timer" spark={nums(avgDecision.series)} foot={<Delta value={avgDecision.changePct} suffix="%" invert>vs last 30 days</Delta>} />
        <StatCard label="Escalations" value={escalations.count} icon="forward" tone="escalated" to="/audit?action=ESCALATE" spark={nums(escalations.series)} foot={<Delta value={escalations.change} invert>vs last month</Delta>} />
      </div>
      <div className="dash-split">
        <Card title="Longest waiting" sub="Pending requests stuck the longest" actions={<Link to="/requests/all?status=PENDING" className="t-small" style={{ fontWeight: 600 }}>All pending</Link>}>
          {longestWaiting.length ? <div className="mini-list">{longestWaiting.map((r) => <RequestMiniRow key={r.id} request={r} showOwner end={<Badge tone={r.waitingHours > 24 ? 'danger' : 'warning'} size="sm" icon="clock">{hoursLabel(r.waitingHours)}</Badge>} />)}</div> : <EmptyState compact icon="circle-check" tone="success" title="Nothing is waiting" text="Every request has been decided." />}
        </Card>
        <div className="dash-col">
          <Card title="By type" sub="This month">
            <div className="hbars">
              {Object.entries(byType).map(([t, n]) => (
                <div className="hbar" key={t}>
                  <span>{REQUEST_TYPE_LABELS[t]}</span>
                  <span className="hbar__track"><span className="hbar__fill" style={{ width: `${(n / maxType) * 100}%`, background: TYPE_COLORS[t] }} /></span>
                  <span className="hbar__value">{n}</span>
                </div>
              ))}
            </div>
          </Card>
          <Card title="Status mix" sub="This month">
            <div className="donut">
              <Donut data={statusMix} label="Requests" />
              <div className="legend" style={{ flexDirection: 'column', marginTop: 0 }}>
                {Object.entries(statusMix).filter(([, v]) => v > 0).map(([k, v]) => <span key={k}><i style={{ background: STATUS_COLORS[k] }} /> {STATUS_LABELS[k]} <b>{v}</b></span>)}
                {!Object.values(statusMix).some(Boolean) && <span>No requests this month</span>}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default OrgDashboard;
