import { getErrorMessage } from '../utils/axiosInstance';

/** Inline error box for a failed RTK Query request. */
export default function ErrorMessage({ error, prefix = 'Could not load data', onRetry }) {
  return (
    <div className="alert alert-error" role="alert">
      <span>
        {prefix}: {getErrorMessage(error)}
      </span>
      {onRetry && (
        <button type="button" className="btn btn-sm btn-ghost" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}
