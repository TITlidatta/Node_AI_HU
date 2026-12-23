/**
 * @layer hook
 * @module useMediaQuery
 * @spec 5.3 Responsive behaviour (table → cards, nav → hamburger); listener removed on unmount
 */
import { useEffect, useState } from 'react';

export const BREAKPOINTS = { mobile: '(max-width: 767.98px)', tablet: '(max-width: 1023.98px)' };

export function useMediaQuery(query) {
  const get = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false);
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}
