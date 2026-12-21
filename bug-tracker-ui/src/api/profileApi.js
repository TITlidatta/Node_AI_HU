import { baseApi } from './baseApi';

export const profileApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // GET /api/profile
    getProfile: build.query({
      query: () => '/profile',
      transformResponse: (res) => res.data.profile,
      providesTags: ['Profile'],
    }),

    // PATCH /api/profile
    updateProfile: build.mutation({
      query: (body) => ({ url: '/profile', method: 'PATCH', body }),
      transformResponse: (res) => res.data.profile,
      invalidatesTags: (result, error) => (error ? [] : ['Profile']),
    }),
  }),
});

export const { useGetProfileQuery, useUpdateProfileMutation } = profileApi;
