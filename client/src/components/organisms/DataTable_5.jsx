/**
 * @atomic organism
 * @component DataTable
 * @spec Tables (pages 11, 20, 41–43): sticky header, sortable columns (aria-sort), 52 px rows, clickable rows
 *       (Enter opens), numeric columns right-aligned; under 768 px every row becomes a card via `renderCard`.
 *       Loading = skeleton rows, empty = EmptyState, error = ErrorState with retry. Pagination footer.
 * @composedOf molecules/Pagination, molecules/EmptyState, molecules/ErrorState, atoms/Skeleton, atoms/Icon
 */
import { Icon } from '../atoms/Icon_1';
import { Skeleton } from '../atoms/Skeleton_5';
import { Pagination } from '../molecules/Pagination_5';
import { ErrorState, ListSkeleton } from '../molecules/EmptyState_5';
import { useMediaQuery, BREAKPOINTS } from '../../hooks/useMediaQuery_5';
import { cx } from '../../utils/cx_1';

/** "createdAt,desc" → { field, dir } */
export const parseSort = (sort = '') => { const [field, dir = 'asc'] = sort.split(','); return { field, dir }; };
export const nextSort = (sort, field) => { const s = parseSort(sort); return `${field},${s.field === field && s.dir === 'asc' ? 'desc' : 'asc'}`; };

/**
 * @param {{ columns: Array<{ key: string, header: React.ReactNode, render?: (row:object)=>React.ReactNode, sortKey?: string, num?: boolean, width?: string|number, className?: string }>,
 *   rows?: object[], rowKey?: (row:object)=>string, onRowClick?: (row:object)=>void, renderCard?: (row:object)=>React.ReactNode,
 *   loading?: boolean, error?: any, onRetry?: ()=>void, empty?: React.ReactNode, sort?: string, onSort?: (s:string)=>void,
 *   page?: { page:number, size:number, totalItems:number, totalPages:number }, onPage?: (p:number)=>void, onSize?: (s:number)=>void, caption?: string }} props
 */
export function DataTable({ columns, rows = [], rowKey = (r) => r.id, onRowClick, renderCard, loading, error, onRetry, empty, sort, onSort, page, onPage, onSize, caption, rowClassName }) {
  const mobile = useMediaQuery(BREAKPOINTS.mobile);
  const { field, dir } = parseSort(sort);
  const footer = page && onPage ? <Pagination {...page} onPage={onPage} onSize={onSize} bare={mobile && Boolean(renderCard)} /> : null;

  if (error) return <div className="table-card"><ErrorState onRetry={onRetry} /></div>;
  if (!loading && !rows.length) return <div className="table-card">{empty}</div>;

  if (mobile && renderCard) {
    return (
      <div data-atomic="organism" data-component="DataTable" data-layout="cards">
        {loading ? <div className="table-card"><ListSkeleton rows={4} /></div> : <div className="cardlist">{rows.map((r) => <div key={rowKey(r)}>{renderCard(r)}</div>)}</div>}
        {footer}
      </div>
    );
  }

  return (
    <div className="table-card" data-atomic="organism" data-component="DataTable" aria-busy={loading || undefined}>
      <div className="table-wrap">
        <table className="table">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr>
              {columns.map((c) => {
                const sorted = c.sortKey && field === c.sortKey;
                return (
                  <th key={c.key} scope="col" className={cx(c.num && 'num')} style={c.width ? { width: c.width } : undefined} aria-sort={sorted ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                    {c.sortKey && onSort ? (
                      <button type="button" className="table__sort" onClick={() => onSort(nextSort(sort, c.sortKey))} aria-sort={sorted ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                        {c.header}
                        <Icon name={sorted ? (dir === 'asc' ? 'chevron-up' : 'chevron-down') : 'arrow-up-down'} size={12} />
                      </button>
                    ) : c.header}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: 5 }, (_, i) => (
                <tr key={`sk${i}`}>{columns.map((c) => <td key={c.key}><Skeleton w={c.num ? 48 : `${50 + ((i * 17) % 40)}%`} /></td>)}</tr>
              ))
              : rows.map((r) => (
                <tr
                  key={rowKey(r)}
                  className={cx(onRowClick && 'is-clickable', rowClassName?.(r))}
                  onClick={onRowClick ? () => onRowClick(r) : undefined}
                  onKeyDown={onRowClick ? (e) => { if (e.key === 'Enter') onRowClick(r); } : undefined}
                  tabIndex={onRowClick ? 0 : undefined}
                >
                  {columns.map((c) => <td key={c.key} className={cx(c.num && 'num', c.className)}>{c.render ? c.render(r) : r[c.key]}</td>)}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {footer}
    </div>
  );
}

export default DataTable;
