/**
 * @atomic page-section
 * @component ManagerDashboard
 * @spec Dashboard · Manager (page 16): waiting for you (over 24 h, weekly trend sparkline), average decision
 *       time vs last month, team out this week, delegation status; queue (closest deadline first, SLA rings,
 *       "for Priya" when delegated) and a Mon–Fri "who's out" strip
 * @composedOf molecules/StatCard, molecules/Delta, molecules/RequestMiniRow, molecules/SlaRing, atoms/Card, atoms/Avatar
 */
import { Link } from 'react-router-dom';
import { StatCard, Delta } from '../molecules/StatCard_4';
import { RequestMiniRow } from '../molecules/RequestCard_2';
import { SlaRing } from '../molecules/SlaRing_3';
import { EmptyState } from '../molecules/EmptyState_5';
import { Card } from '../atoms/Card_1';
import { Avatar } from '../atoms/Avatar_1';
import { Badge } from '../atoms/Badge_1';
import { Icon } from '../atoms/Icon_1';
import { cx } from '../../utils/cx_1';
import { hoursLabel, formatDate, firstName, plural } from '../../utils/format_1';
import { iso, todayIso } from '../../utils/dates_2';

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const nums = (s = []) => s.map((v) => v ?? 0);

export function WeekStrip({ days = [] }) {
  return (
    <div className="week-strip" data-component="WeekStrip">
      {days.map((d, i) => (
        <div key={String(d.date)} className={cx('week-strip__day', iso(d.date) === todayIso() && 'is-today')}>
          <span className="week-strip__dow">{DOW[i]}</span>
          <span className="week-strip__num">{new Date(d.date).getUTCDate()}</span>
          <span className="week-strip__who">
            {d.people.length ? d.people.slice(0, 3).map((p) => <Avatar key={p.id} name={p.name} size="xs" away />) : <span className="t-small" style={{ color: 'var(--text-tertiary)' }}>—</span>}
            {d.people.length > 3 && <span className="t-small">+{d.people.length - 3}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}

/** @param {{ data: object }} props */
export function ManagerDashboard({ data }) {
  const { waiting, avgDecision, teamOut, delegation, queue = [] } = data;
  return (
    <div data-component="ManagerDashboard">
      <div className="dash-grid">
        <StatCard label="Waiting for you" value={waiting.count} icon="inbox" tone="pending" to="/inbox" spark={nums(waiting.series)} sparkLabel="New assignments per week" foot={waiting.over24h ? <span className="stat__delta stat__delta--down"><Icon name="clock" size={13} /> {waiting.over24h} over 24 h</span> : <Delta value={waiting.trend} invert>vs last week</Delta>} />
        <StatCard label="Avg. decision time" value={avgDecision.hours === null || avgDecision.hours === undefined ? '—' : hoursLabel(avgDecision.hours).split(' ')[0]} unit={avgDecision.hours === null || avgDecision.hours === undefined ? undefined : hoursLabel(avgDecision.hours).split(' ')[1]} icon="timer" spark={nums(avgDecision.series)} sparkLabel="Average hours per week" foot={<Delta value={avgDecision.changePct} suffix="%" invert>vs last 30 days</Delta>} />
        <StatCard label="Team out this week" value={teamOut.count} unit={teamOut.count === 1 ? 'person' : 'people'} icon="tree-palm" foot="Approved leave, Mon–Fri" />
        <StatCard
          label="Delegation"
          value={delegation ? firstName(delegation.delegate.name) : 'Off'}
          icon="arrow-right-left"
          to="/delegations"
          foot={delegation ? `${delegation.active ? 'Active' : 'Starts'} until ${formatDate(delegation.endDate)}` : 'Going away? Set one up'}
        />
      </div>
      <div className="dash-split">
        <Card title="Your queue" sub="Closest deadline first" actions={<Link to="/inbox" className="t-small" style={{ fontWeight: 600 }}>Open inbox</Link>}>
          {queue.length ? (
            <div className="mini-list">
              {queue.map((r) => (
                <RequestMiniRow key={r.id} request={r} showOwner end={r.viaDelegation ? <Badge tone="primary" size="sm" icon="arrow-right-left">for {firstName(r.currentStep?.approver?.name)}</Badge> : <SlaRing deadline={r.currentStep?.deadline} enteredAt={r.currentStep?.enteredAt} timeoutMinutes={r.currentStep?.timeoutMinutes} showLabel={false} />} />
              ))}
            </div>
          ) : <EmptyState compact icon="circle-check" tone="success" title="You’re all caught up" text="Nothing is waiting for your decision." />}
          {waiting.count > queue.length && <p className="t-small" style={{ marginTop: 10, color: 'var(--text-tertiary)' }}>+ {plural(waiting.count - queue.length, 'more request')} in your inbox</p>}
        </Card>
        <div className="dash-col">
          <Card title="Who’s out this week"><WeekStrip days={teamOut.days} /></Card>
          <Card title="Delegation">
            {delegation ? (
              <div className="row" style={{ gap: 12 }}>
                <Avatar name={delegation.delegate.name} size="lg" />
                <div><p style={{ fontWeight: 700 }}>{delegation.delegate.name}</p><p className="t-small" style={{ color: 'var(--text-tertiary)' }}>{delegation.active ? 'Approving for you' : 'Scheduled'} until {formatDate(delegation.endDate)}</p></div>
              </div>
            ) : (
              <div className="stack" style={{ gap: 10 }}>
                <p className="t-small" style={{ color: 'var(--text-secondary)' }}>Requests wait for you while you’re away. Delegate so nothing stalls.</p>
                <Link to="/delegations" className="btn btn--secondary btn--sm" style={{ alignSelf: 'flex-start' }}><Icon name="arrow-right-left" size={16} /> Delegate approvals</Link>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

export default ManagerDashboard;
