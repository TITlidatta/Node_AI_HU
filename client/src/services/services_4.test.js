import { getToken, setToken, clearToken } from './tokenStorage_1';
import { toastService, bindToastDispatch } from './toastService_4';
import toastReducer, { toastAdded, toastDismissed, toastsCleared, MAX_VISIBLE, selectVisibleToasts, selectQueuedCount } from '../features/notifications/toastSlice_4';
import { mapApiError, errorMessage } from '../api/errorMapper_1';
import { cleanParams } from '../api/baseApi_1';

describe('token helper (1.2)', () => {
  it('is the single place that stores the token', () => {
    expect(getToken()).toBeNull();
    setToken('abc');
    expect(getToken()).toBe('abc');
    expect(window.sessionStorage.getItem('approveit.token')).toBe('abc');
    clearToken();
    expect(getToken()).toBeNull();
  });
  it('survives storage failures', () => {
    const spy = jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(getToken()).toBeNull();
    spy.mockRestore();
    const set = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => setToken('x')).not.toThrow();
    set.mockRestore();
    const rm = jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => clearToken()).not.toThrow();
    rm.mockRestore();
  });
});

describe('toast queue (4.4)', () => {
  const add = (state, message, variant = 'info') => toastReducer(state, toastAdded({ variant, message }));
  it('shows at most MAX_VISIBLE and queues the rest, promoting on dismiss', () => {
    let s = toastReducer(undefined, { type: 'init' });
    for (let i = 0; i < MAX_VISIBLE + 2; i += 1) s = add(s, `m${i}`);
    expect(s.visible).toHaveLength(MAX_VISIBLE);
    expect(s.queue).toHaveLength(2);
    s = toastReducer(s, toastDismissed(s.visible[0].id));
    expect(s.visible.map((t) => t.message)).toEqual(['m1', 'm2', 'm3']);
    expect(selectVisibleToasts({ toasts: s })).toHaveLength(3);
    expect(selectQueuedCount({ toasts: s })).toBe(1);
    expect(toastReducer(s, toastsCleared()).visible).toEqual([]);
  });
  it('drops exact duplicates', () => {
    let s = add(undefined, 'same', 'error');
    s = add(s, 'same', 'error');
    expect(s.visible).toHaveLength(1);
  });
  it('toastService dispatches only when bound and given a message', () => {
    const dispatch = jest.fn();
    bindToastDispatch(null);
    toastService.info('x');
    expect(dispatch).not.toHaveBeenCalled();
    bindToastDispatch(dispatch);
    toastService.success('ok', { title: 'Done' });
    toastService.error('bad');
    toastService.warning('careful');
    toastService.info('');
    expect(dispatch).toHaveBeenCalledTimes(3);
    expect(dispatch.mock.calls[0][0].payload).toMatchObject({ variant: 'success', message: 'ok', title: 'Done' });
  });
});

describe('error mapping (1.2)', () => {
  it('maps HTTP errors with the server structure', () => {
    expect(mapApiError({ status: 400, data: { code: 'VALIDATION_ERROR', message: 'Fix it', fieldErrors: { email: 'bad' } } })).toMatchObject({ status: 400, message: 'Fix it', fieldErrors: { email: 'bad' } });
    expect(mapApiError({ status: 403, data: 'nope' })).toMatchObject({ status: 403, code: 'HTTP_403', message: expect.stringMatching(/permission/) });
    expect(mapApiError({ status: 418 }).message).toMatch(/went wrong/);
  });
  it('maps network, timeout, parsing and unknown errors', () => {
    expect(mapApiError({ status: 'FETCH_ERROR' })).toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
    expect(mapApiError({ status: 'TIMEOUT_ERROR' }).code).toBe('TIMEOUT');
    expect(mapApiError({ status: 'PARSING_ERROR', originalStatus: 502 }).status).toBe(502);
    expect(mapApiError({ status: 'CUSTOM_ERROR', message: 'odd' }).message).toBe('odd');
    expect(mapApiError(null)).toBeNull();
    expect(errorMessage({ message: 'x' })).toBe('x');
    expect(errorMessage(null)).toMatch(/went wrong/);
  });
  it('cleanParams strips empty values', () => {
    expect(cleanParams({ a: '', b: null, c: undefined, d: 0, e: 'x' })).toEqual({ d: 0, e: 'x' });
    expect(cleanParams()).toEqual({});
  });
});
