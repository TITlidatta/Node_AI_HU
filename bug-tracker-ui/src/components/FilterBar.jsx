import { PRIORITIES, STATUSES, STATUS_LABELS } from '../utils/constants';

/** Status / priority / assignee dropdowns plus the search box for the bug list. */
export default function FilterBar({ filters, onFilterChange, search, onSearchChange, onClear, members = [] }) {
  const hasActive = Boolean(filters.status || filters.priority || filters.assignee || search);

  return (
    <div className="filter-bar">
      <select
        aria-label="Filter by status"
        value={filters.status}
        onChange={(e) => onFilterChange('status', e.target.value)}
      >
        <option value="">All statuses</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABELS[s]}
          </option>
        ))}
      </select>

      <select
        aria-label="Filter by priority"
        value={filters.priority}
        onChange={(e) => onFilterChange('priority', e.target.value)}
      >
        <option value="">All priorities</option>
        {PRIORITIES.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>

      <select
        aria-label="Filter by assignee"
        value={filters.assignee}
        onChange={(e) => onFilterChange('assignee', e.target.value)}
      >
        <option value="">Any assignee</option>
        <option value="me">Assigned to me</option>
        <option value="unassigned">Unassigned</option>
        {members
          .filter((m) => m.role === 'developer')
          .map((m) => (
            <option key={m._id} value={m._id}>
              {m.name}
            </option>
          ))}
      </select>

      <input
        type="search"
        className="filter-search"
        placeholder="Search bugs..."
        aria-label="Search bugs by title"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
      />

      {hasActive && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClear}>
          Clear
        </button>
      )}
    </div>
  );
}
