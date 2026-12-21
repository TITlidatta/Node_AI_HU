import { baseApi } from './baseApi';

export const tagsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // GET /api/tags (bonus)
    getTags: build.query({
      query: () => '/tags',
      transformResponse: (res) => res.data.tags,
      providesTags: [{ type: 'Tag', id: 'LIST' }],
    }),
  }),
});

export const { useGetTagsQuery } = tagsApi;
