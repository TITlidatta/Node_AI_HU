/**
 * @layer state
 * @module authActions
 * @spec 1.2 Session actions shared by the API layer and the auth slice (kept separate to avoid import cycles)
 */
import { createAction } from '@reduxjs/toolkit';

/** Dispatched on any 401: the token is gone, the user must sign in again */
export const sessionExpired = createAction('auth/sessionExpired');
/** Dispatched after an explicit logout */
export const loggedOut = createAction('auth/loggedOut');
