/**
 * @atomic organism
 * @component ToastHost
 * @spec 4.4 Toast region: at most three visible (bottom-right; above the tab bar on mobile), polite live region
 * @composedOf molecules/Toast
 */
import { useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks_1';
import { selectVisibleToasts, toastDismissed, TOAST_DURATION_MS } from '../../features/notifications/toastSlice_4';
import { Toast } from '../molecules/Toast_4';

export function ToastHost() {
  const toasts = useAppSelector(selectVisibleToasts);
  const dispatch = useAppDispatch();
  const dismiss = useCallback((id) => dispatch(toastDismissed(id)), [dispatch]);
  return (
    <div className="toasts" aria-live="polite" aria-relevant="additions" data-atomic="organism" data-component="ToastHost">
      {toasts.map((t) => <Toast key={t.id} toast={t} onDismiss={dismiss} duration={TOAST_DURATION_MS} />)}
    </div>
  );
}

export default ToastHost;
