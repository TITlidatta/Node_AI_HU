/**
 * @layer hook
 * @module useInfiniteList
 * @spec Brownie: Infinite scroll (page 63) — pages are appended as a sentinel scrolls into view
 *       (IntersectionObserver), with "Load more" as the keyboard / no-JS fallback; resets when filters change
 */
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Feed it the current page's query result; it returns the page to request next and the merged items.
 * @param {{ data?: { items: any[], page: number, totalPages: number }, isFetching: boolean, resetKey?: any }} opts
 */
export function useInfiniteList({ data, isFetching, resetKey }) {
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const sentinelRef = useRef(null);

  useEffect(() => { setPage(1); setItems([]); }, [resetKey]);

  useEffect(() => {
    if (!data) return;
    setItems((prev) => {
      if (data.page === 1) return data.items;
      const seen = new Set(prev.map((i) => i.id));
      return [...prev, ...data.items.filter((i) => !seen.has(i.id))];
    });
  }, [data]);

  const hasMore = Boolean(data && data.page < data.totalPages);
  const loadMore = useCallback(() => { if (hasMore && !isFetching) setPage((p) => p + 1); }, [hasMore, isFetching]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((entries) => { if (entries[0].isIntersecting) loadMore(); }, { rootMargin: '200px' });
    io.observe(node);
    return () => io.disconnect();
  }, [loadMore]);

  return { page, items, hasMore, loadMore, sentinelRef };
}
