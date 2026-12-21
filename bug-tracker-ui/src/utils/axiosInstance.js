import axios from 'axios';
import { getStoredToken } from './authStorage';

export const API_URL = import.meta.env.VITE_API_URL;
if (!API_URL) {
  console.error('VITE_API_URL is not set. Copy .env.example to .env.');
}

const axiosInstance = axios.create({
  baseURL: `${API_URL}/api`,
  headers: { 'Content-Type': 'application/json' },
});

// AuthProvider registers what to do on a 401 (logout + redirect to /login).
let unauthorizedHandler = null;
export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};
export const handleUnauthorized = () => unauthorizedHandler?.();

axiosInstance.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    // A 401 from login itself just means bad credentials — let the form show it.
    const isAuthCall = error.config?.url?.startsWith('/auth/');
    if (error.response?.status === 401 && !isAuthCall) handleUnauthorized();
    return Promise.reject(error);
  }
);

/** Best human-readable message from an Axios or RTK Query error. */
export const getErrorMessage = (error, fallback = 'Something went wrong') =>
  error?.response?.data?.message || // Axios
  error?.data?.message || // RTK Query
  (error?.status === 'FETCH_ERROR' || error?.code === 'ERR_NETWORK'
    ? 'Cannot reach the server. Is the API running?'
    : null) ||
  error?.error ||
  error?.message ||
  fallback;

/** Field errors from a 400 validation response, as { field: message }. */
export const getFieldErrors = (error) => {
  const list = error?.response?.data?.errors || error?.data?.errors || [];
  return list.reduce((acc, { field, message }) => ({ ...acc, [field]: message }), {});
};

export default axiosInstance;
