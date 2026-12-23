/**
 * @atomic molecule
 * @component EmptyState · ErrorState · ListSkeleton
 * @spec Global states (pages 22–24): illustrated empty states that say what to do next ("Inbox zero",
 *       "No requests yet", "No results for these filters"), inline error with retry, and skeletons
 *       shaped like the real layout
 * @composedOf atoms/Icon, atoms/Button, atoms/Skeleton
 */
import { Icon } from '../atoms/Icon_1';
import { Button } from '../atoms/Button_1';
import { Skeleton } from '../atoms/Skeleton_5';
import { cx } from '../../utils/cx_1';

/** @param {{ icon?: string, tone?: 'primary'|'success'|'neutral'|'error'|'warning', title: string, text?: React.ReactNode, actions?: React.ReactNode, compact?: boolean }} props */
export function EmptyState({ icon = 'inbox', tone = 'primary', title, text, actions, compact = false }) {
  return (
    <div className={cx('empty', compact && 'empty--compact')} data-atomic="molecule" data-component="EmptyState">
      <div className={cx('empty__art', tone !== 'primary' && `empty__art--${tone}`)} aria-hidden="true"><Icon name={icon} size={compact ? 28 : 36} strokeWidth={1.6} /></div>
      <h3 className="empty__title">{title}</h3>
      {text && <p className="empty__text">{text}</p>}
      {actions && <div className="empty__actions">{actions}</div>}
    </div>
  );
}

/** @param {{ title?: string, text?: string, onRetry?: () => void, compact?: boolean, retrying?: boolean }} props */
export function ErrorState({ title = 'We couldn’t load this', text = 'Something went wrong while fetching the data. Your work is safe — try again.', onRetry, compact = false, retrying = false }) {
  return (
    <EmptyState
      icon="circle-alert"
      tone="error"
      title={title}
      text={text}
      compact={compact}
      actions={onRetry && <Button variant="secondary" icon="refresh-cw" onClick={onRetry} loading={retrying} loadingText="Retrying">Try again</Button>}
    />
  );
}

/** Rows shaped like a list item (avatar · two lines · pill) */
export function ListSkeleton({ rows = 5, label = 'Loading' }) {
  return (
    <div role="status" aria-label={label} data-component="ListSkeleton">
      {Array.from({ length: rows }, (_, i) => (
        <div className="skeleton-row" key={i}>
          <Skeleton w={36} h={36} circle />
          <div className="skeleton-stack">
            <Skeleton w={`${50 + ((i * 13) % 30)}%`} h={12} />
            <Skeleton w={`${30 + ((i * 7) % 20)}%`} h={10} />
          </div>
          <Skeleton w={72} h={22} />
        </div>
      ))}
      <span className="sr-only">{label}</span>
    </div>
  );
}

export default EmptyState;
