/**
 * @layer api
 * @module usersApi
 * @spec 2.3 UserList (paginated), UserEditForm (PUT), LeaveBalanceCard (GET /leave-balance) · 3.3 delegate picker
 */
import { baseApi, cleanParams } from '../../api/baseApi_1';

export const usersApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getUsers: build.query({
      query: (params) => ({ url: '/users', params: cleanParams(params) }),
      providesTags: (result) => [
        { type: 'User', id: 'LIST' },
        ...(result?.items || []).map((u) => ({ type: 'User', id: u.id })),
      ],
    }),
    updateUser: build.mutation({
      query: ({ id, ...body }) => ({ url: `/users/${id}`, method: 'PUT', body }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'User', id }, { type: 'User', id: 'LIST' }, 'Dashboard', 'Audit', 'LeaveBalance', 'Me'],
    }),
    getLeaveBalance: build.query({
      query: () => '/leave-balance',
      providesTags: ['LeaveBalance'],
    }),
  }),
});

export const { useGetUsersQuery, useUpdateUserMutation, useGetLeaveBalanceQuery } = usersApi;
