/**
 * @layer state
 * @module inboxSlice
 * @spec 4.3 Inbox slice: Approval Inbox filters (closest deadline first; scope = all | mine | delegated | decided)
 */
import { createFilterSlice } from '../shared/createFilterSlice_4';

export const inboxSlice = createFilterSlice('inbox', { sort: 'stepDeadline,asc', type: '', from: '', to: '', scope: 'all' });
export default inboxSlice.reducer;
