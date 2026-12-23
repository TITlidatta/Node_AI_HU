/**
 * @atomic organism
 * @component ApprovalPathPreview
 * @spec New Request side panel (pages 17–19): "Who will approve this" — the exact chain the request will take
 *       given the current days / amount (live from GET /workflows/preview), numbered nodes, approver avatar,
 *       condition & SLA chips, skipped conditional steps struck through, "Done" end node.
 *       No manager → amber notice (page 30); the server routes those steps to HR.
 * @composedOf atoms/Card, atoms/Avatar, atoms/Badge, atoms/Icon, atoms/Skeleton, molecules/AlertBanner
 */
import { Card } from '../atoms/Card_1';
import { Avatar } from '../atoms/Avatar_1';
import { Badge } from '../atoms/Badge_1';
import { Icon } from '../atoms/Icon_1';
import { Skeleton } from '../atoms/Skeleton_5';
import { AlertBanner } from '../molecules/AlertBanner_1';
import { cx } from '../../utils/cx_1';
import { conditionLabel, timeoutLabel } from '../../utils/format_1';
import { ROLE_LABELS } from '../../utils/constants_1';
import { useGetApprovalPreviewQuery } from '../../features/workflows/workflowsApi_2';
import { useDebounce } from '../../hooks/useDebounce_5';

const stepTitle = (s) => s.name || (s.approverType === 'REPORTING_MANAGER' ? 'Reporting manager' : `${ROLE_LABELS[s.role] || s.role} approval`);

/** Pure view of a preview payload (also used by tests and the builder's "Preview" card) */
export function ApprovalPath({ preview }) {
  if (!preview) return null;
  if (!preview.configured) return <AlertBanner tone="warning" title="No workflow yet">An admin hasn’t set up approvals for this request type, so it can’t be submitted.</AlertBanner>;
  return (
    <div className="path" data-component="ApprovalPath">
      {preview.steps.map((s, i) => (
        <div className="path__step" key={s.id}>
          <span className="path__node">{i + 1}</span>
          <div>
            <p className="path__name">{stepTitle(s)}</p>
            <div className="path__who">
              {s.approver ? <><Avatar name={s.approver.name} size="xs" /> {s.approver.name}</> : <span>{s.approverType === 'REPORTING_MANAGER' ? 'HR (no manager assigned)' : `Any ${ROLE_LABELS[s.role]}`}</span>}
            </div>
            <div className="path__meta">
              {s.condition && <Badge tone="primary" size="sm" icon="git-branch">{conditionLabel(s.condition)}</Badge>}
              <Badge tone="outline" size="sm" icon="timer">{timeoutLabel(s.timeoutMinutes)} SLA</Badge>
            </div>
          </div>
        </div>
      ))}
      {preview.skipped.map((s) => (
        <div className={cx('path__step', 'is-skipped')} key={s.id}>
          <span className="path__node"><Icon name="minus" size={14} /></span>
          <div>
            <p className="path__name">{stepTitle(s)}</p>
            <p className="t-small" style={{ color: 'var(--text-tertiary)' }}>Skipped — only {conditionLabel(s.condition).toLowerCase()}</p>
          </div>
        </div>
      ))}
      <div className="path__done"><Icon name="circle-check" size={18} /> Approved</div>
    </div>
  );
}

/** @param {{ type: string, days?: number, amount?: number }} props */
export function ApprovalPathPreview({ type, days = 0, amount = 0 }) {
  // Debounce a primitive key (a fresh object every render would never settle)
  const key = useDebounce(`${type}|${Number(days) || 0}|${Number(amount) || 0}`, 250);
  const [kType, kDays, kAmount] = key.split('|');
  const args = { type: kType, days: Number(kDays), amount: Number(kAmount) };
  const { data, isFetching, isError } = useGetApprovalPreviewQuery(args, { skip: !args.type });
  return (
    <Card title="Who will approve this" sub={data?.name || 'Approval path'} data-component="ApprovalPathPreview" aria-busy={isFetching}>
      {data && !data.hasManager && data.steps.some((s) => s.approverType === 'REPORTING_MANAGER') && (
        <div style={{ marginBottom: 14 }}>
          <AlertBanner tone="warning" title="You don’t have a manager yet">Manager steps go to HR until an admin assigns one.</AlertBanner>
        </div>
      )}
      {!data && !isError && (
        <div className="stack" style={{ gap: 12 }}>
          {[0, 1].map((i) => <div key={i} className="row" style={{ gap: 12 }}><Skeleton w={32} h={32} circle /><div className="skeleton-stack"><Skeleton w="60%" /><Skeleton w="40%" h={10} /></div></div>)}
        </div>
      )}
      {isError && <p className="t-small" style={{ color: 'var(--text-tertiary)' }}>The approval path couldn’t be loaded. You can still submit.</p>}
      <ApprovalPath preview={data} />
    </Card>
  );
}

export default ApprovalPathPreview;
