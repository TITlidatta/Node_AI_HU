/**
 * @atomic page
 * @component AuditPage
 * @spec Audit Explorer (pages 42–43) · route /audit (HR, Admin): immutable log of every action — filter by
 *       action, entity, request #number and date; rows show when, who (and on behalf of whom / System), what,
 *       on which record (request links open the detail), status change and comment; expand a row for details
 * @composedOf templates/PageHeader, organisms/FilterBar, organisms/DataTable, atoms/Avatar, atoms/Badge, atoms/StatusBadge
 */
import { Fragment, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader } from '../templates/PageHeader_1';
import { FilterBar } from '../organisms/FilterBar_5';
import { DataTable } from '../organisms/DataTable_5';
import { EmptyState } from '../molecules/EmptyState_5';
import { Avatar } from '../atoms/Avatar_1';
import { Badge, StatusBadge } from '../atoms/Badge_1';
import { Button, IconButton } from '../atoms/Button_1';
import { Icon } from '../atoms/Icon_1';
import { useGetAuditQuery } from '../../features/audit/auditApi_4';
import { useFilters, pickParams } from '../../hooks/useFilters_5';
import { ACTION_META, ACTION_LABELS, toOptions } from '../../utils/constants_1';
import { formatDateTimeLong, requestTitle } from '../../utils/format_1';

const ENTITY_LABELS = { REQUEST: 'Request', USER: 'User', WORKFLOW: 'Workflow', MANAGER_CHANGE: 'Manager change', DELEGATION: 'Delegation' };

export function EntityCell({ e }) {
  if (e.entityType === 'REQUEST' && e.request) {
    return <Link to={`/requests/${e.request.number || e.request.id}`} onClick={(ev) => ev.stopPropagation()}>#{e.request.number} · {requestTitle(e.request).split(' · ')[0]}</Link>;
  }
  return <span className="muted">{ENTITY_LABELS[e.entityType] || e.entityType}{e.details?.name ? ` · ${e.details.name}` : ''}</span>;
}

export function AuditPage() {
  const [params] = useSearchParams();
  const [open, setOpen] = useState(null);
  const { filters, queryArgs, set, reset, searchText, setSearchText, activeCount } = useFilters({ defaults: { action: '', entityType: '', from: '', to: '' }, initial: pickParams(params, ['action', 'entityType']) });
  // The search box takes a request number ("#2041" or "2041")
  const num = String(filters.search || '').replace(/\D/g, '');
  const { search: _s, ...rest } = queryArgs;
  const { data, isLoading, isFetching, error, refetch } = useGetAuditQuery({ ...rest, ...(num ? { requestNumber: num } : {}) });
  useEffect(() => { document.title = 'Audit · ApproveIt'; }, []);

  const columns = [
    { key: 'when', header: 'When', sortKey: 'createdAt', width: 170, render: (e) => <span className="muted" style={{ whiteSpace: 'nowrap' }}>{formatDateTimeLong(e.createdAt)}</span> },
    {
      key: 'who',
      header: 'Actor',
      render: (e) => (e.isSystem ? <span className="table__person"><span className="avatar avatar--sm" style={{ background: 'var(--bg-sunken)', color: 'var(--text-secondary)' }}><Icon name="server" size={14} /></span><span className="table__name">System</span></span> : (
        <span className="table__person"><Avatar name={e.actor?.name} size="sm" /><span style={{ minWidth: 0 }}><span className="table__name" style={{ display: 'block' }}>{e.actor?.name}</span>{e.onBehalfOf && <span className="table__sub" style={{ display: 'block' }}>for {e.onBehalfOf.name}</span>}</span></span>
      )),
    },
    { key: 'action', header: 'Action', sortKey: 'action', render: (e) => { const m = ACTION_META[e.action] || {}; return <Badge tone={m.tone === 'neutral' || m.tone === 'primary' ? 'outline' : m.tone} size="sm" icon={m.icon}>{m.label || e.action}</Badge>; } },
    { key: 'entity', header: 'Record', sortKey: 'entityType', render: (e) => <EntityCell e={e} /> },
    { key: 'change', header: 'Change', render: (e) => (e.toStatus ? <span className="audit-change">{e.fromStatus && <><StatusBadge status={e.fromStatus} size="sm" /><Icon name="arrow-right" size={12} /></>}<StatusBadge status={e.toStatus} size="sm" /></span> : <span className="muted">—</span>) },
    { key: 'comment', header: 'Comment', render: (e) => <span className="table__sub" style={{ maxWidth: 260, display: 'block' }}>{e.comment || '—'}</span> },
    { key: 'more', header: <span className="sr-only">Details</span>, width: 44, render: (e) => <IconButton icon={open === e.id ? 'chevron-up' : 'chevron-down'} label="Show details" variant="ghost" size="sm" aria-expanded={open === e.id} onClick={(ev) => { ev.stopPropagation(); setOpen(open === e.id ? null : e.id); }} /> },
  ];
  const openEntry = data?.items?.find((e) => e.id === open);

  return (
    <div data-atomic="page" data-component="AuditPage">
      <PageHeader title="Audit log" subtitle="Every action, who took it and when. Entries can’t be edited or deleted." />
      <FilterBar
        search={searchText}
        onSearch={setSearchText}
        searchPlaceholder="Request number, e.g. #2041"
        selects={[
          { key: 'action', label: 'Action', placeholder: 'All actions', options: toOptions(ACTION_LABELS) },
          { key: 'entityType', label: 'Record', placeholder: 'All records', options: toOptions(ENTITY_LABELS) },
        ]}
        values={filters}
        onChange={set}
        onReset={reset}
        dates
      />
      <DataTable
        caption="Audit log"
        columns={columns}
        rows={data?.items}
        loading={isLoading || (isFetching && !data)}
        error={error}
        onRetry={refetch}
        empty={<EmptyState icon="history" tone="neutral" title="No entries match" text="Try another action or a wider date range." actions={(activeCount > 0 || filters.search) && <Button variant="secondary" onClick={reset}>Clear filters</Button>} />}
        sort={filters.sort}
        onSort={(sort) => set({ sort })}
        page={data && { page: data.page, size: data.size, totalItems: data.totalItems, totalPages: data.totalPages }}
        onPage={(page) => set({ page })}
        onSize={(size) => set({ size })}
        onRowClick={(e) => setOpen(open === e.id ? null : e.id)}
        rowClassName={(e) => (e.id === open ? 'is-selected' : undefined)}
        renderCard={(e) => (
          <div className="rcard">
            <div className="rcard__top"><span className="row" style={{ gap: 8 }}>{e.isSystem ? <strong>System</strong> : <><Avatar name={e.actor?.name} size="xs" /><strong>{e.actor?.name}</strong></>}</span><Badge tone="outline" size="sm" icon={ACTION_META[e.action]?.icon}>{ACTION_LABELS[e.action] || e.action}</Badge></div>
            <div className="rcard__meta"><EntityCell e={e} />{e.toStatus && <StatusBadge status={e.toStatus} size="sm" />}</div>
            {e.comment && <p className="timeline__comment" style={{ marginTop: 0 }}>{e.comment}</p>}
            <div className="rcard__foot"><span>{formatDateTimeLong(e.createdAt)}</span>{e.onBehalfOf && <span>for {e.onBehalfOf.name}</span>}</div>
          </div>
        )}
      />
      {openEntry && (
        <div className="card" style={{ marginTop: 12 }} role="region" aria-label="Entry details">
          <div className="row-between" style={{ marginBottom: 8 }}><strong>Entry details</strong><IconButton icon="x" label="Close details" variant="ghost" size="sm" onClick={() => setOpen(null)} /></div>
          <dl className="kv">
            <dt>Entry id</dt><dd><code>{openEntry.id}</code></dd>
            <dt>Record</dt><dd>{ENTITY_LABELS[openEntry.entityType]} <code>{openEntry.entityId}</code></dd>
            {openEntry.stepIndex !== null && <Fragment><dt>Step</dt><dd>{openEntry.stepIndex + 1}</dd></Fragment>}
            {openEntry.details && <Fragment><dt>Details</dt><dd><pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 12 }}>{JSON.stringify(openEntry.details, null, 2)}</pre></dd></Fragment>}
          </dl>
        </div>
      )}
    </div>
  );
}

export default AuditPage;
