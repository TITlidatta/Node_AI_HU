/**
 * @atomic organism
 * @component RequestForm
 * @spec New Request · Leave / WFH / Expense (pages 17–19) and Edit & resubmit (page 29):
 *       type cards → fields change by type; Leave & WFH: date range with working-day count ("Weekends and
 *       holidays are skipped"); Expense: amount (₹), category, expense date; reason with 500-char counter.
 *       Inline validation on blur/submit (same rules as the server); server field errors mapped back.
 *       No manager → warning (server routes manager steps to HR). Create mode keeps a local draft ("Draft saved"). Side panel: leave balance + live approval path.
 * @composedOf molecules/FormField, molecules/DateRangePicker, molecules/LeaveBalanceMeter, molecules/AlertBanner,
 *             atoms/TextInput, atoms/Textarea, atoms/Select, atoms/Button, atoms/Icon, organisms/ApprovalPathPreview
 */
import { useCallback, useEffect, useMemo } from 'react';
import { FormField } from '../molecules/FormField_1';
import { DateRangePicker } from '../molecules/DateRangePicker_2';
import { LeaveBalanceMeter } from '../molecules/LeaveBalanceMeter_2';
import { AlertBanner } from '../molecules/AlertBanner_1';
import { TextInput, Textarea, Select } from '../atoms/Input_1';
import { Button } from '../atoms/Button_1';
import { Card } from '../atoms/Card_1';
import { Icon } from '../atoms/Icon_1';
import { ApprovalPathPreview } from './ApprovalPathPreview_2';
import { useForm } from '../../hooks/useForm_1';
import { createValidator, rules } from '../../utils/validation_1';
import { workingDays, todayIso } from '../../utils/dates_2';
import { cx } from '../../utils/cx_1';
import { EXPENSE_CATEGORY_LABELS, REQUEST_TYPE_ICONS, toOptions } from '../../utils/constants_1';
import { toInputDate, daysLabel } from '../../utils/format_1';

export const TYPE_CARDS = [
  { value: 'LEAVE', label: 'Leave', desc: 'Time off, paid from your balance' },
  { value: 'WFH', label: 'Work from home', desc: 'Remote days, no balance used' },
  { value: 'EXPENSE', label: 'Expense', desc: 'Claim money you spent' },
];

const DRAFT_KEY = 'approveit.requestDraft';
const reasonRules = [rules.required('Reason'), rules.minLength('Reason', 5), rules.maxLength('Reason', 500)];
const atLeastOneWorkingDay = (v, all) => (all.startDate && v && v >= all.startDate && workingDays(all.startDate, v) === 0 ? 'Pick at least one working day — weekends and holidays are skipped' : undefined);

export const VALIDATORS = {
  LEAVE: createValidator({
    startDate: [rules.required('Start date'), rules.notPast('Start date')],
    endDate: [rules.required('End date'), rules.onOrAfter('startDate'), atLeastOneWorkingDay],
    reason: reasonRules,
  }),
  WFH: createValidator({
    startDate: [rules.required('Start date'), rules.notPast('Start date')],
    endDate: [rules.required('End date'), rules.onOrAfter('startDate'), atLeastOneWorkingDay],
    reason: reasonRules,
  }),
  EXPENSE: createValidator({
    amount: [rules.required('Amount'), rules.number('Amount'), rules.positive('Amount'), rules.max('Amount', 1000000)],
    category: [rules.required('Category')],
    expenseDate: [rules.required('Expense date'), rules.notFuture('Expense date')],
    reason: reasonRules,
  }),
};

/** Form values → API payload for the chosen type (only that type's fields are sent) */
export function toPayload(v) {
  const base = { type: v.type, reason: v.reason.trim() };
  if (v.type === 'EXPENSE') return { ...base, amount: Number(v.amount), category: v.category, expenseDate: v.expenseDate };
  return { ...base, startDate: v.startDate, endDate: v.endDate };
}

export const fromRequest = (r) => ({
  type: r.type,
  startDate: toInputDate(r.startDate),
  endDate: toInputDate(r.endDate),
  amount: r.amount ?? '',
  category: r.category || '',
  expenseDate: toInputDate(r.expenseDate),
  reason: r.reason || '',
});

const EMPTY = { type: 'LEAVE', startDate: '', endDate: '', amount: '', category: '', expenseDate: '', reason: '' };

function readDraft() {
  try { return JSON.parse(window.localStorage.getItem(DRAFT_KEY)) || null; } catch { return null; }
}

/**
 * @param {{ mode?: 'create'|'edit', initial?: object, lockType?: boolean, onSubmit: (payload: object) => Promise<any>,
 *   onCancel?: () => void, balance?: { total: number, available: number, used?: number, pending?: number },
 *   hasManager?: boolean, defaultType?: string, comment?: { by: string, text: string } }} props
 */
export function RequestForm({ mode = 'create', initial, lockType = false, onSubmit, onCancel, balance, hasManager = true, defaultType, comment }) {
  const start = useMemo(() => {
    if (initial) return { ...EMPTY, ...initial };
    const draft = mode === 'create' ? readDraft() : null;
    return { ...EMPTY, ...(draft || {}), ...(defaultType ? { type: defaultType } : {}) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const validate = useCallback((v) => VALIDATORS[v.type](v), []);
  const submit = useCallback(async (v) => {
    const res = await onSubmit(toPayload(v));
    try { window.localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
    return res;
  }, [onSubmit]);
  const form = useForm({ initialValues: start, validate, onSubmit: submit });
  const { values, setValue, errorFor, field } = form;

  // Local draft while creating
  useEffect(() => {
    if (mode !== 'create') return undefined;
    const t = setTimeout(() => { try { window.localStorage.setItem(DRAFT_KEY, JSON.stringify(values)); } catch { /* ignore */ } }, 400);
    return () => clearTimeout(t);
  }, [values, mode]);

  const dated = values.type !== 'EXPENSE';
  const days = dated ? workingDays(values.startDate, values.endDate) : 0;
  const overBalance = values.type === 'LEAVE' && balance && days > balance.available;
  const noManager = !hasManager;

  return (
    <div className="req-layout" data-atomic="organism" data-component="RequestForm">
      <form className="req-form" onSubmit={form.handleSubmit} noValidate aria-label={mode === 'edit' ? 'Edit request' : 'New request'}>
        {comment && (
          <AlertBanner tone="primary" icon="corner-up-left" title={`${comment.by} asked for changes`}>“{comment.text}”</AlertBanner>
        )}
        {!lockType && (
          <section className="req-form__section">
            <h2 className="req-form__section-title" id="type-label">Request type</h2>
            <div className="type-cards" role="radiogroup" aria-labelledby="type-label">
              {TYPE_CARDS.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  role="radio"
                  aria-checked={values.type === t.value}
                  className={cx('type-card', `type-card--${t.value.toLowerCase()}`)}
                  onClick={() => setValue('type', t.value)}
                >
                  <span className="type-card__icon"><Icon name={REQUEST_TYPE_ICONS[t.value]} size={20} /></span>
                  <span>
                    <span className="type-card__name">{t.label}</span>
                    <br />
                    <span className="type-card__desc">{t.desc}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="req-form__section">
          <h2 className="req-form__section-title">Details</h2>
          {dated ? (
            <>
              <DateRangePicker
                start={values.startDate}
                end={values.endDate}
                min={todayIso()}
                onBlur={form.handleBlur}
                onChange={({ start: s, end: e }) => { setValue('startDate', s); setValue('endDate', e); }}
                errors={{ start: errorFor('startDate'), end: errorFor('endDate') }}
              />
              <div className="req-form__days" aria-live="polite">
                <Icon name="calendar-range" size={18} />
                <span><strong>{days}</strong> working {days === 1 ? 'day' : 'days'}</span>
                <span className="t-small" style={{ marginLeft: 'auto', color: 'var(--text-tertiary)' }}>Weekends and holidays are skipped</span>
              </div>
              {overBalance && <AlertBanner tone="warning">This needs {daysLabel(days)} but you have {daysLabel(balance.available)} available.</AlertBanner>}
            </>
          ) : (
            <div className="form-grid">
              <FormField label="Amount" error={errorFor('amount')} required>
                <TextInput {...field('amount')} prefix="₹" inputMode="decimal" placeholder="0.00" />
              </FormField>
              <FormField label="Category" error={errorFor('category')} required>
                <Select {...field('category')} placeholder="Choose a category" options={toOptions(EXPENSE_CATEGORY_LABELS)} />
              </FormField>
              <FormField label="Expense date" error={errorFor('expenseDate')} required>
                <TextInput {...field('expenseDate')} type="date" icon="calendar" max={todayIso()} />
              </FormField>
              <FormField label="Receipt" optional hint="Keep the bill — your approver may ask for it.">
                <TextInput value="" readOnly placeholder="Attach later" icon="paperclip" disabled />
              </FormField>
            </div>
          )}
          <FormField label="Reason" error={errorFor('reason')} required hint="Approvers see this first. Be specific.">
            <Textarea {...field('reason')} rows={4} maxLength={500} placeholder={values.type === 'EXPENSE' ? 'e.g. Client dinner with Acme team' : 'e.g. Family function in Pune'} />
          </FormField>
        </section>

        {noManager && <AlertBanner tone="warning" title="You don’t have a reporting manager yet">Manager steps go to HR until an admin assigns one.</AlertBanner>}

        <div className="req-form__foot">
          <span className="req-form__autosave">{mode === 'create' ? <><Icon name="check" size={14} /> Draft saved on this device</> : 'Resubmitting restarts approval from step 1'}</span>
          <div className="row" style={{ gap: 10 }}>
            {onCancel && <Button variant="secondary" onClick={onCancel}>Cancel</Button>}
            <Button type="submit" icon="send" loading={form.submitting} loadingText={mode === 'edit' ? 'Resubmitting' : 'Submitting'} disabled={form.submitted && !form.isValid}>
              {mode === 'edit' ? 'Resubmit' : 'Submit request'}
            </Button>
          </div>
        </div>
      </form>

      <aside className="req-layout__side" aria-label="Request summary">
        {values.type === 'LEAVE' && balance && (
          <Card title="Leave balance">
            <LeaveBalanceMeter total={balance.total} used={balance.used || 0} pending={balance.pending || 0} available={balance.available} request={days} />
          </Card>
        )}
        <ApprovalPathPreview type={values.type} days={days} amount={values.type === 'EXPENSE' ? Number(values.amount) || 0 : 0} />
      </aside>
    </div>
  );
}

export default RequestForm;
