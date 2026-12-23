/**
 * @layer state
 * @module toastSlice
 * @spec 4.4 Toast queue: at most MAX_VISIBLE on screen, the rest wait in a queue
 */
import { createSlice, nanoid } from '@reduxjs/toolkit';

export const MAX_VISIBLE = 3;
export const TOAST_DURATION_MS = 5000;

const initialState = { visible: [], queue: [] };

const toastSlice = createSlice({
  name: 'toasts',
  initialState,
  reducers: {
    toastAdded: {
      reducer(state, { payload }) {
        const duplicate = [...state.visible, ...state.queue].some((t) => t.message === payload.message && t.variant === payload.variant);
        if (duplicate) return;
        if (state.visible.length < MAX_VISIBLE) state.visible.push(payload);
        else state.queue.push(payload);
      },
      prepare: ({ variant = 'info', message, title }) => ({ payload: { id: nanoid(), variant, message, title: title || null } }),
    },
    toastDismissed(state, { payload: id }) {
      state.visible = state.visible.filter((t) => t.id !== id);
      state.queue = state.queue.filter((t) => t.id !== id);
      while (state.visible.length < MAX_VISIBLE && state.queue.length) state.visible.push(state.queue.shift());
    },
    toastsCleared: () => initialState,
  },
});

export const { toastAdded, toastDismissed, toastsCleared } = toastSlice.actions;
export const selectVisibleToasts = (state) => state.toasts.visible;
export const selectQueuedCount = (state) => state.toasts.queue.length;
export default toastSlice.reducer;
