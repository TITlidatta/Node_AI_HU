/**
 * @layer api
 * @module healthApi
 * @spec 1.1 Health page: server + database status (silent: the page shows the status itself)
 */
import { baseApi } from '../../api/baseApi_1';

export const healthApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getHealth: build.query({ query: () => '/health', extraOptions: { silent: true } }),
  }),
});

export const { useGetHealthQuery } = healthApi;
