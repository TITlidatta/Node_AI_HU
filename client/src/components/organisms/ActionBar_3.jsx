/**
 * @atomic organism
 * @component ActionBar
 * @spec Approver view (page 26): sticky bottom bar — context ("Step 1 of 2 · you're the approver" /
 *       "acting for Priya"), Send back (secondary) · Reject (danger) · Approve (success). Shortcuts A / R / S.
 *       Owner view: Edit & resubmit / Withdraw / Cancel leave depending on allowed actions.
 * @composedOf atoms/Button, atoms/Icon, atoms/Kbd
 */
import { useEffect } from 'react';
import { Button } from '../atoms/Button_1';
import { Icon } from '../atoms/Icon_1';

/**
 * @param {{ allowed: string[], onAction: (a: string) => void, info?: React.ReactNode, busy?: string|null, shortcuts?: boolean }} props
 */
export function ActionBar({ allowed = [], onAction, info, busy = null, shortcuts = true }) {
  const can = (a) => allowed.includes(a);
  const isApprover = can('APPROVE');
  useEffect(() => {
    if (!shortcuts || !isApprover) return undefined;
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) || document.querySelector('[aria-modal="true"]')) return;
      const map = { a: 'APPROVE', r: 'REJECT', s: 'SEND_BACK' };
      const action = map[e.key.toLowerCase()];
      if (action && can(action)) { e.preventDefault(); onAction(action); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shortcuts, isApprover, allowed, onAction]);

  const ownerActions = ['RESUBMIT', 'WITHDRAW', 'CANCEL'].filter(can);
  if (!isApprover && !ownerActions.length) return null;
  return (
    <div className="actionbar" role="region" aria-label="Actions" data-atomic="organism" data-component="ActionBar">
      <span className="actionbar__info">{info}</span>
      <div className="actionbar__buttons">
        {isApprover ? (
          <>
            {can('SEND_BACK') && <Button variant="secondary" icon="corner-up-left" onClick={() => onAction('SEND_BACK')} disabled={Boolean(busy)} aria-keyshortcuts="S">Send back</Button>}
            {can('REJECT') && <Button variant="danger" icon="circle-x" onClick={() => onAction('REJECT')} disabled={Boolean(busy)} aria-keyshortcuts="R">Reject</Button>}
            <Button variant="success" icon="check" onClick={() => onAction('APPROVE')} loading={busy === 'APPROVE'} loadingText="Approving" disabled={Boolean(busy) && busy !== 'APPROVE'} aria-keyshortcuts="A">Approve</Button>
          </>
        ) : (
          <>
            {can('WITHDRAW') && <Button variant="secondary" icon="corner-up-left" onClick={() => onAction('WITHDRAW')} disabled={Boolean(busy)}>Withdraw</Button>}
            {can('CANCEL') && <Button variant="danger" icon="ban" onClick={() => onAction('CANCEL')} disabled={Boolean(busy)}>Cancel leave</Button>}
            {can('RESUBMIT') && <Button icon="pencil" onClick={() => onAction('RESUBMIT')} disabled={Boolean(busy)}>Edit & resubmit</Button>}
          </>
        )}
      </div>
    </div>
  );
}

export function ShortcutHint() {
  return (
    <span className="kbd-hint" aria-hidden="true">
      <Icon name="keyboard" size={14} />
      <span><kbd className="kbd">A</kbd> approve</span>
      <span><kbd className="kbd">R</kbd> reject</span>
      <span><kbd className="kbd">S</kbd> send back</span>
    </span>
  );
}

export default ActionBar;
