/**
 * @layer service
 * @module tokenStorage (Token helper)
 * @spec 1.2 Token helper: the ONLY place that reads or writes the stored token.
 *
 * API layer → getToken() before every request · login → setToken() · logout / 401 → clearToken().
 * To switch storage (sessionStorage ⇄ memory) change STORAGE below — nothing else.
 */
const KEY = 'approveit.token';

/** sessionStorage survives a refresh but not closing the tab. */
const sessionBackend = {
  get: () => window.sessionStorage.getItem(KEY),
  set: (t) => window.sessionStorage.setItem(KEY, t),
  clear: () => window.sessionStorage.removeItem(KEY),
};

let memoryToken = null;
/** In-memory: most XSS-resistant, but a refresh signs the user out. */
// eslint-disable-next-line no-unused-vars
const memoryBackend = {
  get: () => memoryToken,
  set: (t) => { memoryToken = t; },
  clear: () => { memoryToken = null; },
};

const STORAGE = sessionBackend;

export function getToken() {
  try {
    return STORAGE.get() || null;
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    STORAGE.set(token);
  } catch {
    /* storage unavailable: ignore */
  }
}

export function clearToken() {
  try {
    STORAGE.clear();
  } catch {
    /* storage unavailable: ignore */
  }
}
