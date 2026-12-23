/**
 * @atomic molecule
 * @component AlertBanner
 * @spec Inline alerts (error / info / warning / success): icon + title + text + optional action
 * @composedOf atoms/Icon
 */
import { Icon } from '../atoms/Icon_1';
import { cx } from '../../utils/cx_1';

const ICONS = { error: 'circle-alert', info: 'info', warning: 'triangle-alert', success: 'circle-check', primary: 'sparkles' };

/** @param {{ tone?: 'error'|'info'|'warning'|'success'|'primary', title?: React.ReactNode, icon?: string, action?: React.ReactNode }} props */
export function AlertBanner({ tone = 'info', title, icon, action, className, children }) {
  return (
    <div className={cx('alert', `alert--${tone}`, className)} role={tone === 'error' ? 'alert' : 'status'} data-atomic="molecule" data-component="AlertBanner">
      <Icon name={icon || ICONS[tone]} size={18} />
      <div className="alert__body">
        {title && <p className="alert__title">{title}</p>}
        {children && <div>{children}</div>}
      </div>
      {action}
    </div>
  );
}

export default AlertBanner;
