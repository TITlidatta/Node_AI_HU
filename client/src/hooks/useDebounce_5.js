/**
 * @layer hook
 * @module useDebounce
 * @spec 2.4 useDebounce custom hook used by all search inputs (timer cleared on change/unmount)
 */
import { useEffect, useState } from 'react';

export const DEFAULT_DEBOUNCE_MS = 400;

export function useDebounce(value, delay = DEFAULT_DEBOUNCE_MS) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}
