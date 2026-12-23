/**
 * @layer api
 * @module requestsApi
 * @spec 2.2 raise / My Requests / withdraw · 3.1 actions, edit & resubmit, cancel · 3.2 inbox, detail, history · 4.2 all requests
 *       2.4 Every mutation invalidates the lists it affects, so they refresh without a reload.
 */
import { baseApi, cleanParams } from '../../api/baseApi_1';

/** Tags every lifecycle change touches */
const afterChange = (id) => [
  { type: 'Request', id },
  { type: 'Request', id: 'LIST' },
  { type: 'History', id },
  'Inbox',
  'Dashboard',
  'Notification',
  'LeaveBalance',
  'Audit',
];

export const requestsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getMyRequests: build.query({
      query: (params) => ({ url: '/requests', params: cleanParams(params) }),
      providesTags: (result) => [{ type: 'Request', id: 'LIST' }, ...(result?.items || []).map((r) => ({ type: 'Request', id: r.id }))],
    }),
    getInbox: build.query({
      query: (params) => ({ url: '/requests/inbox', params: cleanParams(params) }),
      providesTags: ['Inbox'],
    }),
    getAllRequests: build.query({
      query: (params) => ({ url: '/requests/all', params: cleanParams(params) }),
      providesTags: [{ type: 'Request', id: 'LIST' }],
    }),
    getRequest: build.query({
      query: (id) => `/requests/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Request', id }],
    }),
    getRequestHistory: build.query({
      query: (id) => `/requests/${id}/history`,
      transformResponse: (res) => res.items,
      providesTags: (_r, _e, id) => [{ type: 'History', id }],
    }),
    raiseRequest: build.mutation({
      query: (body) => ({ url: '/requests', method: 'POST', body }),
      invalidatesTags: [{ type: 'Request', id: 'LIST' }, 'Dashboard', 'Inbox'],
    }),
    updateRequest: build.mutation({
      query: ({ id, ...body }) => ({ url: `/requests/${id}`, method: 'PUT', body }),
      invalidatesTags: (_r, _e, { id }) => afterChange(id),
    }),
    withdrawRequest: build.mutation({
      query: ({ id, version }) => ({ url: `/requests/${id}/withdraw`, method: 'POST', body: { version } }),
      invalidatesTags: (_r, _e, { id }) => afterChange(id),
    }),
    cancelRequest: build.mutation({
      query: ({ id, version }) => ({ url: `/requests/${id}/cancel`, method: 'POST', body: { version } }),
      invalidatesTags: (_r, _e, { id }) => afterChange(id),
    }),
    actOnRequest: build.mutation({
      query: ({ id, ...body }) => ({ url: `/requests/${id}/actions`, method: 'POST', body }),
      // 409 (someone else acted first) is shown inline as a ConflictNotice, not as a toast
      extraOptions: { silentStatuses: [409] },
      invalidatesTags: (_r, _e, { id }) => afterChange(id),
    }),
  }),
});

export const {
  useGetMyRequestsQuery,
  useGetInboxQuery,
  useGetAllRequestsQuery,
  useGetRequestQuery,
  useGetRequestHistoryQuery,
  useRaiseRequestMutation,
  useUpdateRequestMutation,
  useWithdrawRequestMutation,
  useCancelRequestMutation,
  useActOnRequestMutation,
} = requestsApi;
