/**
 * @layer api
 * @module analyticsApi
 * @spec Brownie: Analytics (page 61) — avg approval time per week, rejection rate by type,
 *       approver heatmap, slowest approvers (GET /analytics?weeks=12, HR & Admin)
 */
import { baseApi } from '../../api/baseApi_1';

export const analyticsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAnalytics: build.query({
      query: (weeks = 12) => ({ url: '/analytics', params: { weeks } }),
      providesTags: ['Analytics'],
    }),
  }),
});

export const { useGetAnalyticsQuery } = analyticsApi;
