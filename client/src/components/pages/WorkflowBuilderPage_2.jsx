/**
 * @atomic page
 * @component WorkflowBuilderPage
 * @spec Admin · Workflow builder (pages 35–37) · route /admin/workflows/:type (leave | wfh | expense).
 *       Loads the type's workflow (or starts a new one with a manager step), validates like the server,
 *       saves with the version for optimistic locking; 409 → "Someone else saved this workflow" banner with
 *       Reload; leaving with unsaved changes asks first.
 * @composedOf templates/PageHeader, organisms/WorkflowBuilder, organisms/ConfirmDialog, molecules/AlertBanner, molecules/ErrorState
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '../templates/PageHeader_1';
import { WorkflowBuilder, toDraft, toBody, validateDraft, hasErrors, newStep } from '../organisms/WorkflowBuilder_2';
import { ConfirmDialog } from '../organisms/Modal_1';
import { AlertBanner } from '../molecules/AlertBanner_1';
import { ErrorState, ListSkeleton } from '../molecules/EmptyState_5';
import { Button } from '../atoms/Button_1';
import { NotFoundPage } from './SystemPages_1';
import { useGetWorkflowsQuery, useCreateWorkflowMutation, useUpdateWorkflowMutation } from '../../features/workflows/workflowsApi_2';
import { toastService } from '../../services/toastService_4';
import { REQUEST_TYPE_LONG } from '../../utils/constants_1';

export function WorkflowBuilderPage() {
  const { type: slug = '' } = useParams();
  const type = slug.toUpperCase();
  const valid = ['LEAVE', 'WFH', 'EXPENSE'].includes(type);
  const navigate = useNavigate();
  const { data, isLoading, error, refetch } = useGetWorkflowsQuery({ requestType: type }, { skip: !valid });
  const workflow = data?.items?.[0] || null;
  const initial = useMemo(() => (workflow ? toDraft(workflow) : { name: `${REQUEST_TYPE_LONG[type]} approval`, steps: [newStep(type)] }), [workflow, type]);
  const [draft, setDraft] = useState(initial);
  const [showErrors, setShowErrors] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [create, { isLoading: creating }] = useCreateWorkflowMutation();
  const [update, { isLoading: updating }] = useUpdateWorkflowMutation();

  useEffect(() => { setDraft(initial); setShowErrors(false); }, [initial]);
  useEffect(() => { document.title = `${REQUEST_TYPE_LONG[type] || 'Workflow'} workflow · ApproveIt`; }, [type]);
  const dirty = JSON.stringify(toBody(draft)) !== JSON.stringify(toBody(initial)) || !workflow;

  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const save = useCallback(async () => {
    setShowErrors(true);
    if (hasErrors(validateDraft(draft))) return;
    try {
      if (workflow) await update({ id: workflow.id, version: workflow.version, ...toBody(draft) }).unwrap();
      else await create({ requestType: type, ...toBody(draft) }).unwrap();
      toastService.success('Workflow saved. New requests use it from now on.');
      setShowErrors(false);
      setConflict(false);
    } catch (err) {
      if (err?.status === 409) setConflict(true);
    }
  }, [draft, workflow, update, create, type]);

  if (!valid) return <NotFoundPage />;
  return (
    <div data-atomic="page" data-component="WorkflowBuilderPage">
      <PageHeader
        breadcrumb={[{ label: 'Workflows', to: '/admin/workflows' }, { label: REQUEST_TYPE_LONG[type] }]}
        title={`${REQUEST_TYPE_LONG[type]} workflow`}
        subtitle="Steps run top to bottom. Conditional steps are skipped when their rule doesn’t match."
        actions={<Button variant="ghost" icon="arrow-left" onClick={() => (dirty && workflow ? setLeaving(true) : navigate('/admin/workflows'))}>All workflows</Button>}
      />
      {conflict && (
        <div style={{ marginBottom: 16 }}>
          <AlertBanner tone="warning" title="Someone else saved this workflow" action={<Button size="sm" variant="secondary" icon="refresh-cw" onClick={() => { setConflict(false); refetch(); }}>Reload</Button>}>Reload to see their version, then make your changes again.</AlertBanner>
        </div>
      )}
      {error ? <ErrorState onRetry={refetch} /> : isLoading ? <div className="card"><ListSkeleton rows={3} /></div> : (
        <WorkflowBuilder requestType={type} draft={draft} onChange={setDraft} onSave={save} onDiscard={() => { setDraft(initial); setShowErrors(false); }} dirty={dirty} saving={creating || updating} showErrors={showErrors} />
      )}
      <ConfirmDialog open={leaving} onClose={() => setLeaving(false)} onConfirm={() => navigate('/admin/workflows')} title="Discard unsaved changes?" description="Your edits to this workflow will be lost." confirmLabel="Discard" cancelLabel="Keep editing" variant="danger" icon="triangle-alert" tone="pending" />
    </div>
  );
}

export default WorkflowBuilderPage;
