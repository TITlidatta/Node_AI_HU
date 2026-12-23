/**
 * @layer api
 * @module dashboardApi
 * @spec 4.1 Role-aware dashboard summary (live data)
 */
import { baseApi } from '../../api/baseApi_1';

export const dashboardApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getDashboard: build.query({ query: () => '/dashboard/summary', providesTags: ['Dashboard'] }),
  }),
});

export const { useGetDashboardQuery } = dashboardApi;
