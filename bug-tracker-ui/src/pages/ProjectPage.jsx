import { useCallback, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useGetProjectQuery } from '../api/projectsApi';
import { useGetBugsQuery } from '../api/bugsApi';
import useAuth from '../hooks/useAuth';
import useBugFilters from '../hooks/useBugFilters';
import useDebounce from '../hooks/useDebounce';
import useFlashMessage from '../hooks/useFlashMessage';
import Loader from '../components/Loader';
import ErrorMessage from '../components/ErrorMessage';
import FlashMessage from '../components/FlashMessage';
import FilterBar from '../components/FilterBar';
import BugCard from '../components/BugCard';
import Pagination from '../components/Pagination';
import CreateBugModal from '../components/CreateBugModal';
import MemberManagement from '../components/MemberManagement';
import { BUGS_PER_PAGE } from '../utils/constants';

export default function ProjectPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: project, isLoading, isError, error, refetch } = useGetProjectQuery(id);

  // Local UI state: filters, search text, page, modal/panel toggles.
  const { filters, setFilter, clearFilters } = useBugFilters();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 500);
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const { flash, showSuccess } = useFlashMessage();

  // Any filter change goes back to page 1.
  const handleFilterChange = useCallback(
    (key, value) => {
      setFilter(key, value);
      setPage(1);
    },
    [setFilter]
  );
  const handleSearchChange = useCallback((value) => {
    setSearch(value);
    setPage(1);
  }, []);
  const handleClear = useCallback(() => {
    clearFilters();
    setSearch('');
    setPage(1);
  }, [clearFilters]);
  const closeCreate = useCallback(() => setShowCreate(false), []);
  const handleCreated = useCallback(
    (bug) => {
      setShowCreate(false);
      showSuccess(`Bug "${bug.title}" created`);
    },
    [showSuccess]
  );

  const bugQueryArgs = useMemo(
    () => ({ id, ...filters, search: debouncedSearch.trim(), page, limit: BUGS_PER_PAGE }),
    [id, filters, debouncedSearch, page]
  );
  const {
    data: bugData,
    isLoading: bugsLoading,
    isFetching: bugsFetching,
    isError: bugsError,
    error: bugsErrorObj,
    refetch: refetchBugs,
  } = useGetBugsQuery(bugQueryArgs, { skip: !project });

  if (isLoading) return <Loader text="Loading project..." />;
  if (isError) {
    return (
      <>
        <Link to="/dashboard" className="back-link">
          ← Dashboard
        </Link>
        <ErrorMessage error={error} prefix="Could not load project" onRetry={refetch} />
      </>
    );
  }

  const bugs = bugData?.bugs ?? [];
  const pagination = bugData?.pagination;
  const from = pagination && pagination.total > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0;
  const to = pagination ? from + bugs.length - Math.min(1, bugs.length) : 0;

  return (
    <>
      <Link to="/dashboard" className="back-link">
        ← Dashboard
      </Link>
      <div className="page-header">
        <div>
          <h1>{project.name}</h1>
          {project.description && <p className="muted">{project.description}</p>}
        </div>
        <div className="header-actions">
          <FlashMessage flash={flash} />
          {user.role === 'admin' && (
            <button type="button" className="btn btn-ghost" onClick={() => setShowMembers((v) => !v)}>
              {showMembers ? 'Hide Members' : `Members (${project.members.length})`}
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>
            + Create Bug
          </button>
        </div>
      </div>

      {showMembers && user.role === 'admin' && <MemberManagement project={project} />}

      <FilterBar
        filters={filters}
        onFilterChange={handleFilterChange}
        search={search}
        onSearchChange={handleSearchChange}
        onClear={handleClear}
        members={project.members}
      />

      <div className="card table-card">
        {bugsLoading && <Loader text="Loading bugs..." />}
        {bugsError && <ErrorMessage error={bugsErrorObj} prefix="Could not load bugs" onRetry={refetchBugs} />}

        {!bugsLoading && !bugsError && bugs.length === 0 && <p className="empty-state">No bugs found</p>}

        {bugs.length > 0 && (
          <table className={`bug-table${bugsFetching ? ' is-fetching' : ''}`}>
            <thead>
              <tr>
                <th>Title</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Assignee</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {bugs.map((bug) => (
                <BugCard key={bug._id} bug={bug} projectId={id} />
              ))}
            </tbody>
          </table>
        )}

        {pagination && (
          <div className="table-footer">
            <span className="muted">
              {pagination.total > 0
                ? `Showing ${from}–${to} of ${pagination.total} bug${pagination.total === 1 ? '' : 's'}`
                : 'Showing 0 bugs'}
            </span>
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              onPageChange={setPage}
              disabled={bugsFetching}
            />
          </div>
        )}
      </div>

      {showCreate && <CreateBugModal projectId={id} onClose={closeCreate} onCreated={handleCreated} />}
    </>
  );
}
