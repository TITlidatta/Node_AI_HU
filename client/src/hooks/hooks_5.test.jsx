import { act, renderHook } from '@testing-library/react';
import { Provider } from 'react-redux';
import { useDebounce } from './useDebounce_5';
import { useForm } from './useForm_1';
import { useFilters, pickParams } from './useFilters_5';
import { useMediaQuery } from './useMediaQuery_5';
import { useTheme, readTheme } from './useTheme_5';
import { useMutationAction } from './useMutationAction_2';
import { makeStore } from '../app/store_1';
import { requestsSlice } from '../features/requests/requestsSlice_4';
import { createValidator, rules } from '../utils/validation_1';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('useDebounce (2.4)', () => {
  it('updates only after the delay and cancels pending timers', () => {
    const { result, rerender } = renderHook(({ v }) => useDebounce(v, 300), { initialProps: { v: 'a' } });
    rerender({ v: 'ab' });
    rerender({ v: 'abc' });
    expect(result.current).toBe('a');
    act(() => jest.advanceTimersByTime(299));
    expect(result.current).toBe('a');
    act(() => jest.advanceTimersByTime(1));
    expect(result.current).toBe('abc');
  });
});

describe('useForm (5.4)', () => {
  const validate = createValidator({ email: [rules.required('Email'), rules.email()] });
  it('shows errors on blur / submit, blocks invalid submit and maps server field errors', async () => {
    const onSubmit = jest.fn().mockRejectedValueOnce({ fieldErrors: { email: 'Taken' } }).mockResolvedValue('ok');
    const { result } = renderHook(() => useForm({ initialValues: { email: '' }, validate, onSubmit }));
    expect(result.current.isValid).toBe(false);
    expect(result.current.errorFor('email')).toBeUndefined();
    act(() => result.current.handleBlur({ target: { name: 'email' } }));
    expect(result.current.errorFor('email')).toBe('Email is required');
    await act(() => result.current.handleSubmit({ preventDefault() {} }));
    expect(onSubmit).not.toHaveBeenCalled();

    act(() => result.current.handleChange({ target: { name: 'email', value: 'a@b.co' } }));
    expect(result.current.isValid).toBe(true);
    await act(() => result.current.handleSubmit());
    expect(result.current.errorFor('email')).toBe('Taken');
    act(() => result.current.setValue('email', 'c@d.co'));
    expect(result.current.errorFor('email')).toBeUndefined();
    let returned;
    await act(async () => {
      returned = await result.current.handleSubmit();
    });
    expect(returned).toBe('ok');
    expect(result.current.field('email')).toMatchObject({ name: 'email', value: 'c@d.co', invalid: false });
    act(() => result.current.handleChange({ target: { name: 'agree', type: 'checkbox', checked: true } }));
    expect(result.current.values.agree).toBe(true);
    act(() => result.current.reset());
    expect(result.current.values).toEqual({ email: '' });
  });
});

describe('useFilters (5.1)', () => {
  const wrapper = (store) => ({ children }) => <Provider store={store}>{children}</Provider>;

  it('works with local state: debounced search, page reset, clean args, reset', () => {
    const store = makeStore();
    const { result } = renderHook(() => useFilters({ defaults: { status: '' }, initial: { status: 'PENDING' } }), { wrapper: wrapper(store) });
    expect(result.current.queryArgs).toMatchObject({ status: 'PENDING', page: 1 });
    expect(result.current.activeCount).toBe(1);
    act(() => result.current.set({ page: 4 }));
    expect(result.current.filters.page).toBe(4);
    act(() => result.current.setSearchText('eli'));
    expect(result.current.filters.search).toBe('');
    act(() => jest.advanceTimersByTime(400));
    expect(result.current.filters).toMatchObject({ search: 'eli', page: 1 });
    act(() => result.current.reset());
    expect(result.current.filters.status).toBe('');
  });

  it('binds to a Redux slice and resets it when the page unmounts', () => {
    const store = makeStore();
    const { result, unmount } = renderHook(() => useFilters({ slice: requestsSlice, initial: { status: 'APPROVED' } }), { wrapper: wrapper(store) });
    expect(store.getState().requests.status).toBe('APPROVED');
    act(() => result.current.set({ type: 'LEAVE' }));
    expect(store.getState().requests).toMatchObject({ type: 'LEAVE', page: 1 });
    act(() => result.current.reset());
    expect(store.getState().requests.type).toBe('');
    act(() => result.current.set({ type: 'WFH' }));
    unmount();
    expect(store.getState().requests).toEqual(requestsSlice.initialState);
  });

  it('pickParams reads URL values', () => {
    expect(pickParams(new URLSearchParams('status=PENDING&x=1&type='), ['status', 'type'])).toEqual({ status: 'PENDING' });
  });
});

describe('useMediaQuery / useTheme', () => {
  it('tracks media query changes', () => {
    const listeners = [];
    const original = window.matchMedia;
    let matches = false;
    window.matchMedia = () => ({ get matches() { return matches; }, addEventListener: (_, cb) => listeners.push(cb), removeEventListener: jest.fn() });
    const { result, unmount } = renderHook(() => useMediaQuery('(max-width: 10px)'));
    expect(result.current).toBe(false);
    matches = true;
    act(() => listeners.forEach((cb) => cb()));
    expect(result.current).toBe(true);
    unmount();
    window.matchMedia = original;
  });

  it('persists and applies the theme', () => {
    window.localStorage.setItem('approveit.theme', 'dark');
    expect(readTheme()).toBe('dark');
    const { result } = renderHook(() => useTheme());
    expect(document.documentElement.dataset.theme).toBe('dark');
    act(() => result.current.toggle());
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem('approveit.theme')).toBe('light');
    window.localStorage.clear();
    expect(readTheme()).toBe('light');
  });
});

describe('useMutationAction', () => {
  it('unwraps and toasts success', async () => {
    const store = makeStore();
    const { bindToastDispatch } = require('../services/toastService_4'); // eslint-disable-line global-require
    bindToastDispatch(store.dispatch);
    const trigger = jest.fn(() => ({ unwrap: () => Promise.resolve({ name: 'X' }) }));
    const { result } = renderHook(() => useMutationAction(trigger, (r) => `${r.name} saved`));
    await act(() => result.current({ a: 1 }));
    expect(store.getState().toasts.visible[0].message).toBe('X saved');
  });
});
