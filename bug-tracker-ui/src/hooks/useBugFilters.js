import { useCallback, useState } from 'react';

const INITIAL_FILTERS = { status: '', priority: '', assignee: '' };

/**
 * Status, priority and assignee filters as one object.
 * Usage: setFilter('status', 'open'). Search text is handled separately via useDebounce.
 */
export default function useBugFilters() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);

  const setFilter = useCallback((key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  const clearFilters = useCallback(() => setFilters(INITIAL_FILTERS), []);

  return { filters, setFilter, clearFilters };
}
