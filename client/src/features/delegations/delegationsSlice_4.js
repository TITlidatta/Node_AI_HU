/**
 * @layer state
 * @module delegationsSlice
 * @spec 4.3 Delegations slice: DelegationList filters (given / received)
 */
import { createFilterSlice } from '../shared/createFilterSlice_4';

export const delegationsSlice = createFilterSlice('delegations', { sort: 'startDate,desc', scope: 'all' });
export default delegationsSlice.reducer;
