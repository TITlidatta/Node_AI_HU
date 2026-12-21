import { useMemo, useState } from 'react';
import { useGetUsersQuery } from '../api/usersApi';
import { useAddMemberMutation, useRemoveMemberMutation } from '../api/projectsApi';
import useAuth from '../hooks/useAuth';
import useFlashMessage from '../hooks/useFlashMessage';
import FlashMessage from './FlashMessage';
import { RoleBadge } from './Badges';
import { getErrorMessage } from '../utils/axiosInstance';

/** Admin-only member management panel for a project (bonus). */
export default function MemberManagement({ project }) {
  const { user } = useAuth();
  const { data: users = [], isLoading } = useGetUsersQuery();
  const [addMember, { isLoading: adding }] = useAddMemberMutation();
  const [removeMember] = useRemoveMemberMutation();
  const [selectedUser, setSelectedUser] = useState('');
  const [error, setError] = useState('');
  const { flash, showSuccess, showError } = useFlashMessage();

  const nonMembers = useMemo(() => {
    const memberIds = new Set(project.members.map((m) => m._id));
    return users.filter((u) => !memberIds.has(u._id));
  }, [users, project.members]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!selectedUser) {
      setError('Choose a user to add');
      return;
    }
    try {
      await addMember({ id: project._id, userId: selectedUser }).unwrap();
      setSelectedUser('');
      showSuccess('Member added');
    } catch (err) {
      showError(getErrorMessage(err, 'Could not add the member'));
    }
  };

  const handleRemove = async (member) => {
    if (!window.confirm(`Remove ${member.name} from ${project.name}?`)) return;
    try {
      await removeMember({ id: project._id, userId: member._id }).unwrap();
      showSuccess(`${member.name} removed`);
    } catch (err) {
      showError(getErrorMessage(err, 'Could not remove the member'));
    }
  };

  return (
    <section className="card members-panel">
      <h3 className="section-label">Members ({project.members.length})</h3>
      <ul className="member-list">
        {project.members.map((m) => (
          <li key={m._id}>
            <span>
              {m.name} <span className="muted">· {m.email}</span>
            </span>
            <span className="member-actions">
              <RoleBadge role={m.role} />
              {m._id !== user._id && (
                <button type="button" className="link-btn danger" onClick={() => handleRemove(m)}>
                  Remove
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>

      <form className="inline-form" onSubmit={handleAdd} noValidate>
        <select
          aria-label="User to add"
          value={selectedUser}
          onChange={(e) => {
            setSelectedUser(e.target.value);
            setError('');
          }}
          disabled={isLoading}
        >
          <option value="">{nonMembers.length ? 'Add a user...' : 'Everyone is already a member'}</option>
          {nonMembers.map((u) => (
            <option key={u._id} value={u._id}>
              {u.name} ({u.role})
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-primary btn-sm" disabled={adding || !nonMembers.length}>
          Add Member
        </button>
      </form>
      {error && <p className="field-error">{error}</p>}
      <FlashMessage flash={flash} />
    </section>
  );
}
