/**
 * @atomic organism
 * @component DelegationDialog
 * @spec Delegations · New delegation (page 33): pick a delegate (Managers / HR, not yourself), date range
 *       (start ≥ today, end ≥ start), optional reason; explains that both names are recorded and the
 *       delegate sees your queue only inside the window. Cycle / overlap errors from the server shown inline.
 * @composedOf organisms/Dialog, molecules/FormField, molecules/SearchSelect, atoms/TextInput, atoms/Button, molecules/AlertBanner
 */
import { useCallback, useState } from 'react';
import { Dialog } from './Modal_1';
import { FormField } from '../molecules/FormField_1';
import { SearchSelect } from '../molecules/SearchSelect_2';
import { AlertBanner } from '../molecules/AlertBanner_1';
import { TextInput } from '../atoms/Input_1';
import { Button } from '../atoms/Button_1';
import { useForm } from '../../hooks/useForm_1';
import { createValidator, rules } from '../../utils/validation_1';
import { todayIso } from '../../utils/dates_2';

const validate = createValidator({
  delegateId: [rules.required('Delegate')],
  startDate: [rules.required('Start date'), rules.notPast('Start date')],
  endDate: [rules.required('End date'), rules.onOrAfter('startDate')],
  reason: [rules.maxLength('Reason', 200)],
});

/** @param {{ open: boolean, onClose: () => void, people: object[], selfId: string, onSubmit: (body: object) => Promise<any> }} props */
export function DelegationDialog({ open, onClose, people = [], selfId, onSubmit }) {
  const [formError, setFormError] = useState('');
  const submit = useCallback(async (v) => {
    setFormError('');
    try {
      await onSubmit({ delegateId: v.delegateId, startDate: v.startDate, endDate: v.endDate, reason: v.reason.trim() });
      onClose();
    } catch (err) {
      setFormError(err?.message || '');
      throw err;
    }
  }, [onSubmit, onClose]);
  const form = useForm({ initialValues: { delegateId: '', startDate: todayIso(), endDate: '', reason: '' }, validate, onSubmit: submit });
  const options = people.filter((p) => ['MANAGER', 'HR'].includes(p.role)).map((p) => ({ ...p, disabled: p.id === selfId, note: p.id === selfId ? 'That’s you' : p.email }));
  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon="arrow-right-left"
      title="Delegate your approvals"
      description="While you’re away, they can approve, reject or send back requests assigned to you. Every decision records both names."
      size="wide"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={form.handleSubmit} loading={form.submitting} loadingText="Saving">Start delegation</Button></>}
    >
      {formError && <AlertBanner tone="error">{formError}</AlertBanner>}
      <FormField label="Delegate to" required error={form.errorFor('delegateId')}>
        <SearchSelect options={options} value={form.values.delegateId || null} onChange={(id) => form.setValue('delegateId', id || '')} placeholder="Search managers and HR" />
      </FormField>
      <div className="form-grid">
        <FormField label="From" required error={form.errorFor('startDate')}>
          <TextInput {...form.field('startDate')} type="date" icon="calendar" min={todayIso()} />
        </FormField>
        <FormField label="Until" required error={form.errorFor('endDate')}>
          <TextInput {...form.field('endDate')} type="date" icon="calendar" min={form.values.startDate || todayIso()} />
        </FormField>
      </div>
      <FormField label="Reason" optional error={form.errorFor('reason')}>
        <TextInput {...form.field('reason')} maxLength={200} placeholder="e.g. Annual leave" />
      </FormField>
    </Dialog>
  );
}

export default DelegationDialog;
