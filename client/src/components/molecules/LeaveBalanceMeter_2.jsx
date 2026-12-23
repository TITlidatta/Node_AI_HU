/**
 * @atomic molecule
 * @component LeaveBalanceMeter
 * @spec Leave balance card (pages 15, 17): available days big number, segmented bar
 *       (used · pending · this request · free) with a legend; warns when the request exceeds what's left
 */
/**
 * @param {{ total: number, used?: number, pending?: number, request?: number, available?: number, compact?: boolean }} props
 */
export function LeaveBalanceMeter({ total = 0, used = 0, pending = 0, request = 0, available, compact = false }) {
  const free = available ?? Math.max(0, total - used - pending);
  const cap = Math.max(total, used + pending + request, 1);
  const pct = (n) => `${Math.max(0, (n / cap) * 100)}%`;
  const req = Math.min(request, free);
  const over = request > free;
  return (
    <div className="meter" data-atomic="molecule" data-component="LeaveBalanceMeter">
      <div className="meter__head">
        <div>
          <span className="meter__big">{Math.max(0, free - req)}</span>
          <span className="meter__unit">of {total} days {request ? 'left after this' : 'available'}</span>
        </div>
      </div>
      <div className="meter__bar" role="img" aria-label={`${used} used, ${pending} pending, ${request} in this request, ${Math.max(0, free - req)} left of ${total}`}>
        {used > 0 && <span className="meter__seg meter__seg--used" style={{ width: pct(used) }} />}
        {pending > 0 && <span className="meter__seg meter__seg--pending" style={{ width: pct(pending) }} />}
        {req > 0 && <span className="meter__seg meter__seg--request" style={{ width: pct(req) }} />}
      </div>
      {!compact && (
        <div className="meter__legend">
          <span><i style={{ background: 'var(--primary-600)' }} /> Used {used}</span>
          <span><i style={{ background: 'var(--status-pending-dot)' }} /> Pending {pending}</span>
          {request > 0 && <span><i style={{ background: 'var(--primary-300)' }} /> This request {request}</span>}
        </div>
      )}
      {over && <p className="field__error" style={{ marginTop: 8 }} role="alert">This request needs {request} days but only {free} are available.</p>}
    </div>
  );
}

export default LeaveBalanceMeter;
