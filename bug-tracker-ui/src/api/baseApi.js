import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { getStoredToken } from '../utils/authStorage';
import { handleUnauthorized } from '../utils/axiosInstance';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: `${import.meta.env.VITE_API_URL}/api`,
  prepareHeaders: (headers) => {
    const token = getStoredToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return headers;
  },
});

// Same 401 behaviour as the Axios interceptor: log out and go to /login.
const baseQueryWithAuth = async (args, api, extraOptions) => {
  const result = await rawBaseQuery(args, api, extraOptions);
  if (result.error?.status === 401) handleUnauthorized();
  return result;
};

/**
 * One RTK Query slice; projectsApi, bugsApi, usersApi, tagsApi, profileApi and
 * commentsApi inject their endpoints into it so cache tags can cross-invalidate
 * (e.g. creating a bug refreshes the project's bug stats).
 */
export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithAuth,
  tagTypes: ['Project', 'Bug', 'User', 'Tag', 'Profile', 'Comment'],
  endpoints: () => ({}),
});

/** Drop empty filter values so they are not sent as query params. */
export const cleanParams = (params) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined));
