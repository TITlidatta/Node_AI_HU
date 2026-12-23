/**
 * @atomic organism
 * @component RequestManagerDialog
 * @spec No manager (page 30): "Ask for a manager" dialog — pick a Manager or HR person, say why; the
 *       request goes to Admins (POST /manager-change-requests)
 * @composedOf organisms/Dialog, molecules/FormField, molecules/SearchSelect, atoms/Textarea, atoms/Button
 */
import { useCallback } from 'react';
import { Dialog } from './Modal_1';
import { FormField } from '../molecules/FormField_1';
import { SearchSelect } from '../molecules/SearchSelect_2';
import { Textarea } from '../atoms/Input_1';
import { Button } from '../atoms/Button_1';
import { useForm } from '../../hooks/useForm_1';
import { createValidator, rules } from '../../utils/validation_1';

const validate = createValidator({
  requestedManagerId: [rules.required('Manager')],
  reason: [rules.required('Reason'), rules.minLength('Reason', 5), rules.maxLength('Reason', 500)],
});

/** @param {{ open: boolean, onClose: () => void, people: Array<object>, onSubmit: (v: {requestedManagerId:string, reason:string}) => Promise<any>, currentManagerId?: string }} props */
export function RequestManagerDialog({ open, onClose, people = [], onSubmit, currentManagerId }) {
  const submit = useCallback(async (v) => { await onSubmit({ requestedManagerId: v.requestedManagerId, reason: v.reason.trim() }); onClose(); }, [onSubmit, onClose]);
  const form = useForm({ initialValues: { requestedManagerId: '', reason: '' }, validate, onSubmit: submit });
  const options = people
    .filter((p) => ['MANAGER', 'HR'].includes(p.role))
    .map((p) => ({ ...p, disabled: p.id === currentManagerId, note: p.id === currentManagerId ? 'Already your manager' : p.email }));
  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon="user-plus"
      title="Ask for a reporting manager"
      description="An admin will review this. Until then, requests that need your manager can’t be submitted."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={form.handleSubmit} loading={form.submitting} loadingText="Sending" icon="send">Send to admin</Button></>}
    >
      <FormField label="Manager" required error={form.errorFor('requestedManagerId')} hint="Only people with the Manager or HR role can be chosen.">
        <SearchSelect options={options} value={form.values.requestedManagerId || null} onChange={(id) => form.setValue('requestedManagerId', id || '')} placeholder="Search managers" />
      </FormField>
      <FormField label="Why this person?" required error={form.errorFor('reason')}>
        <Textarea {...form.field('reason')} rows={3} maxLength={500} placeholder="e.g. I joined Priya’s design team this week" />
      </FormField>
    </Dialog>
  );
}

export default RequestManagerDialog;
