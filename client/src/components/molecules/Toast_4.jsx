/**
 * @atomic molecule
 * @component Toast
 * @spec Feedback toasts (page 10/22): success / error / warning / info with icon tile, optional title,
 *       dismiss button; auto-dismiss after 5 s (paused on hover / focus)
 * @composedOf atoms/Icon, atoms/IconButton
 */
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../atoms/Icon_1';
import { IconButton } from '../atoms/Button_1';

const ICONS = { success: 'circle-check', error: 'circle-alert', warning: 'triangle-alert', info: 'info' };

/** @param {{ toast: { id:string, variant:string, message:string, title?:string }, onDismiss: (id:string)=>void, duration?: number }} props */
export function Toast({ toast, onDismiss, duration = 5000 }) {
  const [paused, setPaused] = useState(false);
  const timer = useRef(null);
  useEffect(() => {
    if (paused || !duration) return undefined;
    timer.current = setTimeout(() => onDismiss(toast.id), duration);
    return () => clearTimeout(timer.current);
  }, [paused, duration, toast.id, onDismiss]);
  return (
    <div
      className={`toast toast--${toast.variant}`}
      role={toast.variant === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      data-atomic="molecule"
      data-component="Toast"
    >
      <span className="toast__icon"><Icon name={ICONS[toast.variant] || 'info'} size={16} /></span>
      <div className="toast__body">
        {toast.title && <p className="toast__title">{toast.title}</p>}
        <p className="toast__msg">{toast.message}</p>
      </div>
      <IconButton icon="x" label="Dismiss" variant="ghost" size="sm" onClick={() => onDismiss(toast.id)} />
    </div>
  );
}

export default Toast;
