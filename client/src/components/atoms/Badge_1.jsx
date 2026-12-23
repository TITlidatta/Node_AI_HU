/**
 * @atomic atom
 * @component Badge · StatusBadge · RoleChip · TypeChip · CountBadge
 * @spec Atoms (page 10): 7 statuses in two sizes (dot + word, never colour alone) · roles, request types & counts
 * @composedOf atoms/Icon
 */
import { Icon } from './Icon_1';
import { cx } from '../../utils/cx_1';
import { STATUS_LABELS, STATUS_TONES, ROLE_LABELS, ROLE_ICONS, REQUEST_TYPE_LABELS, REQUEST_TYPE_LONG, REQUEST_TYPE_ICONS } from '../../utils/constants_1';

/** @param {{ tone?: string, size?: 'sm'|'md', icon?: string, dot?: boolean, square?: boolean }} props */
export function Badge({ tone, size = 'md', icon, dot = false, square = false, className, children, ...rest }) {
  return (
    <span className={cx('badge', tone && `badge--${tone}`, size === 'sm' && 'badge--sm', square && 'badge--square', className)} data-atomic="atom" data-component="Badge" {...rest}>
      {dot && <span className="badge__dot" aria-hidden="true" />}
      {icon && <Icon name={icon} size={size === 'sm' ? 12 : 14} />}
      {children}
    </span>
  );
}

/** @param {{ status: string, size?: 'sm'|'md' }} props */
export function StatusBadge({ status, size = 'md' }) {
  return (
    <Badge tone={STATUS_TONES[status] || 'withdrawn'} size={size} dot data-component="StatusBadge" data-status={status}>
      {STATUS_LABELS[status] || status}
    </Badge>
  );
}

/** @param {{ role: string, size?: 'sm'|'md', withIcon?: boolean }} props */
export function RoleChip({ role, size = 'md', withIcon = true }) {
  if (!role) return null;
  return (
    <Badge tone={`role-${role.toLowerCase()}`} size={size} icon={withIcon ? ROLE_ICONS[role] : undefined} data-component="RoleChip">
      {ROLE_LABELS[role] || role}
    </Badge>
  );
}

/** @param {{ type: string, long?: boolean, size?: 'sm'|'md' }} props */
export function TypeChip({ type, long = false, size = 'md' }) {
  return (
    <Badge tone={`type-${String(type).toLowerCase()}`} size={size} icon={REQUEST_TYPE_ICONS[type]} data-component="TypeChip">
      {(long ? REQUEST_TYPE_LONG : REQUEST_TYPE_LABELS)[type] || type}
    </Badge>
  );
}

/** Red count bubble (inbox, bell); shows 9+ above nine */
export function CountBadge({ count, soft = false, label }) {
  if (!count) return null;
  return (
    <span className={cx('badge', soft ? 'badge--count-soft' : 'badge--count')} aria-label={label} data-component="CountBadge">
      {count > 9 && !soft ? '9+' : count}
    </span>
  );
}

export default Badge;
