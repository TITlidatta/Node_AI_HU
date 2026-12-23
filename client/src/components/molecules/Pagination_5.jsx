/**
 * @atomic molecule
 * @component Pagination
 * @spec Tables (page 11): "Showing 1–10 of 48", numbered pages with ellipsis, prev / next, rows-per-page
 * @composedOf atoms/Icon, atoms/Select
 */
import { Icon } from '../atoms/Icon_1';
import { Select } from '../atoms/Input_1';
import { cx } from '../../utils/cx_1';
import { PAGE_SIZES } from '../../utils/constants_1';

/** Page numbers with gaps: [1, '…', 4, 5, 6, '…', 12] */
export function pageList(page, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, page - 1, page, page + 1].filter((p) => p >= 1 && p <= total));
  const sorted = [...set].sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push('…');
    out.push(p);
  });
  return out;
}

/** @param {{ page: number, size: number, totalItems: number, totalPages: number, onPage: (p:number)=>void, onSize?: (s:number)=>void, bare?: boolean }} props */
export function Pagination({ page, size, totalItems, totalPages, onPage, onSize, bare = false }) {
  if (!totalItems) return null;
  const from = (page - 1) * size + 1;
  const to = Math.min(totalItems, page * size);
  return (
    <nav className={cx('pagination', bare && 'pagination--bare')} aria-label="Pagination" data-atomic="molecule" data-component="Pagination">
      <span>Showing <strong>{from}–{to}</strong> of <strong>{totalItems}</strong></span>
      <div className="pagination__pages">
        <button type="button" className="pagination__page" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page"><Icon name="chevron-left" size={16} /></button>
        {pageList(page, totalPages).map((p, i) =>
          p === '…' ? <span key={`gap${i}`} aria-hidden="true">…</span> : (
            <button key={p} type="button" className="pagination__page" aria-current={p === page ? 'page' : undefined} onClick={() => onPage(p)}>{p}</button>
          )
        )}
        <button type="button" className="pagination__page" onClick={() => onPage(page + 1)} disabled={page >= totalPages} aria-label="Next page"><Icon name="chevron-right" size={16} /></button>
      </div>
      {onSize && (
        <label className="pagination__size">
          Rows
          <Select aria-label="Rows per page" value={String(size)} onChange={(e) => onSize(Number(e.target.value))} options={PAGE_SIZES.map((s) => ({ value: String(s), label: String(s) }))} />
        </label>
      )}
    </nav>
  );
}

export default Pagination;
