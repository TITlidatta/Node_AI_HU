/**
 * @atomic atom
 * @component Avatar · AvatarStack
 * @spec Atoms (page 10): initials fallback · 6 pastel backgrounds picked from a hash of the name ·
 *       amber dot = on leave · avatar stack for approvers
 */
import { cx } from '../../utils/cx_1';
import { initials } from '../../utils/format_1';

/** Stable 1..6 colour index from a name */
export function avatarColor(name = '') {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = (h * 31 + name.charCodeAt(i)) % 9973;
  return (h % 6) + 1;
}

/** @param {{ name: string, size?: 'xs'|'sm'|'md'|'lg'|'xl', away?: boolean }} props */
export function Avatar({ name = '', size = 'md', away = false, className }) {
  return (
    <span className={cx('avatar', `avatar--c${avatarColor(name)}`, size !== 'md' && `avatar--${size}`, className)} title={name} aria-hidden="true" data-atomic="atom" data-component="Avatar">
      {initials(name)}
      {away && <span className="avatar__away" />}
    </span>
  );
}

/** @param {{ names: string[], max?: number, size?: 'xs'|'sm'|'md' }} props */
export function AvatarStack({ names = [], max = 3, size = 'sm' }) {
  const shown = names.slice(0, max);
  const more = names.length - shown.length;
  return (
    <span className="avatar-stack" aria-label={names.join(', ')} data-component="AvatarStack">
      {shown.map((n) => <Avatar key={n} name={n} size={size} />)}
      {more > 0 && <span className={cx('avatar', 'avatar-stack__more', `avatar--${size}`)}>+{more}</span>}
    </span>
  );
}

export default Avatar;
