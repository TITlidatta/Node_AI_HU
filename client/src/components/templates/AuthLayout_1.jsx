/**
 * @atomic template
 * @component AuthLayout
 * @spec Login / Register (pages 13–14): split screen — left brand panel (headline, three value points,
 *       a sample request card), right form column (max 400 px). Tablet & mobile show the form only.
 * @composedOf atoms/Icon, atoms/StatusBadge, atoms/Avatar, organisms/Brand, organisms/ToastHost
 */
import { Icon } from '../atoms/Icon_1';
import { StatusBadge, TypeChip } from '../atoms/Badge_1';
import { Avatar } from '../atoms/Avatar_1';
import { Brand } from '../organisms/TopNav_1';
import { ToastHost } from '../organisms/ToastHost_4';

const POINTS = [
  { icon: 'workflow', text: 'Multi-step approvals that route themselves' },
  { icon: 'timer', text: 'SLA timers and automatic escalation' },
  { icon: 'history', text: 'A complete, tamper-proof audit trail' },
];

/** @param {{ children: React.ReactNode }} props */
export function AuthLayout({ children }) {
  return (
    <div className="auth" data-atomic="template" data-component="AuthLayout">
      <aside className="auth__panel" aria-hidden="true">
        <Brand size="lg" />
        <div className="auth__pitch">
          <h2 className="auth__headline">Approvals, without the chasing.</h2>
          <p className="auth__lede">Raise leave, work-from-home and expense requests in seconds. Every approver, deadline and decision in one place.</p>
          <div className="auth__points">
            {POINTS.map((p) => (
              <div className="auth__point" key={p.icon}><span className="auth__point-icon"><Icon name={p.icon} size={18} /></span>{p.text}</div>
            ))}
          </div>
          <div className="auth__preview">
            <div className="row-between" style={{ marginBottom: 12 }}>
              <div className="row" style={{ gap: 10 }}>
                <Avatar name="Alex Smith" size="sm" />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>Alex Smith</div>
                  <div className="t-small" style={{ color: 'var(--text-tertiary)' }}>Leave · Dec 21–25 · 4 days</div>
                </div>
              </div>
              <StatusBadge status="APPROVED" size="sm" />
            </div>
            <div className="row" style={{ gap: 8 }}>
              <TypeChip type="LEAVE" size="sm" />
              <span className="t-small" style={{ color: 'var(--text-secondary)' }}>Approved by Priya Nair → Isha Rao</span>
            </div>
          </div>
        </div>
        <p className="auth__foot">© {new Date().getFullYear()} ApproveIt · Approval workflow engine</p>
      </aside>
      <main className="auth__form-side" id="main">
        <div className="auth__card">
          <div className="auth__mobile-brand"><Brand size="lg" /></div>
          {children}
        </div>
      </main>
      <ToastHost />
    </div>
  );
}

export default AuthLayout;
