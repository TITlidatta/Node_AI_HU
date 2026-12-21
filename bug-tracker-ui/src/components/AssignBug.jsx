import { useMemo } from 'react';
import { useGetUsersQuery } from '../api/usersApi';
import { useUpdateBugMutation } from '../api/bugsApi';
import { getErrorMessage } from '../utils/axiosInstance';

/** Admin-only "Assign Bug" dropdown. Lists developers only (the API rejects other roles). */
export default function AssignBug({ projectId, bug, onResult }) {
  const { data: users = [], isLoading, isError } = useGetUsersQuery();
  const [updateBug, { isLoading: saving }] = useUpdateBugMutation();

  const developers = useMemo(() => users.filter((u) => u.role === 'developer'), [users]);

  const handleChange = async (e) => {
    const assignedTo = e.target.value || null;
    try {
      const updated = await updateBug({ id: projectId, bugId: bug._id, assignedTo }).unwrap();
      onResult('success', updated.assignedTo ? `Assigned to ${updated.assignedTo.name}` : 'Bug unassigned');
    } catch (err) {
      onResult('error', getErrorMessage(err, 'Could not assign the bug'));
    }
  };

  if (isError) return <span className="field-error">Could not load users</span>;

  return (
    <select
      aria-label="Assign bug"
      className="select-sm"
      value={bug.assignedTo?._id ?? ''}
      onChange={handleChange}
      disabled={isLoading || saving}
    >
      <option value="">Unassigned</option>
      {developers.map((dev) => (
        <option key={dev._id} value={dev._id}>
          {dev.name}
        </option>
      ))}
    </select>
  );
}
