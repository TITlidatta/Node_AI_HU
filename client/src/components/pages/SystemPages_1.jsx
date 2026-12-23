/**
 * @atomic page
 * @component UnauthorizedPage · NotFoundPage · ServerErrorPage · OfflinePage · FullPageLoader
 * @spec System pages (page 25): 403 "This page isn't for your role" (shows your role and where to go),
 *       404 "We can't find that page", 500 "Something broke on our side" with retry, offline; every page
 *       offers a way back to the dashboard
 * @composedOf atoms/Icon, atoms/Button, atoms/RoleChip, atoms/Spinner
 */
import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../atoms/Icon_1';
import { Button } from '../atoms/Button_1';
import { RoleChip } from '../atoms/Badge_1';
import { Spinner } from '../atoms/Spinner_1';
import { useAppSelector } from '../../app/hooks_1';
import { selectRole } from '../../features/auth/authSlice_1';
import { cx } from '../../utils/cx_1';

function SystemPage({ code, icon, tone, title, text, actions, meta, full = false }) {
  useEffect(() => { document.title = `${title} · ApproveIt`; }, [title]);
  return (
    <section className={cx('system', full && 'system--full')} data-atomic="page" data-component="SystemPage">
      <div className="system__inner">
        <div className={cx('system__art', tone && `system__art--${tone}`)} aria-hidden="true"><Icon name={icon} size={52} strokeWidth={1.5} /></div>
        {code && <p className="system__code">{code}</p>}
        <h1 className="system__title">{title}</h1>
        <p className="system__text">{text}</p>
        <div className="system__actions">{actions}</div>
        {meta && <p className="system__meta">{meta}</p>}
      </div>
    </section>
  );
}

export function UnauthorizedPage() {
  const role = useAppSelector(selectRole);
  const navigate = useNavigate();
  return (
    <SystemPage
      code="Error 403"
      icon="lock"
      tone="warning"
      title="This page isn’t for your role"
      text="You’re signed in, but this area is limited to other roles. If you think you need access, ask an admin."
      actions={<><Button variant="secondary" icon="arrow-left" onClick={() => navigate(-1)}>Go back</Button><Button onClick={() => navigate('/dashboard')} icon="layout-dashboard">Go to dashboard</Button></>}
      meta={role && <span className="row" style={{ gap: 6, justifyContent: 'center' }}>Signed in as <RoleChip role={role} size="sm" /></span>}
    />
  );
}

export function NotFoundPage() {
  return (
    <SystemPage
      code="Error 404"
      icon="search"
      tone="neutral"
      title="We can’t find that page"
      text="The link may be old, or the request may have been removed. Check the address or head back."
      actions={<Link className="btn btn--primary" to="/dashboard"><Icon name="layout-dashboard" size={18} /> Back to dashboard</Link>}
    />
  );
}

export function ServerErrorPage({ onRetry, full = false }) {
  return (
    <SystemPage
      full={full}
      code="Error 500"
      icon="server"
      tone="error"
      title="Something broke on our side"
      text="It’s not you. Nothing you entered was lost — try again in a moment."
      actions={<><Button variant="secondary" icon="refresh-cw" onClick={onRetry || (() => window.location.reload())}>Try again</Button><a className="btn btn--ghost" href="/dashboard">Go to dashboard</a></>}
      meta={`Reference ${Date.now().toString(36).toUpperCase()}`}
    />
  );
}

export function OfflinePage() {
  return (
    <SystemPage
      icon="wifi-off"
      tone="neutral"
      title="You’re offline"
      text="Check your connection. We’ll reload as soon as you’re back."
      actions={<Button variant="secondary" icon="refresh-cw" onClick={() => window.location.reload()}>Retry</Button>}
    />
  );
}

export function FullPageLoader({ label = 'Loading' }) {
  return (
    <div className="full-page-center" role="status" data-component="FullPageLoader">
      <div className="stack" style={{ alignItems: 'center', gap: 14 }}>
        <span className="brand__mark" style={{ width: 48, height: 48, borderRadius: 14 }}><Icon name="check-check" size={26} strokeWidth={2.4} /></span>
        <span className="loading-note"><Spinner size={16} /> {label}</span>
      </div>
    </div>
  );
}

export default NotFoundPage;
