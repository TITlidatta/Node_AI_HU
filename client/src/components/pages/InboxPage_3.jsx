/**
 * @atomic page
 * @component InboxPage
 * @spec Approval Inbox (pages 31–32) · route /inbox (Manager, HR): tabs Mine · Delegated to me · Decided
 *       with counts; rows show requester, request, step, SLA ring (red bar when overdue), "for Priya" when
 *       delegated; quick Approve / Reject on hover; select rows → bulk approve. Keyboard: J / K move,
 *       Enter opens, A approve, R reject (page 62). Empty: "You're all caught up".
 * @composedOf templates/PageHeader, molecules/Tabs, organisms/FilterBar, organisms/DecisionDialog, molecules/SlaRing,
 *             molecules/Pagination, molecules/EmptyState, atoms/Avatar, atoms/Button, atoms/Badge, atoms/Checkbox
 */
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../templates/PageHeader_1';
import { Tabs } from '../molecules/Tabs_3';
import { FilterBar } from '../organisms/FilterBar_5';
import { DecisionDialog } from '../organisms/DecisionDialog_3';
import { ShortcutHint } from '../organisms/ActionBar_3';
import { SlaRing } from '../molecules/SlaRing_3';
import { Pagination } from '../molecules/Pagination_5';
import { EmptyState, ErrorState, ListSkeleton } from '../molecules/EmptyState_5';
import { Avatar } from '../atoms/Avatar_1';
import { IconButton, Button } from '../atoms/Button_1';
import { Badge, StatusBadge, TypeChip } from '../atoms/Badge_1';
import { Checkbox } from '../atoms/Input_1';
import { useGetInboxQuery, useActOnRequestMutation } from '../../features/requests/requestsApi_2';
import { inboxSlice } from '../../features/inbox/inboxSlice_4';
import { useFilters } from '../../hooks/useFilters_5';
import { toastService } from '../../services/toastService_4';
import { cx } from '../../utils/cx_1';
import { REQUEST_TYPE_LABELS, toOptions } from '../../utils/constants_1';
import { requestTitle, requestRef, requestKey, daysOrAmount, ageLabel, firstName, relativeDay } from '../../utils/format_1';

export function InboxRow({ r, active, selected, onSelect, onOpen, onQuick, decided }) {
  const late = !decided && r.currentStep?.deadline && new Date(r.currentStep.deadline) < new Date();
  return (
    <div className={cx('inbox-row', active && 'is-active', late && 'is-late')} onClick={() => onOpen(r)} role="row" aria-selected={active} data-component="InboxRow">
      {!decided ? <Checkbox aria-label={`Select ${r.owner?.name}’s request`} checked={selected} onClick={(e) => e.stopPropagation()} onChange={(e) => onSelect(r, e.target.checked)} /> : <span />}
      <span className="inbox-row__who">
        <Avatar name={r.owner?.name} />
        <span style={{ minWidth: 0 }}>
          <span className="inbox-row__name" style={{ display: 'block' }}>{r.owner?.name}</span>
          <span className="inbox-row__sub" style={{ display: 'block' }}>{requestRef(r)} · {r.reason}</span>
        </span>
      </span>
      <span className="inbox-row__what inbox-row__col-md">
        <span className="row" style={{ gap: 6 }}><TypeChip type={r.type} size="sm" /> <strong>{daysOrAmount(r)}</strong></span>
        <span className="inbox-row__sub" style={{ display: 'block', marginTop: 3 }}>{requestTitle(r).split(' · ')[1]}</span>
      </span>
      <span className="inbox-row__col-md" style={{ fontSize: 13 }}>
        {decided ? <span className="inbox-row__sub">Updated {relativeDay(r.updatedAt)}</span> : <>
          <span style={{ display: 'block', fontWeight: 600 }}>{r.currentStep?.name}</span>
          <span className="inbox-row__sub">Step {(r.currentStep?.index ?? 0) + 1} of {r.totalSteps}{r.viaDelegation ? '' : ` · ${ageLabel(r.createdAt)} old`}</span>
        </>}
      </span>
      <span className="inbox-row__col-md">
        {decided ? <StatusBadge status={r.status} size="sm" /> : r.viaDelegation ? <Badge tone="primary" size="sm" icon="arrow-right-left">for {firstName(r.currentStep?.approver?.name)}</Badge> : <SlaRing deadline={r.currentStep?.deadline} enteredAt={r.currentStep?.enteredAt} timeoutMinutes={r.currentStep?.timeoutMinutes} />}
      </span>
      <span className="inbox-row__quick">
        {!decided && <>
          <IconButton icon="circle-x" label="Reject" variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); onQuick(r, 'REJECT'); }} />
          <IconButton icon="check" label="Approve" variant="success" size="sm" onClick={(e) => { e.stopPropagation(); onQuick(r, 'APPROVE'); }} />
        </>}
      </span>
    </div>
  );
}

export function InboxPage() {
  const navigate = useNavigate();
  const { filters, queryArgs, set, reset, searchText, setSearchText, activeCount } = useFilters({ slice: inboxSlice });
  const scope = filters.scope || 'all';
  const { data, isLoading, isFetching, error, refetch } = useGetInboxQuery(queryArgs);
  const [act] = useActOnRequestMutation();
  const [active, setActive] = useState(0);
  const [selected, setSelected] = useState({});
  const [dialog, setDialog] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const items = data?.items || [];
  const decided = scope === 'decided';
  useEffect(() => { document.title = `Inbox${data?.counts ? ` (${data.counts.mine + data.counts.delegated})` : ''} · ApproveIt`; }, [data]);
  useEffect(() => { setActive(0); setSelected({}); }, [scope, filters.page]);

  const open = useCallback((r) => navigate(`/requests/${requestKey(r)}`), [navigate]);
  const quick = useCallback((r, action) => setDialog({ r, action }), []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) || document.querySelector('[aria-modal="true"]') || !items.length) return;
      const k = e.key.toLowerCase();
      if (k === 'j') { e.preventDefault(); setActive((a) => Math.min(items.length - 1, a + 1)); }
      else if (k === 'k') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
      else if (k === 'enter' && items[active]) { e.preventDefault(); open(items[active]); }
      else if (!decided && k === 'a' && items[active]) { e.preventDefault(); quick(items[active], 'APPROVE'); }
      else if (!decided && k === 'r' && items[active]) { e.preventDefault(); quick(items[active], 'REJECT'); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [items, active, decided, open, quick]);

  const confirm = async (comment) => {
    try {
      await act({ id: requestKey(dialog.r), action: dialog.action, comment, version: dialog.r.version }).unwrap();
      toastService.success(dialog.action === 'APPROVE' ? `Approved ${dialog.r.owner?.name}’s request` : dialog.action === 'REJECT' ? 'Request rejected' : 'Sent back for changes');
      setDialog(null);
    } catch (err) {
      if (err?.status === 409) { toastService.warning('Someone already acted on this request. The list has been refreshed.'); setDialog(null); } else throw err;
    }
  };

  const chosen = items.filter((r) => selected[r.id]);
  const bulkApprove = async () => {
    setBulkBusy(true);
    let ok = 0;
    for (const r of chosen) {
      try { await act({ id: requestKey(r), action: 'APPROVE', version: r.version }).unwrap(); ok += 1; } catch { /* conflicts toasted per item */ }
    }
    setBulkBusy(false);
    setSelected({});
    if (ok) toastService.success(`Approved ${ok} ${ok === 1 ? 'request' : 'requests'}`);
  };

  const tabs = [
    { value: 'all', label: 'All', count: data?.counts ? data.counts.mine + data.counts.delegated : undefined },
    { value: 'mine', label: 'Mine', count: data?.counts?.mine },
    { value: 'delegated', label: 'Delegated to me', count: data?.counts?.delegated },
    { value: 'decided', label: 'Decided' },
  ];

  const empty = decided ? (
    <EmptyState icon="history" tone="neutral" title="No decisions yet" text="Requests you approve, reject or send back will be listed here." />
  ) : activeCount || filters.search ? (
    <EmptyState icon="search" tone="neutral" title="Nothing matches" text="Clear the filters to see everything waiting for you." actions={<Button variant="secondary" onClick={reset}>Clear filters</Button>} />
  ) : (
    <EmptyState icon="circle-check" tone="success" title="You’re all caught up" text={scope === 'delegated' ? 'Nobody has delegated approvals to you right now.' : 'No requests are waiting for you. New ones will appear here and in your notifications.'} />
  );

  return (
    <div data-atomic="page" data-component="InboxPage">
      <PageHeader title="Inbox" subtitle="Requests waiting for your decision, closest deadline first." actions={!decided && <ShortcutHint />} />
      <div style={{ marginBottom: 16 }}><Tabs label="Inbox views" tabs={tabs} value={scope} onChange={(s) => set({ scope: s, sort: s === 'decided' ? 'updatedAt,desc' : 'stepDeadline,asc' })} idPrefix="inbox" /></div>
      <FilterBar
        search={searchText}
        onSearch={setSearchText}
        searchPlaceholder="Search by requester"
        selects={[{ key: 'type', label: 'Type', placeholder: 'All types', options: toOptions(REQUEST_TYPE_LABELS) }]}
        values={filters}
        onChange={set}
        onReset={() => { reset(); set({ scope }); }}
        end={<span className="kbd-hint"><kbd className="kbd">J</kbd><kbd className="kbd">K</kbd> move · <kbd className="kbd">Enter</kbd> open</span>}
      />
      {error ? <ErrorState onRetry={refetch} /> : (
        <div className="inbox__list" role="grid" aria-label="Requests" aria-busy={isFetching}>
          {chosen.length > 0 && (
            <div className="inbox__bulk">
              {chosen.length} selected
              <Button size="sm" variant="success" icon="check" onClick={bulkApprove} loading={bulkBusy} loadingText="Approving">Approve all</Button>
              <Button size="sm" variant="ghost" onClick={() => setSelected({})}>Clear</Button>
            </div>
          )}
          {isLoading ? <ListSkeleton rows={5} label="Loading inbox" /> : !items.length ? empty : items.map((r, i) => (
            <InboxRow key={r.id} r={r} active={i === active} selected={Boolean(selected[r.id])} decided={decided} onSelect={(row, on) => setSelected((s) => ({ ...s, [row.id]: on }))} onOpen={open} onQuick={quick} />
          ))}
          {data && items.length > 0 && <Pagination page={data.page} size={data.size} totalItems={data.totalItems} totalPages={data.totalPages} onPage={(page) => set({ page })} />}
        </div>
      )}
      <DecisionDialog action={dialog?.action || null} request={dialog?.r} onClose={() => setDialog(null)} onConfirm={confirm} onBehalfOf={dialog?.r?.viaDelegation ? dialog.r.currentStep?.approver?.name : undefined} />
    </div>
  );
}

export default InboxPage;
