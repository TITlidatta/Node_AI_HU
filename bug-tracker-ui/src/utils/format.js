const toDate = (value) => (value ? new Date(value) : null);

/** "Dec 12" */
export const formatShortDate = (value) =>
  toDate(value)?.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) ?? '—';

/** "Dec 12, 2024" */
export const formatDate = (value) =>
  toDate(value)?.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) ?? '—';

/** "Dec 13, 10:24 AM" */
export const formatDateTime = (value) =>
  toDate(value)?.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }) ?? '—';

export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
