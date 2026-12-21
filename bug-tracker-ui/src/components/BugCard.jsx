import { memo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PriorityBadge, StatusBadge } from './Badges';
import { formatShortDate } from '../utils/format';

/** One bug row in the Project page table; the whole row links to the bug detail page. */
function BugCard({ bug, projectId }) {
  const navigate = useNavigate();
  const href = `/projects/${projectId}/bugs/${bug._id}`;

  return (
    <tr className="row-link" onClick={() => navigate(href)}>
      <td className="cell-title">
        <Link to={href} onClick={(e) => e.stopPropagation()}>
          {bug.title}
        </Link>
      </td>
      <td>
        <StatusBadge status={bug.status} />
      </td>
      <td>
        <PriorityBadge priority={bug.priority} />
      </td>
      <td>{bug.assignedTo?.name ?? <span className="muted">—</span>}</td>
      <td className="muted nowrap">{formatShortDate(bug.createdAt)}</td>
    </tr>
  );
}

export default memo(BugCard);
