/**
 * @layer state
 * @module requestsSlice
 * @spec 4.3 Requests slice: My Requests list filters (status, type, search, sort, page)
 */
import { createFilterSlice } from '../shared/createFilterSlice_4';

export const requestsSlice = createFilterSlice('requests', { status: '', type: '', from: '', to: '' });
export const { filtersChanged: requestFiltersChanged, filtersReset: requestFiltersReset } = requestsSlice.actions;
export default requestsSlice.reducer;
