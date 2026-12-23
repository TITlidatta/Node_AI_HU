/**
 * @atomic organism
 * @component StepCard
 * @spec Workflow builder (pages 35–36): numbered, draggable step card — editable name, approver
 *       (Reporting manager | Role → Manager/HR/Admin), optional condition (field · operator · value),
 *       SLA timeout (value + hours/minutes), move up/down (keyboard alternative to drag), delete
 * @composedOf atoms/Select, atoms/TextInput, atoms/IconButton, atoms/Badge, atoms/Switch, molecules/FormField
 */
import { Select, TextInput, Switch } from '../atoms/Input_1';
import { IconButton } from '../atoms/Button_1';
import { Icon } from '../atoms/Icon_1';
import { Badge } from '../atoms/Badge_1';
import { FormField } from '../molecules/FormField_1';
import { cx } from '../../utils/cx_1';
import { APPROVER_ROLES, ROLE_LABELS, CONDITION_FIELDS_BY_TYPE, CONDITION_FIELD_LABELS, OPERATOR_SYMBOLS } from '../../utils/constants_1';
import { conditionLabel } from '../../utils/format_1';

const APPROVER_OPTIONS = [
  { value: 'REPORTING_MANAGER', label: 'Reporting manager' },
  ...APPROVER_ROLES.map((r) => ({ value: `ROLE:${r}`, label: `Role · ${ROLE_LABELS[r]}` })),
];
const OPERATOR_OPTIONS = Object.entries(OPERATOR_SYMBOLS).map(([value, label]) => ({ value, label }));
const UNIT_OPTIONS = [{ value: 'HOURS', label: 'hours' }, { value: 'MINUTES', label: 'minutes' }];

/**
 * @param {{ step: object, index: number, count: number, requestType: string, errors?: Record<string,string>,
 *   onChange: (patch: object) => void, onRemove: () => void, onMove: (dir: -1|1) => void,
 *   drag?: { dragging: boolean, over: boolean, handlers: object } }} props
 */
export function StepCard({ step, index, count, requestType, errors = {}, onChange, onRemove, onMove, drag = {} }) {
  const approverValue = step.approverType === 'ROLE' ? `ROLE:${step.role}` : 'REPORTING_MANAGER';
  const fields = CONDITION_FIELDS_BY_TYPE[requestType] || ['days'];
  const hasCondition = Boolean(step.condition);
  const invalid = Object.keys(errors).length > 0;
  return (
    <article
      className={cx('step-card', drag.dragging && 'is-dragging', drag.over && 'is-drop-target', invalid && 'is-invalid')}
      aria-label={`Step ${index + 1}${step.name ? `: ${step.name}` : ''}`}
      data-atomic="organism"
      data-component="StepCard"
      {...(drag.handlers || {})}
    >
      <div className="step-card__head">
        <span className="step-card__grip" aria-hidden="true" title="Drag to reorder"><Icon name="grip-vertical" size={18} /></span>
        <span className="step-card__num">{index + 1}</span>
        <div className="step-card__title">
          <input aria-label={`Step ${index + 1} name`} value={step.name} maxLength={60} placeholder={step.approverType === 'ROLE' ? `${ROLE_LABELS[step.role]} approval` : 'Manager approval'} onChange={(e) => onChange({ name: e.target.value })} />
        </div>
        <div className="step-card__tools">
          <IconButton icon="arrow-up" label={`Move step ${index + 1} up`} variant="ghost" size="sm" disabled={index === 0} onClick={() => onMove(-1)} />
          <IconButton icon="arrow-up" label={`Move step ${index + 1} down`} variant="ghost" size="sm" disabled={index === count - 1} onClick={() => onMove(1)} style={{ transform: 'rotate(180deg)' }} />
          <IconButton icon="trash" label={`Delete step ${index + 1}`} variant="ghost" size="sm" disabled={count === 1} onClick={onRemove} />
        </div>
      </div>

      <div className="step-card__grid">
        <FormField label="Approver" error={errors.approver}>
          <Select
            value={approverValue}
            options={APPROVER_OPTIONS}
            icon={step.approverType === 'ROLE' ? 'users' : 'user-check'}
            onChange={(e) => {
              const v = e.target.value;
              onChange(v === 'REPORTING_MANAGER' ? { approverType: 'REPORTING_MANAGER', role: null } : { approverType: 'ROLE', role: v.split(':')[1] });
            }}
          />
        </FormField>
        <FormField label="Escalate after" error={errors.timeout}>
          <div className="step-card__timeout">
            <TextInput
              aria-label={`Step ${index + 1} timeout`}
              inputMode="numeric"
              value={step.timeout.value}
              icon="timer"
              invalid={Boolean(errors.timeout)}
              onChange={(e) => onChange({ timeout: { ...step.timeout, value: e.target.value.replace(/\D/g, '') } })}
            />
            <Select aria-label={`Step ${index + 1} timeout unit`} value={step.timeout.unit} options={UNIT_OPTIONS} onChange={(e) => onChange({ timeout: { ...step.timeout, unit: e.target.value } })} />
          </div>
        </FormField>
      </div>

      <div>
        <div className="row-between" style={{ marginBottom: hasCondition ? 10 : 0 }}>
          <span className="row" style={{ gap: 10, fontWeight: 600, fontSize: 13.5 }}>
            <Switch
              checked={hasCondition}
              label={`Only run step ${index + 1} when a condition is met`}
              onChange={(on) => onChange({ condition: on ? { field: fields[0], operator: 'gt', value: fields[0] === 'amount' ? 5000 : 3 } : null })}
            />
            Only when…
          </span>
          {!hasCondition && <Badge tone="outline" size="sm">Always runs</Badge>}
        </div>
        {hasCondition && (
          <>
            <div className="step-card__cond">
              <Select aria-label="Condition field" value={step.condition.field} options={fields.map((f) => ({ value: f, label: CONDITION_FIELD_LABELS[f] }))} onChange={(e) => onChange({ condition: { ...step.condition, field: e.target.value } })} />
              <Select aria-label="Condition operator" value={step.condition.operator} options={OPERATOR_OPTIONS} onChange={(e) => onChange({ condition: { ...step.condition, operator: e.target.value } })} />
              <TextInput
                aria-label="Condition value"
                inputMode="decimal"
                prefix={step.condition.field === 'amount' ? '₹' : undefined}
                value={step.condition.value}
                invalid={Boolean(errors.condition)}
                onChange={(e) => onChange({ condition: { ...step.condition, value: e.target.value.replace(/[^\d.]/g, '') } })}
              />
            </div>
            {errors.condition ? <p className="field__error" style={{ marginTop: 6 }}>{errors.condition}</p> : <p className="field__hint" style={{ marginTop: 6 }}>{conditionLabel({ ...step.condition, value: Number(step.condition.value) || 0 })} — otherwise this step is skipped.</p>}
          </>
        )}
      </div>
    </article>
  );
}

export default StepCard;
