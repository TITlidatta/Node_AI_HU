import { useState } from 'react';
import Modal from './Modal';
import FormField from './FormField';
import FlashMessage from './FlashMessage';
import Loader from './Loader';
import { useGetBugQuery, useUpdateBugMutation } from '../api/bugsApi';
import useAuth from '../hooks/useAuth';
import useFlashMessage from '../hooks/useFlashMessage';
import { PRIORITIES, STATUSES, STATUS_LABELS } from '../utils/constants';
import { getErrorMessage, getFieldErrors } from '../utils/axiosInstance';
import { hasErrors } from '../utils/validation';

/** Which bug fields the current user may change — mirrors the API's PATCH permissions. */
export const getBugEditPermissions = (user, bug) => {
  const isAdmin = user?.role === 'admin';
  const ownsBug = bug?.reportedBy?._id === user?._id;
  const canEditContent = isAdmin || (user?.role === 'reporter' && ownsBug);
  const canEditStatus = isAdmin || user?.role === 'developer';
  return { canEditContent, canEditStatus, canEdit: canEditContent || canEditStatus };
};

const toForm = (bug) => ({
  title: bug.title,
  description: bug.description ?? '',
  priority: bug.priority,
  status: bug.status,
});

/** Edit Bug (bonus). Pre-populated from useGetBugQuery (served from cache) on mount. */
export default function EditBugModal({ projectId, bugId, onClose, onSaved }) {
  const { data: bug, isLoading: bugLoading } = useGetBugQuery({ id: projectId, bugId });
  const { user } = useAuth();

  if (bugLoading || !bug) {
    return (
      <Modal title="Edit Bug" onClose={onClose}>
        <Loader />
      </Modal>
    );
  }
  return <EditBugForm bug={bug} user={user} projectId={projectId} onClose={onClose} onSaved={onSaved} />;
}

function EditBugForm({ bug, user, projectId, onClose, onSaved }) {
  const [form, setForm] = useState(() => toForm(bug));
  const [errors, setErrors] = useState({});
  const [updateBug, { isLoading }] = useUpdateBugMutation();
  const { flash, showError } = useFlashMessage();
  const { canEditContent, canEditStatus } = getBugEditPermissions(user, bug);

  const setField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const validate = () => {
    const found = {};
    if (!form.title.trim()) found.title = 'Title is required';
    else if (form.title.trim().length < 5) found.title = 'Title must be at least 5 characters';
    if (!PRIORITIES.includes(form.priority)) found.priority = 'Priority is required';
    return found;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (hasErrors(found)) return;

    // Send only fields this role may change, and only if they changed.
    const original = toForm(bug);
    const allowed = [
      ...(canEditContent ? ['title', 'description', 'priority'] : []),
      ...(canEditStatus ? ['status'] : []),
    ];
    const patch = {};
    allowed.forEach((field) => {
      const value = typeof form[field] === 'string' ? form[field].trim() : form[field];
      if (value !== original[field]) patch[field] = value;
    });

    if (Object.keys(patch).length === 0) {
      showError('No changes to save');
      return;
    }

    try {
      await updateBug({ id: projectId, bugId: bug._id, ...patch }).unwrap();
      onSaved();
    } catch (err) {
      setErrors(getFieldErrors(err));
      showError(getErrorMessage(err, 'Could not save the bug'));
    }
  };

  return (
    <Modal title="Edit Bug" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        {!canEditContent && (
          <p className="field-hint">Your role can only change the status of this bug.</p>
        )}

        <FormField label="Title" htmlFor="edit-title" error={errors.title}>
          <input
            id="edit-title"
            value={form.title}
            onChange={(e) => setField('title', e.target.value)}
            disabled={!canEditContent}
          />
        </FormField>

        <FormField label="Description" htmlFor="edit-description" error={errors.description}>
          <textarea
            id="edit-description"
            rows={5}
            value={form.description}
            onChange={(e) => setField('description', e.target.value)}
            disabled={!canEditContent}
          />
        </FormField>

        <div className="field-row">
          <FormField label="Priority" htmlFor="edit-priority" error={errors.priority}>
            <select
              id="edit-priority"
              value={form.priority}
              onChange={(e) => setField('priority', e.target.value)}
              disabled={!canEditContent}
            >
              <option value="">Select priority</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </FormField>

          {/* Status is only rendered for developers and admins. */}
          {canEditStatus && (
            <FormField label="Status" htmlFor="edit-status" error={errors.status}>
              <select id="edit-status" value={form.status} onChange={(e) => setField('status', e.target.value)}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </FormField>
          )}
        </div>

        <div className="form-actions">
          <FlashMessage flash={flash} />
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={isLoading}>
            {isLoading ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
