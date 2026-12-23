/**
 * @atomic page
 * @component MyRequestsPage
 * @spec My Requests (page 20) · route /requests (Employee, Manager, HR): status quick filters, search by #number
 *       or reason, type / date filters, sortable table (cards on mobile), pagination, empty & no-results states
 * @composedOf templates/PageHeader, organisms/FilterBar, organisms/DataTable, molecules/RequestCard, molecules/EmptyState, molecules/Tabs
 */
import { useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PageHeader } from '../templates/PageHeader_1';
import { FilterBar } from '../organisms/FilterBar_5';
import { DataTable } from '../organisms/DataTable_5';
import { RequestCard, TypeIcon, whereNow } from '../molecules/RequestCard_2';
import { EmptyState } from '../molecules/EmptyState_5';
import { Tabs } from '../molecules/Tabs_3';
import { StatusBadge } from '../atoms/Badge_1';
import { Button } from '../atoms/Button_1';
import { Icon } from '../atoms/Icon_1';
import { useGetMyRequestsQuery } from '../../features/requests/requestsApi_2';
import { requestsSlice } from '../../features/requests/requestsSlice_4';
import { useFilters, pickParams } from '../../hooks/useFilters_5';
import { REQUEST_TYPE_LABELS, toOptions } from '../../utils/constants_1';
import { requestTitle, requestRef, requestKey, daysOrAmount, requestDates, formatDate } from '../../utils/format_1';

export const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'SENT_BACK', label: 'Sent back' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'WITHDRAWN', label: 'Withdrawn' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export const requestColumns = ({ owner = false } = {}) => [
  {
    key: 'request',
    header: 'Request',
    sortKey: 'number',
    render: (r) => (
      <span className="table__person">
        <TypeIcon type={r.type} />
        <span style={{ minWidth: 0 }}>
          <span className="table__name" style={{ display: 'block' }}>{requestTitle(r)}</span>
          <span className="table__sub" style={{ display: 'block' }}>{requestRef(r)} · {r.reason}</span>
        </span>
      </span>
    ),
  },
  ...(owner ? [{ key: 'owner', header: 'Requester', render: (r) => <span className="table__name">{r.owner?.name}</span> }] : []),
  { key: 'dates', header: 'Dates', sortKey: 'startDate', render: (r) => <span className="muted">{requestDates(r)}</span> },
  { key: 'size', header: 'Days / Amount', num: true, sortKey: 'amount', render: (r) => daysOrAmount(r) },
  { key: 'status', header: 'Status', sortKey: 'status', render: (r) => <StatusBadge status={r.status} size="sm" /> },
  { key: 'where', header: 'Where it is', render: (r) => <span className="table__sub">{whereNow(r) || '—'}</span> },
  { key: 'createdAt', header: 'Submitted', sortKey: 'createdAt', render: (r) => <span className="muted">{formatDate(r.createdAt)}</span> },
  { key: 'go', header: <span className="sr-only">Open</span>, width: 40, render: () => <Icon name="chevron-right" size={16} style={{ color: 'var(--text-tertiary)' }} /> },
];

export function MyRequestsPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { filters, queryArgs, set, reset, searchText, setSearchText, activeCount } = useFilters({ slice: requestsSlice, initial: pickParams(params, ['status', 'type']) });
  const { data, isLoading, isFetching, error, refetch } = useGetMyRequestsQuery(queryArgs);
  useEffect(() => { document.title = 'My Requests · ApproveIt'; }, []);

  const empty = activeCount > 0 || filters.search ? (
    <EmptyState icon="search" tone="neutral" title="No requests match these filters" text="Try a different status or date range, or clear the filters." actions={<Button variant="secondary" onClick={reset}>Clear filters</Button>} />
  ) : (
    <EmptyState icon="file-text" title="No requests yet" text="Leave, work from home and expense claims you raise will appear here with their progress." actions={<Link className="btn btn--primary" to="/requests/new"><Icon name="plus" size={18} /> New request</Link>} />
  );

  return (
    <div data-atomic="page" data-component="MyRequestsPage">
      <PageHeader title="My Requests" subtitle="Track everything you’ve raised and where it is now." actions={<Link className="btn btn--primary" to="/requests/new"><Icon name="plus" size={18} /> New request</Link>} />
      <div style={{ marginBottom: 16 }}>
        <Tabs label="Filter by status" tabs={STATUS_TABS} value={filters.status || ''} onChange={(status) => set({ status })} idPrefix="status" />
      </div>
      <FilterBar
        search={searchText}
        onSearch={setSearchText}
        searchPlaceholder="Search by #number or reason"
        selects={[{ key: 'type', label: 'Type', placeholder: 'All types', options: toOptions(REQUEST_TYPE_LABELS) }]}
        values={filters}
        onChange={set}
        onReset={reset}
        dates
      />
      <DataTable
        caption="My requests"
        columns={requestColumns()}
        rows={data?.items}
        loading={isLoading || (isFetching && !data)}
        error={error}
        onRetry={refetch}
        empty={empty}
        sort={filters.sort}
        onSort={(sort) => set({ sort })}
        page={data && { page: data.page, size: data.size, totalItems: data.totalItems, totalPages: data.totalPages }}
        onPage={(page) => set({ page })}
        onSize={(size) => set({ size })}
        onRowClick={(r) => navigate(`/requests/${requestKey(r)}`)}
        renderCard={(r) => <RequestCard request={r} />}
      />
    </div>
  );
}

export default MyRequestsPage;
