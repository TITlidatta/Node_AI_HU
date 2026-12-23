/**
 * @layer state
 * @module store
 * @spec 4.3 Centralised Redux Toolkit store (auth, requests, inbox, workflows, delegations, toasts) + RTK Query.
 *       Redux DevTools are enabled in development only.
 */
import { configureStore, combineReducers } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { baseApi } from '../api/baseApi_1';
import { env } from '../config/env_1';
import authReducer from '../features/auth/authSlice_1';
import toastsReducer from '../features/notifications/toastSlice_4';
import requestsReducer from '../features/requests/requestsSlice_4';
import inboxReducer from '../features/inbox/inboxSlice_4';
import workflowsReducer from '../features/workflows/workflowsSlice_4';
import delegationsReducer from '../features/delegations/delegationsSlice_4';
import { bindToastDispatch } from '../services/toastService_4';

export const rootReducer = combineReducers({
  [baseApi.reducerPath]: baseApi.reducer,
  auth: authReducer,
  toasts: toastsReducer,
  requests: requestsReducer,
  inbox: inboxReducer,
  workflows: workflowsReducer,
  delegations: delegationsReducer,
});

/** @param {Partial<RootState>} [preloadedState] */
export function makeStore(preloadedState) {
  const store = configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefault) => getDefault().concat(baseApi.middleware),
    devTools: env.isDev,
  });
  bindToastDispatch(store.dispatch);
  setupListeners(store.dispatch);
  return store;
}

export const store = makeStore();

/** @typedef {ReturnType<typeof rootReducer>} RootState */
/** @typedef {ReturnType<typeof makeStore>['dispatch']} AppDispatch */
