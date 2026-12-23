/**
 * @layer state
 * @module workflowsSlice
 * @spec 4.3 Workflows slice: WorkflowList filters
 */
import { createFilterSlice } from '../shared/createFilterSlice_4';

export const workflowsSlice = createFilterSlice('workflows', { sort: 'requestType,asc', requestType: '' });
export default workflowsSlice.reducer;
