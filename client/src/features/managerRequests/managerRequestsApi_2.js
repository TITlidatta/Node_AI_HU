/**
 * @layer api
 * @module managerRequestsApi
 * @spec 2.3 ManagerRequestForm (POST) and ManagerRequestList (GET, decision)
 */
import { baseApi, cleanParams } from '../../api/baseApi_1';

export const managerRequestsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getManagerRequests: build.query({
      query: (params) => ({ url: '/manager-change-requests', params: cleanParams(params) }),
      providesTags: ['ManagerRequest'],
    }),
    createManagerRequest: build.mutation({
      query: (body) => ({ url: '/manager-change-requests', method: 'POST', body }),
      invalidatesTags: ['ManagerRequest', 'Dashboard'],
    }),
    decideManagerRequest: build.mutation({
      query: ({ id, ...body }) => ({ url: `/manager-change-requests/${id}/decision`, method: 'POST', body }),
      invalidatesTags: ['ManagerRequest', 'User', 'Dashboard', 'Audit', 'Notification'],
    }),
  }),
});

export const { useGetManagerRequestsQuery, useCreateManagerRequestMutation, useDecideManagerRequestMutation } = managerRequestsApi;
