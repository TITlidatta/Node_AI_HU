/**
 * @layer state
 * @module authSlice
 * @spec 4.3 Authentication slice (token, role, profile) with rehydration on app load · 1.3 session restore
 *
 * status: 'restoring' (token found, verifying with /auth/me) → 'authenticated' | 'anonymous'
 */
import { createSlice } from '@reduxjs/toolkit';
import { getToken } from '../../services/tokenStorage_1';
import { loggedOut, sessionExpired } from './authActions_1';

export const initialAuthState = () => {
  const token = getToken();
  return { token, user: null, status: token ? 'restoring' : 'anonymous' };
};

const anonymous = { token: null, user: null, status: 'anonymous' };

const authSlice = createSlice({
  name: 'auth',
  initialState: initialAuthState,
  reducers: {
    signedIn(state, { payload }) {
      state.token = payload.token;
      state.user = payload.user;
      state.status = 'authenticated';
    },
    userLoaded(state, { payload }) {
      state.user = payload;
      state.status = 'authenticated';
    },
  },
  extraReducers: (builder) => {
    builder.addCase(loggedOut, () => anonymous).addCase(sessionExpired, () => anonymous);
  },
});

export const { signedIn, userLoaded } = authSlice.actions;

// ── Selectors ─────────────────────────────────────────────
/** @param {import('../../app/store').RootState} state */
export const selectAuth = (state) => state.auth;
/** @param {import('../../app/store').RootState} state */
export const selectCurrentUser = (state) => state.auth.user;
/** @param {import('../../app/store').RootState} state @returns {'EMPLOYEE'|'MANAGER'|'HR'|'ADMIN'|null} */
export const selectRole = (state) => state.auth.user?.role || null;
/** @param {import('../../app/store').RootState} state */
export const selectIsAuthenticated = (state) => state.auth.status === 'authenticated';
/** @param {import('../../app/store').RootState} state */
export const selectAuthStatus = (state) => state.auth.status;
/** @param {import('../../app/store').RootState} state */
export const selectHasManager = (state) => Boolean(state.auth.user?.manager);

export default authSlice.reducer;
