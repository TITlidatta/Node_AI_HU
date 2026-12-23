/**
 * @layer api
 * @module auditApi
 * @spec 4.2 AuditExplorer: system-wide audit records (HR / Admin)
 */
import { baseApi, cleanParams } from '../../api/baseApi_1';

export const auditApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAudit: build.query({
      query: (params) => ({ url: '/audit', params: cleanParams(params) }),
      providesTags: ['Audit'],
    }),
  }),
});

export const { useGetAuditQuery } = auditApi;
