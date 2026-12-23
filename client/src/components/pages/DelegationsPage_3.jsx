/**
 * @atomic page
 * @component DelegationsPage
 * @spec Delegations (page 33) · route /delegations (Manager, HR): active / scheduled / ended delegations you
 *       gave or received — avatars delegator → delegate, window dates with progress bar, decisions made on your
 *       behalf, End early; side card explains delegation and starts a new one (DelegationDialog)
 * @composedOf templates/PageHeader, molecules/Tabs, organisms/DelegationDialog, organisms/ConfirmDialog, molecules/EmptyState, atoms/*
 */
import { useEffect, useState } from 'react';
import { PageHeader } from '../templates/PageHeader_1';
import { Tabs } from '../molecules/Tabs_3';
import { EmptyState, ErrorState, ListSkeleton } from '../molecules/EmptyState_5';
import { Pagination } from '../molecules/Pagination_5';
import { DelegationDialog } from '../organisms/DelegationDialog_3';
import { ConfirmDialog } from '../organisms/Modal_1';
import { Card } from '../atoms/Card_1';
import { Avatar } from '../atoms/Avatar_1';
import { Badge } from '../atoms/Badge_1';
import { Button } from '../atoms/Button_1';
import { Icon } from '../atoms/Icon_1';
import { useGetDelegationsQuery, useCreateDelegationMutation, useDeleteDelegationMutation } from '../../features/delegations/delegationsApi_3';
import { useGetUsersQuery } from '../../features/users/usersApi_2';
import { delegationsSlice } from '../../features/delegations/delegationsSlice_4';
import { useFilters } from '../../hooks/useFilters_5';
import { useMutationAction } from '../../hooks/useMutationAction_2';
import { useAppSelector } from '../../app/hooks_1';
import { selectCurrentUser } from '../../features/auth/authSlice_1';
import { cx } from '../../utils/cx_1';
import { formatDate, plural } from '../../utils/format_1';

/** active | scheduled | ended + elapsed fraction of the window */
export function windowState(d, now = Date.now()) {
  const s = new Date(d.startDate).getTime();
  const e = new Date(d.endDate).getTime() + 86399999;
  if (now < s) return { state: 'scheduled', pct: 0 };
  if (now > e) return { state: 'ended', pct: 1 };
  return { state: 'active', pct: (now - s) / Math.max(1, e - s) };
}

export function DelegationCard({ d, meId, onEnd }) {
  const { state, pct } = windowState(d);
  const given = d.delegator?.id === meId;
  return (
    <article className={cx('dlg-card', state === 'active' && 'dlg-card--active')} data-component="DelegationCard">
      <div className="row-between">
        <div className="dlg-card__people">
          <span className="row" style={{ gap: 8 }}><Avatar name={d.delegator?.name} size="sm" away={state === 'active'} /><strong>{given ? 'You' : d.delegator?.name}</strong></span>
          <Icon name="arrow-right" size={16} className="dlg-card__arrow" />
          <span className="row" style={{ gap: 8 }}><Avatar name={d.delegate?.name} size="sm" /><strong>{given ? d.delegate?.name : 'You'}</strong></span>
        </div>
        <Badge tone={state === 'active' ? 'success' : state === 'scheduled' ? 'info' : 'outline'} size="sm" dot>{state === 'active' ? 'Active' : state === 'scheduled' ? 'Scheduled' : 'Ended'}</Badge>
      </div>
      <div className="dlg-card__dates"><Icon name="calendar-range" size={16} /> {formatDate(d.startDate)} – {formatDate(d.endDate)}{d.reason ? ` · ${d.reason}` : ''}</div>
      <div className="window-bar" role="progressbar" aria-label="Delegation window elapsed" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100}><span className="window-bar__fill" style={{ width: `${pct * 100}%` }} /></div>
      <div className="dlg-card__foot">
        <span>{d.actedOnBehalf ? `${plural(d.actedOnBehalf, 'decision')} made ${given ? 'for you' : 'on their behalf'}` : 'No decisions made yet'}</span>
        {given && state !== 'ended' && <Button variant="ghost" size="sm" icon={state === 'active' ? 'ban' : 'trash'} onClick={() => onEnd(d)}>{state === 'active' ? 'End now' : 'Remove'}</Button>}
      </div>
    </article>
  );
}

export function DelegationsPage() {
  const me = useAppSelector(selectCurrentUser);
  const { filters, queryArgs, set } = useFilters({ slice: delegationsSlice });
  const { data, isLoading, error, refetch } = useGetDelegationsQuery(queryArgs);
  const [open, setOpen] = useState(false);
  const [ending, setEnding] = useState(null);
  const { data: people } = useGetUsersQuery({ size: 100 }, { skip: !open });
  const [createTrigger] = useCreateDelegationMutation();
  const [remove, { isLoading: removing }] = useDeleteDelegationMutation();
  const create = useMutationAction(createTrigger, (d) => `Delegation to ${d.delegate?.name || 'your delegate'} saved`);
  useEffect(() => { document.title = 'Delegations · ApproveIt'; }, []);

  const items = data?.items || [];
  const activeGiven = items.find((d) => d.delegator?.id === me?.id && windowState(d).state === 'active');

  return (
    <div data-atomic="page" data-component="DelegationsPage">
      <PageHeader title="Delegations" subtitle="Let someone approve on your behalf while you’re away." actions={<Button icon="plus" onClick={() => setOpen(true)}>New delegation</Button>} />
      <div className="dlg-layout">
        <div>
          <div style={{ marginBottom: 16 }}>
            <Tabs label="Delegations" value={filters.scope || 'all'} onChange={(scope) => set({ scope })} tabs={[{ value: 'all', label: 'All' }, { value: 'given', label: 'Given by me' }, { value: 'received', label: 'Received' }]} idPrefix="dlg" />
          </div>
          {error ? <ErrorState onRetry={refetch} /> : isLoading ? <div className="card"><ListSkeleton rows={3} /></div> : !items.length ? (
            <div className="card"><EmptyState icon="arrow-right-left" title="No delegations" text="Going on leave? Delegate your approvals so requests don’t wait for you." actions={<Button icon="plus" onClick={() => setOpen(true)}>New delegation</Button>} /></div>
          ) : (
            <div className="stack" style={{ gap: 12 }}>
              {items.map((d) => <DelegationCard key={d.id} d={d} meId={me?.id} onEnd={setEnding} />)}
              <Pagination page={data.page} size={data.size} totalItems={data.totalItems} totalPages={data.totalPages} onPage={(page) => set({ page })} bare />
            </div>
          )}
        </div>
        <aside className="stack" style={{ gap: 16 }}>
          <Card title={activeGiven ? 'You’re delegating now' : 'How delegation works'}>
            {activeGiven ? (
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}><strong style={{ color: 'var(--text-primary)' }}>{activeGiven.delegate?.name}</strong> can act on your requests until {formatDate(activeGiven.endDate)}. You can still act yourself.</p>
            ) : (
              <ul className="stack" style={{ gap: 12, fontSize: 13.5, color: 'var(--text-secondary)' }}>
                <li className="row" style={{ gap: 10, alignItems: 'flex-start' }}><Icon name="user-check" size={18} /> Pick a Manager or HR colleague and the dates you’re away.</li>
                <li className="row" style={{ gap: 10, alignItems: 'flex-start' }}><Icon name="inbox" size={18} /> Your waiting requests show in their “Delegated to me” tab.</li>
                <li className="row" style={{ gap: 10, alignItems: 'flex-start' }}><Icon name="history" size={18} /> Every decision records both names in the audit trail.</li>
              </ul>
            )}
          </Card>
        </aside>
      </div>
      {open && <DelegationDialog open={open} onClose={() => setOpen(false)} people={people?.items || []} selfId={me?.id} onSubmit={create} />}
      <ConfirmDialog
        open={Boolean(ending)}
        onClose={() => setEnding(null)}
        onConfirm={async () => { await remove(ending.id).unwrap(); setEnding(null); }}
        loading={removing}
        title={ending && windowState(ending).state === 'active' ? 'End this delegation now?' : 'Remove this delegation?'}
        description={ending && `${ending.delegate?.name} will stop seeing your requests immediately.`}
        confirmLabel={ending && windowState(ending).state === 'active' ? 'End delegation' : 'Remove'}
        variant="danger"
        icon="arrow-right-left"
      />
    </div>
  );
}

export default DelegationsPage;
