import { baseApi } from './baseApi';

export const usersApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // GET /api/users
    getUsers: build.query({
      query: () => '/users',
      transformResponse: (res) => res.data.users,
      providesTags: [{ type: 'User', id: 'LIST' }],
    }),
  }),
});

export const { useGetUsersQuery } = usersApi;
