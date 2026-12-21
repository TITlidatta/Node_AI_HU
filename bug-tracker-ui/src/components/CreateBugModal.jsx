import { useState } from 'react';
import Modal from './Modal';
import FormField from './FormField';
import FlashMessage from './FlashMessage';
import TagPicker from './TagPicker';
import { useCreateBugMutation } from '../api/bugsApi';
import useFlashMessage from '../hooks/useFlashMessage';
import { PRIORITIES } from '../utils/constants';
import { getErrorMessage, getFieldErrors } from '../utils/axiosInstance';
import { hasErrors } from '../utils/validation';

const EMPTY_FORM = { title: '', description: '', priority: '', tags: [] };

const validate = ({ title, description, priority }) => {
  const errors = {};
  if (!title.trim()) errors.title = 'Title is required';
  else if (title.trim().length < 5) errors.title = 'Title must be at least 5 characters';
  if (!description.trim()) errors.description = 'Description is required';
  if (!PRIORITIES.includes(priority)) errors.priority = 'Select a priority';
  return errors;
};

/** Create Bug opens as a modal on ProjectPage; onCreated closes it and shows the success message. */
export default function CreateBugModal({ projectId, onClose, onCreated }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [createBug, { isLoading }] = useCreateBugMutation();
  const { flash, showError } = useFlashMessage();

  const setField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (hasErrors(found)) return;

    try {
      const bug = await createBug({
        id: projectId,
        title: form.title.trim(),
        description: form.description.trim(),
        priority: form.priority,
        tags: form.tags,
      }).unwrap();
      setForm(EMPTY_FORM);
      setErrors({});
      onCreated(bug);
    } catch (err) {
      setErrors(getFieldErrors(err));
      showError(getErrorMessage(err, 'Could not create the bug'));
    }
  };

  return (
    <Modal title="Create Bug" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <FormField label="Title" htmlFor="bug-title" error={errors.title}>
          <input
            id="bug-title"
            value={form.title}
            onChange={(e) => setField('title', e.target.value)}
            placeholder="Short summary of the problem"
            autoFocus
          />
        </FormField>

        <FormField label="Description" htmlFor="bug-description" error={errors.description}>
          <textarea
            id="bug-description"
            rows={5}
            value={form.description}
            onChange={(e) => setField('description', e.target.value)}
            placeholder="Steps to reproduce, expected vs actual behaviour"
          />
        </FormField>

        <FormField label="Priority" htmlFor="bug-priority" error={errors.priority}>
          <select id="bug-priority" value={form.priority} onChange={(e) => setField('priority', e.target.value)}>
            <option value="">Select priority</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Tags" htmlFor="bug-tags" error={errors.tags}>
          <TagPicker value={form.tags} onChange={(tags) => setField('tags', tags)} />
        </FormField>

        <div className="form-actions">
          <FlashMessage flash={flash} />
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={isLoading}>
            {isLoading ? 'Creating...' : 'Create Bug'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
