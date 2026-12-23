/**
 * @atomic molecule
 * @component StatCard · Sparkline · Delta
 * @spec Dashboards (pages 15–16): label + icon tile, big tabular number, delta chip (↑ green / ↓ red / amber),
 *       optional 7-point sparkline; whole card is a link into the filtered list
 * @composedOf atoms/Icon
 */
import { Link } from 'react-router-dom';
import { Icon } from '../atoms/Icon_1';
import { cx } from '../../utils/cx_1';

/** @param {{ data: number[], width?: number, height?: number, label?: string }} props */
export function Sparkline({ data = [], width = 96, height = 28, label }) {
  if (!data.length) return null;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const span = max - min || 1;
  const step = data.length > 1 ? width / (data.length - 1) : width;
  const pts = data.map((v, i) => [i * step, height - 2 - ((v - min) / span) * (height - 4)]);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];
  return (
    <svg className="sparkline" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label || `Trend: ${data.join(', ')}`} data-component="Sparkline">
      <path className="sparkline__area" d={`${line} L${width},${height} L0,${height} Z`} />
      <path className="sparkline__line" d={line} />
      <circle className="sparkline__dot" cx={last[0]} cy={last[1]} r="2.5" />
    </svg>
  );
}

/** @param {{ value: number|null, suffix?: string, invert?: boolean, tone?: 'up'|'down'|'warn' }} props */
export function Delta({ value, suffix = '', invert = false, tone, children }) {
  if (value === null || value === undefined) return children ? <span className="stat__delta">{children}</span> : null;
  const up = value > 0;
  const good = invert ? !up : up;
  const t = tone || (value === 0 ? undefined : good ? 'up' : 'down');
  return (
    <span className={cx('stat__delta', t && `stat__delta--${t}`)}>
      {value !== 0 && <Icon name={up ? 'trending-up' : 'trending-down'} size={14} />}
      {value > 0 ? '+' : ''}{value}{suffix}
      {children && <span style={{ fontWeight: 500, color: 'var(--text-tertiary)', marginLeft: 4 }}>{children}</span>}
    </span>
  );
}

/**
 * @param {{ label: string, value: React.ReactNode, unit?: string, icon?: string, tone?: string, to?: string,
 *   foot?: React.ReactNode, spark?: number[], sparkLabel?: string }} props
 */
export function StatCard({ label, value, unit, icon, tone, to, foot, spark, sparkLabel, className }) {
  const Tag = to ? Link : 'div';
  return (
    <Tag className={cx('stat', className)} {...(to ? { to } : {})} data-atomic="molecule" data-component="StatCard">
      <div className="stat__top">
        <span className="stat__label">{label}</span>
        {icon && <span className={cx('stat__icon', tone && `stat__icon--${tone}`)}><Icon name={icon} size={17} /></span>}
      </div>
      <div className="stat__value">{value}{unit && <span className="stat__unit">{unit}</span>}</div>
      {(foot || spark) && (
        <div className="stat__foot">
          <span>{foot}</span>
          {spark && <Sparkline data={spark} label={sparkLabel} />}
        </div>
      )}
    </Tag>
  );
}

export default StatCard;
