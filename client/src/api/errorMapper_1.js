/**
 * @layer api
 * @module errorMapper
 * @spec 1.2 Error mapping: every failure becomes { status, code, message, fieldErrors, data }
 * matching the server's single error structure, so the UI handles errors generically.
 */
const DEFAULT_MESSAGES = {
  400: 'Some of the information is invalid.',
  401: 'Please sign in to continue.',
  403: 'You do not have permission to do that.',
  404: 'We could not find what you were looking for.',
  409: 'This conflicts with the current state. Refresh and try again.',
  500: 'Something went wrong on our side. Please try again.',
};

export function mapApiError(error) {
  if (!error) return null;
  if (typeof error.status === 'number') {
    const data = error.data && typeof error.data === 'object' ? error.data : {};
    return {
      status: error.status,
      code: data.code || `HTTP_${error.status}`,
      message: data.message || DEFAULT_MESSAGES[error.status] || DEFAULT_MESSAGES[500],
      fieldErrors: data.fieldErrors || {},
      data,
    };
  }
  if (error.status === 'FETCH_ERROR') {
    return { status: 0, code: 'NETWORK_ERROR', message: 'Cannot reach the server. Check your connection and try again.', fieldErrors: {}, data: {} };
  }
  if (error.status === 'TIMEOUT_ERROR') {
    return { status: 0, code: 'TIMEOUT', message: 'The server took too long to respond. Please try again.', fieldErrors: {}, data: {} };
  }
  if (error.status === 'PARSING_ERROR') {
    return { status: error.originalStatus || 500, code: 'PARSING_ERROR', message: DEFAULT_MESSAGES[500], fieldErrors: {}, data: {} };
  }
  return { status: 0, code: 'UNKNOWN', message: error.message || DEFAULT_MESSAGES[500], fieldErrors: {}, data: {} };
}

/** Message for display from any thrown/returned error */
export const errorMessage = (error) => (error && error.message) || DEFAULT_MESSAGES[500];
