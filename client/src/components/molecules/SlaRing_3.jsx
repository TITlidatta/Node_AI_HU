/**
 * @atomic molecule
 * @component SlaRing
 * @spec Approver view / inbox (pages 26, 31): ring showing time left in the step's SLA —
 *       green > 50 % left, amber ≤ 50 %, red when overdue ("Escalates in 14 min", "Overdue 3 h")
 * @composedOf atoms/Tooltip
 */
import { cx } from '../../utils/cx_1';
import { hoursLabel } from '../../utils/format_1';

/**
 * @param {{ enteredAt?: string, deadline?: string, timeoutMinutes?: number, now?: number, size?: number, showLabel?: boolean }} props
 */
export function SlaRing({ enteredAt, deadline, timeoutMinutes, now = Date.now(), size = 22, showLabel = true }) {
  if (!deadline) return null;
  const end = new Date(deadline).getTime();
  const total = timeoutMinutes ? timeoutMinutes * 60000 : Math.max(1, end - new Date(enteredAt || now).getTime());
  const left = end - now;
  const frac = Math.max(0, Math.min(1, left / total));
  const state = left <= 0 ? 'late' : frac <= 0.5 ? 'warn' : 'ok';
  const r = (size - 4) / 2;
  const c = 2 * Math.PI * r;
  const text = left <= 0 ? `Overdue ${hoursLabel(-left / 3600000)}` : `Escalates in ${hoursLabel(left / 3600000)}`;
  return (
    <span className={cx('sla', state !== 'ok' && `sla--${state}`)} title={text} data-atomic="molecule" data-component="SlaRing" data-state={state}>
      <svg className="sla__ring" width={size} height={size} aria-hidden="true">
        <circle className="sla__track" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="3" />
        <circle className="sla__value" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="3" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - (state === 'late' ? 1 : frac))} />
      </svg>
      {showLabel ? <span>{text}</span> : <span className="sr-only">{text}</span>}
    </span>
  );
}

export default SlaRing;
