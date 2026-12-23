/**
 * @layer state
 * @module createFilterSlice
 * @spec 4.3 One slice per feature (requests, inbox, workflows, delegations) · 5.1 shared filter state that resets cleanly
 */
import { createSlice } from '@reduxjs/toolkit';

export const BASE_FILTERS = { page: 1, size: 10, sort: 'createdAt,desc', search: '' };

/**
 * @param {string} name slice name (also its key in the store)
 * @param {object} defaults feature-specific default filters
 */
export function createFilterSlice(name, defaults = {}) {
  const initialState = { ...BASE_FILTERS, ...defaults };
  const slice = createSlice({
    name,
    initialState,
    reducers: {
      /** Any filter change other than paging returns to page 1 */
      filtersChanged(state, { payload }) {
        Object.assign(state, payload);
        if (!('page' in payload)) state.page = 1;
      },
      filtersReset: () => initialState,
    },
  });
  slice.initialState = initialState;
  return slice;
}
