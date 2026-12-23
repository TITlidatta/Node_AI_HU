/**
 * @atomic organism
 * @component ConflictNotice
 * @spec Delegated view & conflict (page 30): when two people act at once the loser sees
 *       "Someone already acted on this" — who decided and when, nothing was changed by you; Refresh
 * @composedOf atoms/Icon, atoms/Avatar, atoms/Button, atoms/StatusBadge
 */
import { Icon } from '../atoms/Icon_1';
import { Avatar } from '../atoms/Avatar_1';
import { Button } from '../atoms/Button_1';
import { StatusBadge } from '../atoms/Badge_1';
import { formatDateTime } from '../../utils/format_1';

/** @param {{ message?: string, latest?: { actor?: {name:string}, toStatus?: string, createdAt?: string, action?: string }, onRefresh: () => void, onDismiss?: () => void }} props */
export function ConflictNotice({ message, latest, onRefresh, onDismiss }) {
  return (
    <div className="conflict" role="alert" data-atomic="organism" data-component="ConflictNotice">
      <Icon name="triangle-alert" size={22} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <p className="conflict__title">Someone already acted on this request</p>
        <p className="conflict__text">{message || 'It changed while you were looking at it.'} Your decision was not saved.</p>
        {latest?.actor && (
          <div className="conflict__who">
            <Avatar name={latest.actor.name} size="xs" />
            <span><strong>{latest.actor.name}</strong> · {formatDateTime(latest.createdAt)}</span>
            {latest.toStatus && <StatusBadge status={latest.toStatus} size="sm" />}
          </div>
        )}
        <div className="conflict__actions">
          <Button size="sm" icon="refresh-cw" onClick={onRefresh}>See latest</Button>
          {onDismiss && <Button size="sm" variant="ghost" onClick={onDismiss}>Dismiss</Button>}
        </div>
      </div>
    </div>
  );
}

export default ConflictNotice;
