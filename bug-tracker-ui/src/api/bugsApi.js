import { baseApi, cleanParams } from './baseApi';

const listTag = (projectId) => ({ type: 'Bug', id: `LIST-${projectId}` });

// Bug changes also change the per-project stats shown on the dashboard.
const projectTags = (projectId) => [
  { type: 'Project', id: projectId },
  { type: 'Project', id: 'LIST' },
];

export const bugsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // GET /api/projects/:id/bugs?status&priority&assignee&search&page&limit
    getBugs: build.query({
      query: ({ id, ...filters }) => ({ url: `/projects/${id}/bugs`, params: cleanParams(filters) }),
      transformResponse: (res) => res.data, // { bugs, pagination }
      providesTags: (result, error, { id }) => [
        listTag(id),
        ...(result?.bugs ?? []).map((bug) => ({ type: 'Bug', id: bug._id })),
      ],
    }),

    // GET /api/projects/:id/bugs/:bugId
    getBug: build.query({
      query: ({ id, bugId }) => `/projects/${id}/bugs/${bugId}`,
      transformResponse: (res) => res.data.bug,
      providesTags: (result, error, { bugId }) => [{ type: 'Bug', id: bugId }],
    }),

    // POST /api/projects/:id/bugs
    createBug: build.mutation({
      query: ({ id, ...body }) => ({ url: `/projects/${id}/bugs`, method: 'POST', body }),
      transformResponse: (res) => res.data.bug,
      invalidatesTags: (result, error, { id }) => (error ? [] : [listTag(id), ...projectTags(id)]),
    }),

    // PATCH /api/projects/:id/bugs/:bugId (bonus)
    updateBug: build.mutation({
      query: ({ id, bugId, ...patch }) => ({ url: `/projects/${id}/bugs/${bugId}`, method: 'PATCH', body: patch }),
      transformResponse: (res) => res.data.bug,
      invalidatesTags: (result, error, { id, bugId }) =>
        error ? [] : [{ type: 'Bug', id: bugId }, listTag(id), ...projectTags(id)],
    }),

    // DELETE /api/projects/:id/bugs/:bugId (admin, bonus)
    deleteBug: build.mutation({
      query: ({ id, bugId }) => ({ url: `/projects/${id}/bugs/${bugId}`, method: 'DELETE' }),
      invalidatesTags: (result, error, { id }) => (error ? [] : [listTag(id), ...projectTags(id)]),
    }),
  }),
});

export const {
  useGetBugsQuery,
  useGetBugQuery,
  useCreateBugMutation,
  useUpdateBugMutation,
  useDeleteBugMutation,
} = bugsApi;
