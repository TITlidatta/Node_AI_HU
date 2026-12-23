/**
 * @atomic page
 * @component UsersPage
 * @spec Admin · Users (page 38) · route /admin/users (Admin): search, role filter, "No manager" quick filter,
 *       table (name/email, role chip, reporting manager or amber "No manager", leave balance, joined) →
 *       cards on mobile; row opens the Edit user drawer (page 39) with the reporting-line tree (page 40)
 * @composedOf templates/PageHeader, organisms/FilterBar, organisms/DataTable, organisms/UserEditDrawer, atoms/RoleChip, atoms/Avatar, atoms/Badge
 */
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '../templates/PageHeader_1';
import { FilterBar } from '../organisms/FilterBar_5';
import { DataTable } from '../organisms/DataTable_5';
import { UserEditDrawer } from '../organisms/UserEditDrawer_2';
import { EmptyState } from '../molecules/EmptyState_5';
import { RoleChip, Badge } from '../atoms/Badge_1';
import { Avatar } from '../atoms/Avatar_1';
import { Button } from '../atoms/Button_1';
import { useGetUsersQuery, useUpdateUserMutation } from '../../features/users/usersApi_2';
import { useFilters, pickParams } from '../../hooks/useFilters_5';
import { useMutationAction } from '../../hooks/useMutationAction_2';
import { ROLE_LABELS, toOptions } from '../../utils/constants_1';
import { formatDate } from '../../utils/format_1';

const ManagerCell = ({ u }) => (u.manager ? <span className="user-cell"><Avatar name={u.manager.name} size="xs" />{u.manager.name}</span> : u.role === 'ADMIN' ? <span className="muted">—</span> : <Badge tone="warning" size="sm" icon="triangle-alert">No manager</Badge>);

export function UsersPage() {
  const [params] = useSearchParams();
  const { filters, queryArgs, set, reset, searchText, setSearchText, activeCount } = useFilters({ defaults: { sort: 'name,asc', role: '', hasManager: '' }, initial: pickParams(params, ['role', 'hasManager']) });
  const { data, isLoading, isFetching, error, refetch } = useGetUsersQuery(queryArgs);
  const { data: everyone } = useGetUsersQuery({ size: 100 });
  const [editing, setEditing] = useState(null);
  const [trigger] = useUpdateUserMutation();
  const update = useMutationAction(trigger, 'User updated');
  useEffect(() => { document.title = 'Users · ApproveIt'; }, []);

  const columns = [
    { key: 'name', header: 'Name', sortKey: 'name', render: (u) => <span className="table__person"><Avatar name={u.name} size="sm" /><span style={{ minWidth: 0 }}><span className="table__name" style={{ display: 'block' }}>{u.name}</span><span className="table__sub" style={{ display: 'block' }}>{u.email}</span></span></span> },
    { key: 'role', header: 'Role', sortKey: 'role', render: (u) => <RoleChip role={u.role} size="sm" /> },
    { key: 'manager', header: 'Reports to', render: (u) => <ManagerCell u={u} /> },
    { key: 'leave', header: 'Leave balance', num: true, sortKey: 'leaveBalance', render: (u) => `${u.leaveBalance} d` },
    { key: 'joined', header: 'Joined', sortKey: 'createdAt', render: (u) => <span className="muted">{formatDate(u.createdAt)}</span> },
    { key: 'edit', header: <span className="sr-only">Edit</span>, render: (u) => <Button variant="ghost" size="sm" icon="pencil" onClick={(e) => { e.stopPropagation(); setEditing(u); }} aria-label={`Edit ${u.name}`}>Edit</Button> },
  ];

  return (
    <div data-atomic="page" data-component="UsersPage">
      <PageHeader title="Users" subtitle={data ? `${data.totalItems} people · assign roles, reporting managers and leave.` : 'Assign roles, reporting managers and leave.'} />
      <FilterBar
        search={searchText}
        onSearch={setSearchText}
        searchPlaceholder="Search name or email"
        selects={[
          { key: 'role', label: 'Role', placeholder: 'All roles', options: toOptions(ROLE_LABELS) },
          { key: 'hasManager', label: 'Manager', placeholder: 'Any manager status', options: [{ value: 'false', label: 'No manager' }, { value: 'true', label: 'Has a manager' }] },
        ]}
        values={filters}
        onChange={set}
        onReset={reset}
      />
      <DataTable
        caption="Users"
        columns={columns}
        rows={data?.items}
        loading={isLoading || (isFetching && !data)}
        error={error}
        onRetry={refetch}
        empty={<EmptyState icon="users" tone="neutral" title={activeCount || filters.search ? 'No users match' : 'No users yet'} text="Try another name or clear the filters." actions={activeCount > 0 && <Button variant="secondary" onClick={reset}>Clear filters</Button>} />}
        sort={filters.sort}
        onSort={(sort) => set({ sort })}
        page={data && { page: data.page, size: data.size, totalItems: data.totalItems, totalPages: data.totalPages }}
        onPage={(page) => set({ page })}
        onSize={(size) => set({ size })}
        onRowClick={setEditing}
        renderCard={(u) => (
          <button type="button" className="rcard" style={{ textAlign: 'left', width: '100%', border: 0 }} onClick={() => setEditing(u)}>
            <div className="rcard__top"><span className="table__person"><Avatar name={u.name} size="sm" /><span><span className="rcard__title">{u.name}</span><br /><span className="t-small" style={{ color: 'var(--text-tertiary)' }}>{u.email}</span></span></span><RoleChip role={u.role} size="sm" withIcon={false} /></div>
            <div className="rcard__foot"><ManagerCell u={u} /><span>{u.leaveBalance} days leave</span></div>
          </button>
        )}
      />
      <UserEditDrawer user={editing} users={everyone?.items || []} onClose={() => setEditing(null)} onSave={(body) => update({ id: editing.id, ...body })} />
    </div>
  );
}

export default UsersPage;
