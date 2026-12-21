import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { baseApi } from '../api/baseApi';
import { clearSession, readSession, saveSession } from '../utils/authStorage';
import { setUnauthorizedHandler } from '../utils/axiosInstance';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  // False until the stored session has been read, so guards don't redirect too early.
  const [isReady, setIsReady] = useState(false);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  // Restore the session from localStorage on first load.
  useEffect(() => {
    const session = readSession();
    setToken(session.token);
    setUser(session.user);
    setIsReady(true);
  }, []);

  const login = useCallback((newToken, newUser) => {
    saveSession(newToken, newUser);
    setToken(newToken);
    setUser(newUser);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setToken(null);
    setUser(null);
    // Forget the previous user's cached server data.
    dispatch(baseApi.util.resetApiState());
  }, [dispatch]);

  // Any 401 from Axios or RTK Query logs out and returns to /login.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
      navigate('/login', { replace: true });
    });
    return () => setUnauthorizedHandler(null);
  }, [logout, navigate]);

  const value = useMemo(
    () => ({ user, token, isAuthenticated: Boolean(token && user), isReady, login, logout }),
    [user, token, isReady, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
