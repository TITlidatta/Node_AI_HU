import { useState } from 'react';
import { useCreateProjectMutation } from '../api/projectsApi';
import FormField from './FormField';
import { getErrorMessage, getFieldErrors } from '../utils/axiosInstance';
import { hasErrors } from '../utils/validation';

const EMPTY = { name: '', description: '' };

/** Inline panel on the dashboard for admins to create a project. */
export default function CreateProjectForm({ onCreated, onCancel, onError }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [createProject, { isLoading }] = useCreateProjectMutation();

  const setField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = {};
    if (form.name.trim().length < 3) found.name = 'Project name must be at least 3 characters';
    setErrors(found);
    if (hasErrors(found)) return;

    try {
      const project = await createProject({ name: form.name.trim(), description: form.description.trim() }).unwrap();
      setForm(EMPTY);
      onCreated(project);
    } catch (err) {
      setErrors(getFieldErrors(err));
      onError(getErrorMessage(err, 'Could not create the project'));
    }
  };

  return (
    <form className="card inline-panel" onSubmit={handleSubmit} noValidate>
      <div className="field-row">
        <FormField label="Project name" htmlFor="project-name" error={errors.name}>
          <input
            id="project-name"
            value={form.name}
            onChange={(e) => setField('name', e.target.value)}
            placeholder="e.g. Payments Service"
            autoFocus
          />
        </FormField>
        <FormField label="Description" htmlFor="project-description" error={errors.description}>
          <input
            id="project-description"
            value={form.description}
            onChange={(e) => setField('description', e.target.value)}
            placeholder="Brief overview"
          />
        </FormField>
      </div>
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={isLoading}>
          {isLoading ? 'Creating...' : 'Create Project'}
        </button>
      </div>
    </form>
  );
}
