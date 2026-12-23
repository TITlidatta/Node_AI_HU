/**
 * @layer hook
 * @module useSessionRestore
 * @spec 1.3 / 4.3 Session restoration on page load: a stored token is verified with /auth/me
 */
import { useAppSelector } from '../app/hooks_1';
import { selectAuthStatus } from '../features/auth/authSlice_1';
import { useMeQuery } from '../features/auth/authApi_1';

export function useSessionRestore() {
  const status = useAppSelector(selectAuthStatus);
  useMeQuery(undefined, { skip: status !== 'restoring' });
  return status;
}
