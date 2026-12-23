/**
 * @atomic page
 * @component WorkflowsPage
 * @spec Admin · Workflows (page 34) · route /admin/workflows (Admin): one card per request type — chain
 *       preview (Manager → HR), step count, conditional steps, in-flight requests, last updated, Edit;
 *       missing types show a dashed "Set up" card
 * @composedOf templates/PageHeader, atoms/Badge, atoms/Icon, atoms/Skeleton, molecules/ErrorState
 */
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../templates/PageHeader_1';
import { Badge } from '../atoms/Badge_1';
import { Icon } from '../atoms/Icon_1';
import { Skeleton } from '../atoms/Skeleton_5';
import { ErrorState } from '../molecules/EmptyState_5';
import { useGetWorkflowsQuery } from '../../features/workflows/workflowsApi_2';
import { REQUEST_TYPES, REQUEST_TYPE_LONG, REQUEST_TYPE_ICONS, ROLE_LABELS } from '../../utils/constants_1';
import { formatDate, conditionLabel, plural } from '../../utils/format_1';

const stepShort = (s) => (s.approverType === 'ROLE' ? ROLE_LABELS[s.role] : 'Manager');

export function WorkflowCard({ type, workflow }) {
  const slug = type.toLowerCase();
  if (!workflow) {
    return (
      <Link to={`/admin/workflows/${slug}`} className="wf-card wf-card--empty" data-component="WorkflowCard">
        <span className={`wf-card__icon mini-row__icon--${slug}`}><Icon name={REQUEST_TYPE_ICONS[type]} size={20} /></span>
        <p className="wf-card__name">{REQUEST_TYPE_LONG[type]}</p>
        <p className="wf-card__sub">No workflow yet — requests of this type can’t be raised.</p>
        <span className="btn btn--secondary btn--sm"><Icon name="plus" size={16} /> Set up workflow</span>
      </Link>
    );
  }
  const conditional = workflow.steps.filter((s) => s.condition);
  return (
    <article className="wf-card" data-component="WorkflowCard">
      <div className="wf-card__top">
        <span className={`wf-card__icon mini-row__icon--${slug}`}><Icon name={REQUEST_TYPE_ICONS[type]} size={20} /></span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <p className="wf-card__name">{workflow.name}</p>
          <p className="wf-card__sub">{REQUEST_TYPE_LONG[type]} · {plural(workflow.steps.length, 'step')}</p>
        </div>
        <Badge tone="success" size="sm" dot>Active</Badge>
      </div>
      <div className="wf-card__chain" aria-label="Approval chain">
        {workflow.steps.map((s, i) => (
          <span key={s.id} className="row" style={{ gap: 6 }}>
            {i > 0 && <Icon name="arrow-right" size={14} className="wf-card__arrow" />}
            <Badge tone={s.condition ? 'primary' : 'outline'} size="sm">{stepShort(s)}{s.condition ? ` · ${conditionLabel(s.condition).replace('If ', '')}` : ''}</Badge>
          </span>
        ))}
      </div>
      {conditional.length > 0 && <p className="t-small" style={{ color: 'var(--text-tertiary)' }}><Icon name="git-branch" size={13} /> {plural(conditional.length, 'conditional step')}</p>}
      <div className="wf-card__foot">
        <span>{workflow.inProgress ? `${workflow.inProgress} in flight` : 'No requests in flight'} · Updated {formatDate(workflow.updatedAt)}</span>
        <Link to={`/admin/workflows/${slug}`} className="btn btn--secondary btn--sm"><Icon name="pencil" size={14} /> Edit</Link>
      </div>
    </article>
  );
}

export function WorkflowsPage() {
  const { data, isLoading, error, refetch } = useGetWorkflowsQuery({ size: 10 });
  useEffect(() => { document.title = 'Workflows · ApproveIt'; }, []);
  const byType = Object.fromEntries((data?.items || []).map((w) => [w.requestType, w]));
  return (
    <div data-atomic="page" data-component="WorkflowsPage">
      <PageHeader title="Workflows" subtitle="Decide who approves each request type, in what order, and how fast." />
      {error ? <ErrorState onRetry={refetch} /> : (
        <div className="wf-grid">
          {isLoading ? REQUEST_TYPES.map((t) => <div key={t} className="wf-card"><Skeleton w="60%" h={16} /><Skeleton w="80%" /><Skeleton w="40%" /></div>) : REQUEST_TYPES.map((t) => <WorkflowCard key={t} type={t} workflow={byType[t]} />)}
        </div>
      )}
    </div>
  );
}

export default WorkflowsPage;
