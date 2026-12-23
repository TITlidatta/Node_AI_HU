/**
 * @atomic atom
 * @component Button · IconButton
 * @spec Atoms (page 09): Primary / Secondary / Ghost / Danger / Success × default, hover, focus, loading,
 *       disabled · sizes Large / Medium / Small · icon buttons. Pastel primary fills use dark ink.
 * @composedOf atoms/Icon, atoms/Spinner
 */
import { forwardRef } from 'react';
import { Icon } from './Icon_1';
import { Spinner } from './Spinner_1';
import { cx } from '../../utils/cx_1';

/**
 * @param {{ variant?: 'primary'|'secondary'|'ghost'|'danger'|'success', size?: 'sm'|'md'|'lg', icon?: string,
 *   iconRight?: string, loading?: boolean, loadingText?: string, block?: boolean, type?: string }} props
 */
export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', icon, iconRight, loading = false, loadingText = 'Saving', block = false, className, children, disabled, type = 'button', ...rest },
  ref
) {
  const iconSize = size === 'sm' ? 16 : 18;
  return (
    <button
      ref={ref}
      type={type}
      className={cx('btn', `btn--${variant}`, size !== 'md' && `btn--${size}`, block && 'btn--block', loading && 'is-loading', className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      data-atomic="atom"
      data-component="Button"
      {...rest}
    >
      {loading ? <Spinner size={iconSize} /> : icon && <Icon name={icon} size={iconSize} />}
      {loading ? loadingText : children}
      {!loading && iconRight && <Icon name={iconRight} size={iconSize} />}
    </button>
  );
});

/** Square icon-only button; `label` is required for the accessible name. */
export const IconButton = forwardRef(function IconButton({ icon, label, variant = 'secondary', size = 'md', className, badge, ...rest }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      className={cx('btn', `btn--${variant}`, 'btn--icon', size !== 'md' && `btn--${size}`, className)}
      aria-label={label}
      title={label}
      data-atomic="atom"
      data-component="IconButton"
      {...rest}
    >
      <Icon name={icon} size={size === 'sm' ? 16 : 18} />
      {badge}
    </button>
  );
});

export default Button;
