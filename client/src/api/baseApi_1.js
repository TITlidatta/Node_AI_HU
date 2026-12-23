/**
 * @layer api
 * @module baseApi
 * @spec 1.2 Centralised API layer (RTK Query base query): token attachment + error mapping + 401 handling
 *       2.4 Tag-based cache invalidation · 4.4 API errors raise a toast automatically
 *
 * Feature APIs extend this with baseApi.injectEndpoints(), so there is one cache and one error path.
 * Per-endpoint `extraOptions: { silent: true }` suppresses the automatic toast (e.g. health polling).
 */
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { env } from '../config/env_1';
import { getToken, clearToken } from '../services/tokenStorage_1';
import { toastService } from '../services/toastService_4';
import { mapApiError } from './errorMapper_1';
import { sessionExpired } from '../features/auth/authActions_1';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: env.apiBaseUrl,
  prepareHeaders: (headers) => {
    const token = getToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return headers;
  },
});

export async function baseQueryWithErrorHandling(args, api, extraOptions = {}) {
  const result = await rawBaseQuery(args, api, extraOptions);
  if (!result.error) return result;

  const error = mapApiError(result.error);
  if (error.status === 401 && api.endpoint !== 'login') {
    clearToken();
    api.dispatch(sessionExpired());
  }
  if (!extraOptions.silent && !(extraOptions.silentStatuses || []).includes(error.status)) toastService.error(error.message);
  return { error, meta: result.meta };
}

export const TAGS = [
  'Me',
  'User',
  'LeaveBalance',
  'ManagerRequest',
  'Workflow',
  'Request',
  'Inbox',
  'History',
  'Delegation',
  'Notification',
  'Dashboard',
  'Audit',
  'Analytics',
];

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithErrorHandling,
  tagTypes: TAGS,
  refetchOnReconnect: true,
  endpoints: () => ({}),
});

/** Removes empty values so they are not sent as query params */
export function cleanParams(params = {}) {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined));
}
