/**
 * @atomic page
 * @component AllRequestsPage
 * @spec All Requests (page 41) · route /requests/all (HR, Admin): organisation-wide list — search by #number,
 *       requester or reason, status / type / date filters (deep-linkable from dashboard cards), requester column,
 *       sortable table → cards on mobile, CSV export of the current view
 * @composedOf templates/PageHeader, organisms/FilterBar, organisms/DataTable, molecules/RequestCard, molecules/Tabs, molecules/EmptyState
 */
import { useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PageHeader } from '../templates/PageHeader_1';
import { FilterBar } from '../organisms/FilterBar_5';
import { DataTable } from '../organisms/DataTable_5';
import { RequestCard } from '../molecules/RequestCard_2';
import { EmptyState } from '../molecules/EmptyState_5';
import { Tabs } from '../molecules/Tabs_3';
import { Button } from '../atoms/Button_1';
import { Icon } from '../atoms/Icon_1';
import { requestColumns, STATUS_TABS } from './MyRequestsPage_2';
import { useGetAllRequestsQuery } from '../../features/requests/requestsApi_2';
import { useFilters, pickParams } from '../../hooks/useFilters_5';
import { REQUEST_TYPE_LABELS, STATUS_LABELS, toOptions } from '../../utils/constants_1';
import { requestKey, requestRef, requestDates, daysOrAmount, formatDate, typeLabel } from '../../utils/format_1';

/** Current rows → CSV download (no library) */
export function toCsv(rows) {
  const head = ['Number', 'Type', 'Requester', 'Dates', 'Days/Amount', 'Status', 'Submitted', 'Reason'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = rows.map((r) => [requestRef(r), typeLabel(r.type), r.owner?.name, requestDates(r), daysOrAmount(r), STATUS_LABELS[r.status], formatDate(r.createdAt), r.reason].map(esc).join(','));
  return [head.map(esc).join(','), ...lines].join('\n');
}

function download(rows) {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `approveit-requests-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function AllRequestsPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { filters, queryArgs, set, reset, searchText, setSearchText, activeCount } = useFilters({ defaults: { status: '', type: '', from: '', to: '' }, initial: pickParams(params, ['status', 'type', 'from', 'to']) });
  const { data, isLoading, isFetching, error, refetch } = useGetAllRequestsQuery(queryArgs);
  useEffect(() => { document.title = 'All Requests · ApproveIt'; }, []);

  return (
    <div data-atomic="page" data-component="AllRequestsPage">
      <PageHeader
        title="All Requests"
        subtitle={data ? `${data.totalItems} requests across the organisation` : 'Every request across the organisation'}
        actions={<>
          <Link className="btn btn--ghost" to="/analytics"><Icon name="bar-chart" size={18} /> Analytics</Link>
          <Button variant="secondary" icon="download" onClick={() => download(data?.items || [])} disabled={!data?.items?.length}>Export CSV</Button>
        </>}
      />
      <div style={{ marginBottom: 16 }}><Tabs label="Filter by status" tabs={STATUS_TABS} value={filters.status || ''} onChange={(status) => set({ status })} idPrefix="all-status" /></div>
      <FilterBar
        search={searchText}
        onSearch={setSearchText}
        searchPlaceholder="Search #number, requester or reason"
        selects={[{ key: 'type', label: 'Type', placeholder: 'All types', options: toOptions(REQUEST_TYPE_LABELS) }]}
        values={filters}
        onChange={set}
        onReset={reset}
        dates
      />
      <DataTable
        caption="All requests"
        columns={requestColumns({ owner: true })}
        rows={data?.items}
        loading={isLoading || (isFetching && !data)}
        error={error}
        onRetry={refetch}
        empty={<EmptyState icon={activeCount || filters.search ? 'search' : 'file-text'} tone="neutral" title={activeCount || filters.search ? 'No requests match these filters' : 'No requests yet'} text={activeCount || filters.search ? 'Try a wider date range or another status.' : 'Requests raised by anyone will appear here.'} actions={(activeCount > 0 || filters.search) && <Button variant="secondary" onClick={reset}>Clear filters</Button>} />}
        sort={filters.sort}
        onSort={(sort) => set({ sort })}
        page={data && { page: data.page, size: data.size, totalItems: data.totalItems, totalPages: data.totalPages }}
        onPage={(page) => set({ page })}
        onSize={(size) => set({ size })}
        onRowClick={(r) => navigate(`/requests/${requestKey(r)}`)}
        renderCard={(r) => <RequestCard request={r} showOwner />}
      />
    </div>
  );
}

export default AllRequestsPage;
