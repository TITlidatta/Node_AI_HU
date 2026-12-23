/**
 * @layer config
 * @module env
 * @spec 1.1 Client environment configuration (API base URL per environment)
 */
export const env = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  isDev: import.meta.env.DEV,
};
