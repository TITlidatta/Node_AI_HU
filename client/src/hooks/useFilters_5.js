/**
 * @layer hook
 * @module useFilters (filtering hook)
 * @spec 5.1 Reusable filtering hook used by every list view: debounced search, dropdown filters,
 *       date range, paging, sorting; filter state resets cleanly when leaving a page.
 *
 * Works either with a Redux filter slice (requests, inbox, workflows, delegations) or local state.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks_1';
import { BASE_FILTERS } from '../features/shared/createFilterSlice_4';
import { cleanParams } from '../api/baseApi_1';
import { useDebounce } from './useDebounce_5';

/**
 * @param {{ slice?: { name: string, actions: any, initialState: object }, defaults?: object, initial?: object }} [opts]
 *   initial: values applied once on mount (e.g. from the URL)
 */
export function useFilters({ slice, defaults = {}, initial = {} } = {}) {
  const dispatch = useAppDispatch();
  const localDefaults = useRef({ ...BASE_FILTERS, ...defaults }).current;
  const [local, setLocal] = useState(() => ({ ...localDefaults, ...initial }));
  const reduxFilters = useAppSelector((s) => (slice ? s[slice.name] : null));
  const filters = slice ? reduxFilters : local;

  const set = useCallback(
    (patch) => {
      if (slice) dispatch(slice.actions.filtersChanged(patch));
      else setLocal((prev) => ({ ...prev, ...patch, page: 'page' in patch ? patch.page : 1 }));
    },
    [slice, dispatch]
  );

  const reset = useCallback(() => {
    if (slice) dispatch(slice.actions.filtersReset());
    else setLocal(localDefaults);
    setSearchText('');
  }, [slice, dispatch, localDefaults]);

  // Apply initial (URL) values once; reset the slice when the page unmounts.
  useEffect(() => {
    if (slice && Object.keys(initial).length) dispatch(slice.actions.filtersChanged(initial));
    return () => {
      if (slice) dispatch(slice.actions.filtersReset());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced free-text search
  const [searchText, setSearchText] = useState(filters.search || '');
  const debouncedSearch = useDebounce(searchText);
  useEffect(() => {
    if ((debouncedSearch || '') !== (filters.search || '')) set({ search: debouncedSearch });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const queryArgs = useMemo(() => cleanParams(filters), [filters]);
  const activeCount = useMemo(
    () => Object.entries(filters).filter(([k, v]) => !['page', 'size', 'sort'].includes(k) && v !== '' && v !== (slice ? slice.initialState[k] : localDefaults[k])).length,
    [filters, slice, localDefaults]
  );

  return { filters, queryArgs, set, reset, searchText, setSearchText, activeCount };
}

/** Reads ?key=value pairs from the URL for the given keys (dashboard deep links) */
export function pickParams(searchParams, keys) {
  return Object.fromEntries(keys.map((k) => [k, searchParams.get(k)]).filter(([, v]) => v !== null && v !== ''));
}
