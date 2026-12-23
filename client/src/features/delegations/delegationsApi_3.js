/**
 * @layer api
 * @module delegationsApi
 * @spec 3.3 DelegationList (GET), DelegationForm (POST), remove (DELETE → 204)
 */
import { baseApi, cleanParams } from '../../api/baseApi_1';

export const delegationsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getDelegations: build.query({
      query: (params) => ({ url: '/delegations', params: cleanParams(params) }),
      providesTags: ['Delegation'],
    }),
    createDelegation: build.mutation({
      query: (body) => ({ url: '/delegations', method: 'POST', body }),
      invalidatesTags: ['Delegation', 'Inbox', 'Dashboard', 'Audit'],
    }),
    deleteDelegation: build.mutation({
      query: (id) => ({ url: `/delegations/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Delegation', 'Inbox', 'Dashboard', 'Audit'],
    }),
  }),
});

export const { useGetDelegationsQuery, useCreateDelegationMutation, useDeleteDelegationMutation } = delegationsApi;
