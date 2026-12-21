import { STATUS_LABELS } from '../utils/constants';

export function StatusBadge({ status }) {
  return <span className={`badge status-${status}`}>{STATUS_LABELS[status] ?? status}</span>;
}

export function PriorityBadge({ priority }) {
  return <span className={`badge priority-${priority}`}>{priority}</span>;
}

export function RoleBadge({ role }) {
  return <span className={`badge role-${role}`}>{role}</span>;
}

export function TagChip({ tag }) {
  return (
    <span className="tag-chip" style={{ '--tag-color': tag.color || '#6b7280' }}>
      {tag.name}
    </span>
  );
}
