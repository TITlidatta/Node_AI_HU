// The single place that knows how the session is stored in localStorage.
const TOKEN_KEY = 'bt_token';
const USER_KEY = 'bt_user';

export const getStoredToken = () => localStorage.getItem(TOKEN_KEY);

export const readSession = () => {
  const token = localStorage.getItem(TOKEN_KEY);
  try {
    const user = JSON.parse(localStorage.getItem(USER_KEY));
    return token && user ? { token, user } : { token: null, user: null };
  } catch {
    return { token: null, user: null };
  }
};

export const saveSession = (token, user) => {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
};

export const clearSession = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};
