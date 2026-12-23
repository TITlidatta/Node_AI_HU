/**
 * @atomic organism
 * @component AuditTimeline
 * @spec Request detail "Activity" (pages 26–29): chronological, immutable history — tone node per action,
 *       "Priya Nair approved · Manager approval", "on behalf of", system escalations, comment bubbles,
 *       status transition chips; All / Decisions toggle
 * @composedOf atoms/Icon, atoms/StatusBadge, atoms/Badge, molecules/PillToggle
 */
import { useState } from 'react';
import { Icon } from '../atoms/Icon_1';
import { StatusBadge, Badge } from '../atoms/Badge_1';
import { PillToggle } from '../molecules/Tabs_3';
import { cx } from '../../utils/cx_1';
import { ACTION_META, DECISION_ACTIONS } from '../../utils/constants_1';
import { formatDotTime } from '../../utils/format_1';

/** Sentence for one audit entry */
export function describeEntry(e) {
  const meta = ACTION_META[e.action] || { verb: e.action.toLowerCase() };
  const who = e.isSystem ? 'System' : e.actor?.name || 'Someone';
  const step = e.details?.step ? ` · ${e.details.step}` : '';
  if (e.action === 'ESCALATE') {
    const from = e.details?.from?.name ? ` from ${e.details.from.name}` : '';
    const to = e.details?.to?.name ? ` to ${e.details.to.name}` : '';
    return { who, rest: `escalated the request${from}${to} — SLA passed` };
  }
  if (e.action === 'CREATED') return { who, rest: `raised the request${e.details?.step ? ` → ${e.details.step}` : ''}` };
  if (e.action === 'CANCEL' && e.details?.leaveRestored) return { who, rest: `cancelled the leave · ${e.details.leaveRestored} days restored` };
  return { who, rest: `${meta.verb}${['APPROVE', 'REJECT', 'SEND_BACK'].includes(e.action) ? step : ''}` };
}

/** @param {{ entries: object[], withToggle?: boolean }} props */
export function AuditTimeline({ entries = [], withToggle = true }) {
  const [filter, setFilter] = useState('all');
  const shown = filter === 'all' ? entries : entries.filter((e) => DECISION_ACTIONS.includes(e.action));
  return (
    <div data-atomic="organism" data-component="AuditTimeline">
      {withToggle && (
        <div className="row-between" style={{ marginBottom: 14 }}>
          <span className="t-small" style={{ color: 'var(--text-tertiary)' }}>{entries.length} events · newest last</span>
          <PillToggle label="Filter activity" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'decisions', label: 'Decisions' }]} />
        </div>
      )}
      <ol className="timeline">
        {shown.map((e) => {
          const meta = ACTION_META[e.action] || { icon: 'activity', tone: 'neutral' };
          const { who, rest } = describeEntry(e);
          return (
            <li key={e.id} className={cx('timeline__item', `timeline__item--${meta.tone}`)}>
              <span className="timeline__node"><Icon name={meta.icon} size={15} /></span>
              <div>
                <div className="timeline__head">
                  <p className="timeline__text"><strong>{who}</strong> {rest}{e.onBehalfOf && <> <span style={{ color: 'var(--text-secondary)' }}>on behalf of {e.onBehalfOf.name}</span></>}</p>
                  <time className="timeline__time" dateTime={e.createdAt}>{formatDotTime(e.createdAt)}</time>
                </div>
                {e.comment && <p className="timeline__comment">{e.comment}</p>}
                {(e.toStatus && e.fromStatus !== e.toStatus) || e.details?.leaveDeducted ? (
                  <div className="timeline__tag">
                    {e.toStatus && e.fromStatus !== e.toStatus && <StatusBadge status={e.toStatus} size="sm" />}
                    {e.details?.nextStep && <Badge tone="outline" size="sm" icon="arrow-right">{e.details.nextStep}</Badge>}
                    {e.details?.leaveDeducted ? <Badge tone="outline" size="sm">−{e.details.leaveDeducted} leave days</Badge> : null}
                  </div>
                ) : e.details?.nextStep ? <div className="timeline__tag"><Badge tone="outline" size="sm" icon="arrow-right">{e.details.nextStep}</Badge></div> : null}
              </div>
            </li>
          );
        })}
        {!shown.length && <li className="t-small" style={{ color: 'var(--text-tertiary)' }}>No decisions yet.</li>}
      </ol>
    </div>
  );
}

export default AuditTimeline;
