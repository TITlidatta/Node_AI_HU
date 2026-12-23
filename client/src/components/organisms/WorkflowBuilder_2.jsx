/**
 * @atomic organism
 * @component WorkflowBuilder
 * @spec Admin · Workflow builder (pages 35–37): Start → ordered step cards → Approved; drag-and-drop or
 *       arrow buttons to reorder, "Add step" (max 10), validation summary (≥1 step, ≥1 unconditional step,
 *       timeout 1–10000, condition value ≥ 0), "Try it" simulator showing which steps run for a sample
 *       days / amount, sticky save bar with unsaved-changes state; 409 version conflict handled by the page.
 * @composedOf organisms/StepCard, molecules/FormField, molecules/AlertBanner, atoms/TextInput, atoms/Button, atoms/Card, atoms/Badge
 */
import { useMemo, useRef, useState } from 'react';
import { StepCard } from './StepCard_2';
import { FormField } from '../molecules/FormField_1';
import { AlertBanner } from '../molecules/AlertBanner_1';
import { TextInput } from '../atoms/Input_1';
import { Button } from '../atoms/Button_1';
import { Card } from '../atoms/Card_1';
import { Badge } from '../atoms/Badge_1';
import { Icon } from '../atoms/Icon_1';
import { ROLE_LABELS, REQUEST_TYPE_LONG } from '../../utils/constants_1';
import { conditionLabel, timeoutLabel } from '../../utils/format_1';

export const MAX_STEPS = 10;
let seq = 0;
const key = () => `s${(seq += 1)}`;

export const newStep = (requestType) => ({ key: key(), name: '', approverType: 'REPORTING_MANAGER', role: null, condition: null, timeout: { value: '48', unit: 'HOURS' }, requestType });

/** API workflow → editable draft */
export const toDraft = (wf) => ({
  name: wf?.name || '',
  steps: (wf?.steps || []).map((s) => ({ key: key(), name: s.name || '', approverType: s.approverType, role: s.role || null, condition: s.condition ? { ...s.condition, value: String(s.condition.value) } : null, timeout: { value: String(s.timeout.value), unit: s.timeout.unit } })),
});

/** Draft → API body */
export const toBody = (draft) => ({
  name: draft.name.trim(),
  steps: draft.steps.map((s) => ({
    name: s.name.trim(),
    approverType: s.approverType,
    role: s.approverType === 'ROLE' ? s.role : null,
    condition: s.condition ? { field: s.condition.field, operator: s.condition.operator, value: Number(s.condition.value) } : null,
    timeout: { value: Number(s.timeout.value), unit: s.timeout.unit },
  })),
});

/** Same rules as the server's workflowService.assertStepRules + Joi schema */
export function validateDraft(draft) {
  const errors = { steps: {}, form: [] };
  if (!draft.name.trim() || draft.name.trim().length < 3) errors.name = 'Workflow name must be at least 3 characters';
  if (!draft.steps.length) errors.form.push('A workflow needs at least one step');
  if (draft.steps.length && draft.steps.every((s) => s.condition)) errors.form.push('At least one step must always run (no condition)');
  draft.steps.forEach((s, i) => {
    const e = {};
    const t = Number(s.timeout.value);
    if (!s.timeout.value || !Number.isInteger(t) || t < 1 || t > 10000) e.timeout = 'Timeout must be a whole number from 1 to 10000';
    if (s.condition && (s.condition.value === '' || Number.isNaN(Number(s.condition.value)) || Number(s.condition.value) < 0)) e.condition = 'Condition value must be 0 or more';
    if (s.approverType === 'ROLE' && !s.role) e.approver = 'Choose a role';
    if (Object.keys(e).length) errors.steps[i] = e;
  });
  return errors;
}
export const hasErrors = (e) => Boolean(e.name) || e.form.length > 0 || Object.keys(e.steps).length > 0;

const OPS = { gt: (a, b) => a > b, gte: (a, b) => a >= b, lt: (a, b) => a < b, lte: (a, b) => a <= b, eq: (a, b) => a === b };
export const runsFor = (step, sample) => !step.condition || OPS[step.condition.operator](Number(sample[step.condition.field] || 0), Number(step.condition.value));

const approverText = (s) => (s.approverType === 'ROLE' ? ROLE_LABELS[s.role] : 'Manager');

/**
 * @param {{ requestType: string, draft: object, onChange: (d: object) => void, onSave: () => void, onDiscard: () => void,
 *   dirty: boolean, saving: boolean, showErrors: boolean, lastSaved?: string }} props
 */
export function WorkflowBuilder({ requestType, draft, onChange, onSave, onDiscard, dirty, saving, showErrors }) {
  const errors = useMemo(() => validateDraft(draft), [draft]);
  const [dragIndex, setDragIndex] = useState(null);
  const [overIndex, setOverIndex] = useState(null);
  const [sample, setSample] = useState({ days: 5, amount: 6000 });
  const live = useRef(null);
  const field = requestType === 'EXPENSE' ? 'amount' : 'days';

  const setSteps = (steps) => onChange({ ...draft, steps });
  const patch = (i, p) => setSteps(draft.steps.map((s, j) => (j === i ? { ...s, ...p } : s)));
  const move = (from, to) => {
    if (to < 0 || to >= draft.steps.length || from === to) return;
    const steps = [...draft.steps];
    const [s] = steps.splice(from, 1);
    steps.splice(to, 0, s);
    setSteps(steps);
    if (live.current) live.current.textContent = `Step moved to position ${to + 1}`;
  };

  const dragHandlers = (i) => ({
    draggable: true,
    onDragStart: (e) => { setDragIndex(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); },
    onDragOver: (e) => { e.preventDefault(); setOverIndex(i); },
    onDragLeave: () => setOverIndex((o) => (o === i ? null : o)),
    onDrop: (e) => { e.preventDefault(); move(dragIndex ?? Number(e.dataTransfer.getData('text/plain')), i); setDragIndex(null); setOverIndex(null); },
    onDragEnd: () => { setDragIndex(null); setOverIndex(null); },
  });

  const visibleErrors = showErrors ? errors : { steps: {}, form: [] };

  return (
    <div data-atomic="organism" data-component="WorkflowBuilder">
      <div className="builder">
        <div>
          <div className="card" style={{ marginBottom: 20 }}>
            <FormField label="Workflow name" required error={visibleErrors.name}>
              <TextInput value={draft.name} maxLength={80} onChange={(e) => onChange({ ...draft, name: e.target.value })} placeholder={`${REQUEST_TYPE_LONG[requestType]} approval`} />
            </FormField>
          </div>
          {visibleErrors.form.length > 0 && <div style={{ marginBottom: 16 }}><AlertBanner tone="error" title="Fix these before saving">{visibleErrors.form.join(' · ')}</AlertBanner></div>}

          <div className="builder__canvas" aria-label="Approval steps">
            <span className="builder__start"><Icon name="send" size={14} /> Request submitted</span>
            {draft.steps.map((s, i) => (
              <div key={s.key}>
                <div className="builder__connector" aria-hidden="true" />
                <StepCard
                  step={s}
                  index={i}
                  count={draft.steps.length}
                  requestType={requestType}
                  errors={visibleErrors.steps[i]}
                  onChange={(p) => patch(i, p)}
                  onRemove={() => setSteps(draft.steps.filter((_, j) => j !== i))}
                  onMove={(dir) => move(i, i + dir)}
                  drag={{ dragging: dragIndex === i, over: overIndex === i && dragIndex !== i, handlers: dragHandlers(i) }}
                />
              </div>
            ))}
            <div className="builder__connector" aria-hidden="true" />
            <button type="button" className="builder__add" onClick={() => setSteps([...draft.steps, newStep(requestType)])} disabled={draft.steps.length >= MAX_STEPS}>
              <Icon name="plus" size={18} /> {draft.steps.length >= MAX_STEPS ? `Maximum ${MAX_STEPS} steps` : 'Add step'}
            </button>
            <div className="builder__connector" aria-hidden="true" />
            <span className="builder__end"><Icon name="circle-check" size={14} /> Approved</span>
          </div>
          <div ref={live} className="sr-only" aria-live="polite" />
        </div>

        <aside className="builder__side">
          <Card title="Summary" sub={`${draft.steps.length} ${draft.steps.length === 1 ? 'step' : 'steps'}`}>
            <ol className="path">
              {draft.steps.map((s, i) => (
                <li className="path__step" key={s.key}>
                  <span className="path__node">{i + 1}</span>
                  <div>
                    <p className="path__name">{s.name || `${approverText(s)} approval`}</p>
                    <div className="path__meta">
                      <Badge tone="outline" size="sm" icon={s.approverType === 'ROLE' ? 'users' : 'user-check'}>{approverText(s)}</Badge>
                      <Badge tone="outline" size="sm" icon="timer">{timeoutLabel(s.timeout.unit === 'HOURS' ? Number(s.timeout.value) * 60 : Number(s.timeout.value))}</Badge>
                      {s.condition && <Badge tone="primary" size="sm" icon="git-branch">{conditionLabel({ ...s.condition, value: Number(s.condition.value) || 0 })}</Badge>}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
          <Card title="Try it" sub="See which steps run for a sample request">
            <FormField label={field === 'amount' ? 'Amount (₹)' : 'Working days'}>
              <TextInput inputMode="numeric" value={sample[field]} onChange={(e) => setSample({ ...sample, [field]: e.target.value.replace(/[^\d.]/g, '') })} />
            </FormField>
            <ul className="stack" style={{ gap: 8, marginTop: 12 }}>
              {draft.steps.map((s, i) => {
                const runs = runsFor(s, sample);
                return (
                  <li key={s.key} className="row" style={{ gap: 8, fontSize: 13.5, opacity: runs ? 1 : 0.55 }}>
                    <Icon name={runs ? 'circle-check' : 'minus'} size={16} style={{ color: runs ? 'var(--success-fg)' : 'var(--text-tertiary)' }} />
                    <span style={{ textDecoration: runs ? 'none' : 'line-through' }}>{i + 1}. {s.name || `${approverText(s)} approval`}</span>
                  </li>
                );
              })}
            </ul>
          </Card>
        </aside>
      </div>

      <div className="builder__bar" role="region" aria-label="Save changes">
        <span className="row" style={{ gap: 8, fontSize: 13.5, color: dirty ? 'var(--warning-fg)' : 'var(--text-tertiary)', fontWeight: 600 }}>
          <Icon name={dirty ? 'circle-alert' : 'circle-check'} size={16} />
          {dirty ? 'Unsaved changes · new requests use the saved version' : 'All changes saved · in-flight requests keep the version they started with'}
        </span>
        <div className="row" style={{ gap: 10 }}>
          <Button variant="secondary" onClick={onDiscard} disabled={!dirty || saving}>Discard</Button>
          <Button onClick={onSave} loading={saving} loadingText="Saving" disabled={!dirty} icon="check">Save workflow</Button>
        </div>
      </div>
    </div>
  );
}

export default WorkflowBuilder;
