/**
 * @layer api
 * @module workflowsApi
 * @spec 2.1 WorkflowList (GET), WorkflowBuilder (GET one, POST, PUT with version for optimistic locking)
 */
import { baseApi, cleanParams } from '../../api/baseApi_1';

export const workflowsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getWorkflows: build.query({
      query: (params) => ({ url: '/workflows', params: cleanParams(params) }),
      providesTags: (result) => [{ type: 'Workflow', id: 'LIST' }, ...(result?.items || []).map((w) => ({ type: 'Workflow', id: w.id }))],
    }),
    getWorkflow: build.query({
      query: (id) => `/workflows/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Workflow', id }],
    }),
    /** Live approval path for the request form (any requester) */
    getApprovalPreview: build.query({
      query: (params) => ({ url: '/workflows/preview', params: cleanParams(params) }),
      providesTags: ['Workflow'],
      extraOptions: { silent: true },
    }),
    createWorkflow: build.mutation({
      query: (body) => ({ url: '/workflows', method: 'POST', body }),
      invalidatesTags: [{ type: 'Workflow', id: 'LIST' }, 'Dashboard', 'Audit'],
    }),
    updateWorkflow: build.mutation({
      query: ({ id, ...body }) => ({ url: `/workflows/${id}`, method: 'PUT', body }),
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Workflow', id }, { type: 'Workflow', id: 'LIST' }, 'Audit'],
    }),
  }),
});

export const { useGetWorkflowsQuery, useGetWorkflowQuery, useGetApprovalPreviewQuery, useCreateWorkflowMutation, useUpdateWorkflowMutation } = workflowsApi;
