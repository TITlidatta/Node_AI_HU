/**
 * @layer service
 * @module toastService (ToastService)
 * @spec 4.4 ToastService with success, error, warning and info methods
 *
 * Callable from anywhere (including the API layer, outside React). The store binds its
 * dispatch once at startup, which avoids a circular import between the store and the API.
 */
import { toastAdded } from '../features/notifications/toastSlice_4';

let dispatchRef = null;

export function bindToastDispatch(dispatch) {
  dispatchRef = dispatch;
}

function push(variant, message, options = {}) {
  if (!dispatchRef || !message) return;
  dispatchRef(toastAdded({ variant, message, title: options.title }));
}

export const toastService = {
  success: (message, options) => push('success', message, options),
  error: (message, options) => push('error', message, options),
  warning: (message, options) => push('warning', message, options),
  info: (message, options) => push('info', message, options),
};
