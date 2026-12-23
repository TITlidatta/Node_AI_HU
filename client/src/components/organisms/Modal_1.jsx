/**
 * @atomic organism
 * @component Dialog · ConfirmDialog · Sheet · Drawer
 * @spec Dialogs (pages 27–30, 39): centered dialog on desktop, bottom sheet on mobile, 420 px side drawer.
 *       Accessibility (page 62): focus moves into the dialog, Tab is trapped, Esc closes, focus returns to the
 *       trigger, background is inert to screen readers (aria-modal). Scrim click closes unless `persistent`.
 * @composedOf atoms/IconButton, atoms/Button, atoms/Icon
 */
import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { IconButton, Button } from '../atoms/Button_1';
import { Icon } from '../atoms/Icon_1';
import { cx } from '../../utils/cx_1';
import { useMediaQuery, BREAKPOINTS } from '../../hooks/useMediaQuery_5';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Focus trap + Esc + restore focus + body scroll lock */
export function useOverlay(open, onClose, ref, persistent = false) {
  // Latest values, so a dialog that becomes busy/persistent while open is honoured
  const latest = useRef({ onClose, persistent });
  latest.current = { onClose, persistent };
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const node = ref.current;
    const first = node?.querySelector('[autofocus]') || node?.querySelector(FOCUSABLE) || node;
    first?.focus?.();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape' && !latest.current.persistent) { e.stopPropagation(); latest.current.onClose?.(); }
      if (e.key !== 'Tab' || !node) return;
      const items = [...node.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) return;
      const [a, z] = [items[0], items[items.length - 1]];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.body.style.overflow = overflow;
      if (previous && previous.focus) previous.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
}

function Portal({ children }) {
  return createPortal(children, document.body);
}

/**
 * @param {{ open: boolean, onClose: () => void, title: React.ReactNode, description?: React.ReactNode, icon?: string,
 *   tone?: string, footer?: React.ReactNode, size?: 'sm'|'md'|'wide', persistent?: boolean, center?: boolean,
 *   sheetOnMobile?: boolean, children?: React.ReactNode }} props
 */
export function Dialog({ open, onClose, title, description, icon, tone = 'primary', footer, size = 'md', persistent = false, center = false, sheetOnMobile = true, children, className }) {
  const ref = useRef(null);
  const id = useId().replace(/:/g, '');
  const mobile = useMediaQuery(BREAKPOINTS.mobile);
  useOverlay(open, onClose, ref, persistent);
  if (!open) return null;
  const asSheet = mobile && sheetOnMobile;
  return (
    <Portal>
      <div className={cx('scrim', asSheet && 'scrim--sheet')} onMouseDown={(e) => { if (e.target === e.currentTarget && !persistent) onClose?.(); }} data-atomic="organism" data-component="Dialog">
        <div
          ref={ref}
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${id}-title`}
          aria-describedby={description ? `${id}-desc` : undefined}
          tabIndex={-1}
          className={cx(asSheet ? 'sheet' : 'dialog', !asSheet && size !== 'md' && `dialog--${size}`, center && 'dialog--center', className)}
        >
          {asSheet && <div className="sheet__grab" aria-hidden="true" />}
          <div className="dialog__head" style={center ? { flexDirection: 'column', alignItems: 'center' } : undefined}>
            {icon && <span className={cx('dialog__icon', `dialog__icon--${tone}`)}><Icon name={icon} size={20} /></span>}
            <div style={{ minWidth: 0, flex: 1 }}>
              <h2 className="dialog__title" id={`${id}-title`}>{title}</h2>
              {description && <p className="dialog__desc" id={`${id}-desc`}>{description}</p>}
            </div>
            {!center && !persistent && <IconButton icon="x" label="Close" variant="ghost" size="sm" className="dialog__close" onClick={onClose} />}
          </div>
          {children && <div className="dialog__body">{children}</div>}
          {footer && <div className="dialog__foot" style={asSheet ? { flexDirection: 'column-reverse', alignItems: 'stretch' } : undefined}>{footer}</div>}
        </div>
      </div>
    </Portal>
  );
}

/**
 * @param {{ open: boolean, onClose: () => void, onConfirm: () => void, title: string, description?: React.ReactNode,
 *   confirmLabel?: string, cancelLabel?: string, variant?: 'primary'|'danger'|'success', icon?: string, tone?: string, loading?: boolean, children?: React.ReactNode }} props
 */
export function ConfirmDialog({ open, onClose, onConfirm, title, description, confirmLabel = 'Confirm', cancelLabel = 'Cancel', variant = 'primary', icon, tone, loading = false, disabled = false, children }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      icon={icon}
      tone={tone || (variant === 'danger' ? 'rejected' : variant === 'success' ? 'approved' : 'primary')}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>{cancelLabel}</Button>
          <Button variant={variant} onClick={onConfirm} loading={loading} disabled={disabled}>{confirmLabel}</Button>
        </>
      }
    >
      {children}
    </Dialog>
  );
}

/** Right-hand 420 px drawer (Edit user) — full screen sheet on mobile */
export function Drawer({ open, onClose, title, footer, children }) {
  const ref = useRef(null);
  const id = useId().replace(/:/g, '');
  useOverlay(open, onClose, ref);
  if (!open) return null;
  return (
    <Portal>
      <div className="scrim scrim--drawer" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }} data-atomic="organism" data-component="Drawer">
        <aside ref={ref} className="drawer" role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} tabIndex={-1}>
          <header className="drawer__head">
            <h2 className="drawer__title" id={`${id}-title`}>{title}</h2>
            <IconButton icon="x" label="Close" variant="ghost" size="sm" onClick={onClose} />
          </header>
          <div className="drawer__body">{children}</div>
          {footer && <footer className="drawer__foot">{footer}</footer>}
        </aside>
      </div>
    </Portal>
  );
}

/** Left nav drawer (tablet hamburger / mobile "More") */
export function SideSheet({ open, onClose, label, children }) {
  const ref = useRef(null);
  useOverlay(open, onClose, ref);
  if (!open) return null;
  return (
    <Portal>
      <div className="scrim scrim--left" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
        <aside ref={ref} className="navdrawer" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>{children}</aside>
      </div>
    </Portal>
  );
}

export default Dialog;
