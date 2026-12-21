import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDeleteBugMutation, useGetBugQuery } from '../api/bugsApi';
import useAuth from '../hooks/useAuth';
import useFlashMessage from '../hooks/useFlashMessage';
import Loader from '../components/Loader';
import ErrorMessage from '../components/ErrorMessage';
import FlashMessage from '../components/FlashMessage';
import AssignBug from '../components/AssignBug';
import CommentsSection from '../components/CommentsSection';
import EditBugModal, { getBugEditPermissions } from '../components/EditBugModal';
import { PriorityBadge, StatusBadge, TagChip } from '../components/Badges';
import { formatDate } from '../utils/format';
import { getErrorMessage } from '../utils/axiosInstance';

export default function BugDetailPage() {
  const { id, bugId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: bug, isLoading, isError, error, refetch } = useGetBugQuery({ id, bugId });
  const [deleteBug, { isLoading: deleting }] = useDeleteBugMutation();
  const [showEdit, setShowEdit] = useState(false);
  const { flash, showSuccess, showError } = useFlashMessage();

  const closeEdit = useCallback(() => setShowEdit(false), []);
  const handleSaved = useCallback(() => {
    setShowEdit(false);
    showSuccess('Bug updated successfully');
  }, [showSuccess]);
  const handleAssignResult = useCallback(
    (type, text) => (type === 'success' ? showSuccess(text) : showError(text)),
    [showSuccess, showError]
  );

  if (isLoading) return <Loader text="Loading bug..." />;
  if (isError) {
    return (
      <>
        <Link to={`/projects/${id}`} className="back-link">
          ← Back to project
        </Link>
        <ErrorMessage error={error} prefix="Could not load bug" onRetry={refetch} />
      </>
    );
  }

  const isAdmin = user.role === 'admin';
  const { canEdit } = getBugEditPermissions(user, bug);

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${bug.title}"? This also removes its comments.`)) return;
    try {
      await deleteBug({ id, bugId }).unwrap();
      navigate(`/projects/${id}`, { replace: true });
    } catch (err) {
      showError(getErrorMessage(err, 'Could not delete the bug'));
    }
  };

  return (
    <>
      <Link to={`/projects/${id}`} className="back-link">
        ← Back to {bug.project?.name ?? 'project'}
      </Link>

      <div className="page-header">
        <h1>{bug.title}</h1>
        <div className="header-actions">
          <FlashMessage flash={flash} />
          {canEdit && (
            <button type="button" className="btn btn-ghost" onClick={() => setShowEdit(true)}>
              Edit Bug
            </button>
          )}
          {isAdmin && (
            <button type="button" className="btn btn-danger" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Deleting...' : 'Delete Bug'}
            </button>
          )}
        </div>
      </div>

      <div className="detail-grid">
        <div className="detail-main">
          <section className="card">
            <h3 className="section-label">Description</h3>
            <p className="description">{bug.description || <span className="muted">No description provided.</span>}</p>
          </section>

          <CommentsSection bugId={bugId} />
        </div>

        <aside className="card detail-side">
          <h3 className="section-label">Details</h3>
          <dl className="details-list">
            <dt>Status</dt>
            <dd>
              <StatusBadge status={bug.status} />
            </dd>
            <dt>Priority</dt>
            <dd>
              <PriorityBadge priority={bug.priority} />
            </dd>
            <dt>Reporter</dt>
            <dd>{bug.reportedBy?.name ?? '—'}</dd>
            <dt>Assignee</dt>
            <dd>
              {/* Assign dropdown is admin-only; reporters/developers see plain text. */}
              {isAdmin ? (
                <AssignBug projectId={id} bug={bug} onResult={handleAssignResult} />
              ) : (
                bug.assignedTo?.name ?? <span className="muted">Unassigned</span>
              )}
            </dd>
            <dt>Tags</dt>
            <dd className="tag-list">
              {bug.tags?.length ? bug.tags.map((t) => <TagChip key={t._id} tag={t} />) : <span className="muted">—</span>}
            </dd>
            <dt>Created</dt>
            <dd>{formatDate(bug.createdAt)}</dd>
            <dt>Updated</dt>
            <dd>{formatDate(bug.updatedAt)}</dd>
          </dl>
        </aside>
      </div>

      {showEdit && <EditBugModal projectId={id} bugId={bugId} onClose={closeEdit} onSaved={handleSaved} />}
    </>
  );
}
