import { useState } from 'react';
import {
  useAddCommentMutation,
  useDeleteCommentMutation,
  useGetCommentsQuery,
} from '../api/commentsApi';
import useAuth from '../hooks/useAuth';
import useFlashMessage from '../hooks/useFlashMessage';
import Loader from './Loader';
import ErrorMessage from './ErrorMessage';
import FlashMessage from './FlashMessage';
import { formatDateTime, initials } from '../utils/format';
import { getErrorMessage } from '../utils/axiosInstance';

/** Comments thread on the bug detail page (bonus). */
export default function CommentsSection({ bugId }) {
  const { user } = useAuth();
  const { data: comments = [], isLoading, isError, error, refetch } = useGetCommentsQuery(bugId);
  const [addComment, { isLoading: posting }] = useAddCommentMutation();
  const [deleteComment] = useDeleteCommentMutation();
  const [content, setContent] = useState('');
  const [fieldError, setFieldError] = useState('');
  const { flash, showSuccess, showError } = useFlashMessage();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!content.trim()) {
      setFieldError('Comment cannot be empty');
      return;
    }
    try {
      await addComment({ bugId, content: content.trim() }).unwrap();
      setContent('');
      showSuccess('Comment posted');
    } catch (err) {
      showError(getErrorMessage(err, 'Could not post the comment'));
    }
  };

  const handleDelete = async (commentId) => {
    if (!window.confirm('Delete this comment?')) return;
    try {
      await deleteComment({ bugId, commentId }).unwrap();
      showSuccess('Comment deleted');
    } catch (err) {
      showError(getErrorMessage(err, 'Could not delete the comment'));
    }
  };

  return (
    <section className="card">
      <h3 className="section-label">Comments {comments.length > 0 && `(${comments.length})`}</h3>

      {isLoading && <Loader text="Loading comments..." />}
      {isError && <ErrorMessage error={error} prefix="Could not load comments" onRetry={refetch} />}
      {!isLoading && !isError && comments.length === 0 && <p className="empty-state">No comments yet</p>}

      <ul className="comment-list">
        {comments.map((c) => (
          <li key={c._id} className="comment">
            <span className="avatar avatar-sm" aria-hidden="true">
              {initials(c.author?.name)}
            </span>
            <div className="comment-body">
              <div className="comment-meta">
                <strong>{c.author?.name ?? 'Deleted user'}</strong>
                <span className="muted">{formatDateTime(c.createdAt)}</span>
                {(user.role === 'admin' || c.author?._id === user._id) && (
                  <button type="button" className="link-btn danger" onClick={() => handleDelete(c._id)}>
                    Delete
                  </button>
                )}
              </div>
              <p>{c.content}</p>
            </div>
          </li>
        ))}
      </ul>

      <form className="comment-form" onSubmit={handleSubmit} noValidate>
        <textarea
          rows={2}
          aria-label="Add a comment"
          placeholder="Add a comment..."
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            if (fieldError) setFieldError('');
          }}
        />
        {fieldError && <p className="field-error">{fieldError}</p>}
        <div className="form-actions">
          <FlashMessage flash={flash} />
          <button type="submit" className="btn btn-primary" disabled={posting}>
            {posting ? 'Posting...' : 'Post Comment'}
          </button>
        </div>
      </form>
    </section>
  );
}
