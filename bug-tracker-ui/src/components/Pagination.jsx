/** Prev / page numbers / Next. Previous is disabled on page 1. */
export default function Pagination({ page, totalPages, onPageChange, disabled = false }) {
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);
  // Keep the strip short for large lists: first, last and a window around the current page.
  const visible = pages.filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 2);

  return (
    <nav className="pagination" aria-label="Bug list pages">
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={() => onPageChange(page - 1)}
        disabled={disabled || page <= 1}
      >
        ← Prev
      </button>
      {visible.map((p, i) => (
        <span key={p} className="page-item">
          {i > 0 && p - visible[i - 1] > 1 && <span className="muted">…</span>}
          <button
            type="button"
            className={`btn btn-sm ${p === page ? 'btn-primary' : 'btn-ghost'}`}
            aria-current={p === page ? 'page' : undefined}
            onClick={() => onPageChange(p)}
            disabled={disabled}
          >
            {p}
          </button>
        </span>
      ))}
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={() => onPageChange(page + 1)}
        disabled={disabled || page >= totalPages}
      >
        Next →
      </button>
    </nav>
  );
}
