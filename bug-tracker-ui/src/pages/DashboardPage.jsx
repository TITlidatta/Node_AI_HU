import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGetProjectsQuery } from '../api/projectsApi';
import useAuth from '../hooks/useAuth';
import useFlashMessage from '../hooks/useFlashMessage';
import Loader from '../components/Loader';
import ErrorMessage from '../components/ErrorMessage';
import FlashMessage from '../components/FlashMessage';
import CreateProjectForm from '../components/CreateProjectForm';

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: projects = [], isLoading, isError, error, refetch } = useGetProjectsQuery();
  const [showCreate, setShowCreate] = useState(false);
  const { flash, showSuccess, showError } = useFlashMessage();
  const isAdmin = user.role === 'admin';

  return (
    <>
      <div className="page-header">
        <div>
          <h1>My Projects</h1>
          <p className="muted">Click any project card to view its bugs</p>
        </div>
        <div className="header-actions">
          <FlashMessage flash={flash} />
          {isAdmin && !showCreate && (
            <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>
              + New Project
            </button>
          )}
        </div>
      </div>

      {showCreate && (
        <CreateProjectForm
          onCancel={() => setShowCreate(false)}
          onCreated={(project) => {
            setShowCreate(false);
            showSuccess(`Project "${project.name}" created`);
          }}
          onError={showError}
        />
      )}

      {isLoading && <Loader text="Loading projects..." />}
      {isError && <ErrorMessage error={error} prefix="Could not load projects" onRetry={refetch} />}

      {!isLoading && !isError && projects.length === 0 && (
        <div className="empty-state card">You are not a member of any projects yet</div>
      )}

      <div className="project-grid">
        {projects.map((project) => (
          <Link key={project._id} to={`/projects/${project._id}`} className="card project-card">
            <h2>{project.name}</h2>
            <p className="muted">{project.description || 'No description'}</p>
            <div className="project-stats">
              <span className={`stat ${project.stats.open > 0 ? 'stat-open' : ''}`}>
                <strong>{project.stats.open}</strong> open
              </span>
              <span className="stat">
                <strong>{project.stats['in-progress']}</strong> in progress
              </span>
              <span className="stat">
                <strong>{project.stats.total}</strong> total
              </span>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
