/**
 * @layer api
 * @module authApi
 * @spec 1.3 register / login / logout / me (session restoration) · 5.4 async email availability check
 * Token writes go through the token helper only.
 */
import { baseApi } from '../../api/baseApi_1';
import { setToken, clearToken } from '../../services/tokenStorage_1';
import { signedIn, userLoaded } from './authSlice_1';
import { loggedOut, sessionExpired } from './authActions_1';

export const authApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    register: build.mutation({
      query: (body) => ({ url: '/auth/register', method: 'POST', body }),
    }),
    login: build.mutation({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          setToken(data.token);
          dispatch(signedIn(data));
        } catch {
          /* error already toasted by the base query */
        }
      },
    }),
    logout: build.mutation({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
      extraOptions: { silent: true },
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } catch {
          /* sign out locally even if the server call fails */
        } finally {
          clearToken();
          dispatch(loggedOut());
          dispatch(baseApi.util.resetApiState());
        }
      },
    }),
    me: build.query({
      query: () => '/auth/me',
      providesTags: ['Me'],
      extraOptions: { silent: true },
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(userLoaded(data));
        } catch {
          clearToken();
          dispatch(sessionExpired());
        }
      },
    }),
    checkEmail: build.query({
      query: (email) => ({ url: '/auth/email-available', params: { email } }),
      extraOptions: { silent: true },
    }),
  }),
});

export const { useRegisterMutation, useLoginMutation, useLogoutMutation, useMeQuery, useLazyCheckEmailQuery } = authApi;
