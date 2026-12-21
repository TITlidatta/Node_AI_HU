import { baseApi } from './baseApi';

export const projectsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // GET /api/projects
    getProjects: build.query({
      query: () => '/projects',
      transformResponse: (res) => res.data.projects,
      providesTags: (result = []) => [
        { type: 'Project', id: 'LIST' },
        ...result.map((p) => ({ type: 'Project', id: p._id })),
      ],
    }),

    // GET /api/projects/:id
    getProject: build.query({
      query: (id) => `/projects/${id}`,
      transformResponse: (res) => res.data.project,
      providesTags: (result, error, id) => [{ type: 'Project', id }],
    }),

    // POST /api/projects (admin)
    createProject: build.mutation({
      query: (body) => ({ url: '/projects', method: 'POST', body }),
      transformResponse: (res) => res.data.project,
      invalidatesTags: (result, error) => (error ? [] : [{ type: 'Project', id: 'LIST' }]),
    }),

    // POST /api/projects/:id/members (admin, bonus)
    addMember: build.mutation({
      query: ({ id, userId }) => ({ url: `/projects/${id}/members`, method: 'POST', body: { userId } }),
      invalidatesTags: (result, error, { id }) => (error ? [] : [{ type: 'Project', id }, { type: 'Project', id: 'LIST' }]),
    }),

    // DELETE /api/projects/:id/members/:userId (admin, bonus)
    removeMember: build.mutation({
      query: ({ id, userId }) => ({ url: `/projects/${id}/members/${userId}`, method: 'DELETE' }),
      invalidatesTags: (result, error, { id }) => (error ? [] : [{ type: 'Project', id }, { type: 'Project', id: 'LIST' }]),
    }),
  }),
});

export const {
  useGetProjectsQuery,
  useGetProjectQuery,
  useCreateProjectMutation,
  useAddMemberMutation,
  useRemoveMemberMutation,
} = projectsApi;
