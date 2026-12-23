/**
 * @atomic page
 * @component HealthPage
 * @spec 1.1 Health page (System pages, page 25): API and database status, version, uptime, last checked;
 *       refreshes every 15 s; public route /health
 * @composedOf templates/PageHeader, atoms/Card, atoms/Badge, atoms/Button, atoms/Icon
 */
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../templates/PageHeader_1';
import { Card } from '../atoms/Card_1';
import { Badge } from '../atoms/Badge_1';
import { Button } from '../atoms/Button_1';
import { Icon } from '../atoms/Icon_1';
import { useGetHealthQuery } from '../../features/health/healthApi_1';
import { relativeTime } from '../../utils/format_1';

const uptime = (s = 0) => (s < 3600 ? `${Math.round(s / 60)} min` : s < 86400 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : `${Math.floor(s / 86400)} d ${Math.floor((s % 86400) / 3600)} h`);

function StatusTile({ icon, label, up, detail }) {
  return (
    <Card>
      <div className="row-between">
        <span className="row" style={{ gap: 10 }}><span className="stat__icon"><Icon name={icon} size={18} /></span><strong>{label}</strong></span>
        <Badge tone={up ? 'success' : 'danger'} dot>{up ? 'Operational' : 'Down'}</Badge>
      </div>
      <p className="t-small" style={{ color: 'var(--text-tertiary)', marginTop: 12 }}>{detail}</p>
    </Card>
  );
}

export function HealthPage() {
  const { data, error, isLoading, isFetching, refetch, fulfilledTimeStamp } = useGetHealthQuery(undefined, { pollingInterval: 15000 });
  useEffect(() => { document.title = 'System status · ApproveIt'; }, []);
  const body = data || error?.data || {};
  const apiUp = Boolean(data || (error && error.status === 503));
  const dbUp = body.database === 'UP';
  return (
    <div className="shell__main" data-atomic="page" data-component="HealthPage">
      <PageHeader
        title="System status"
        subtitle={isLoading ? 'Checking…' : apiUp && dbUp ? 'All systems operational' : 'Some systems are having trouble'}
        actions={<><Button variant="secondary" icon="refresh-cw" onClick={refetch} loading={isFetching} loadingText="Checking">Check now</Button><Link className="btn btn--ghost" to="/dashboard">Back to app</Link></>}
      />
      <div className="health-grid">
        <StatusTile icon="server" label="API server" up={apiUp} detail={apiUp ? `Version ${body.version || '—'} · up ${uptime(body.uptimeSeconds)}` : 'The server is not responding.'} />
        <StatusTile icon="database" label="Database" up={dbUp} detail={dbUp ? 'MongoDB connection healthy' : 'Cannot reach MongoDB'} />
        <StatusTile icon="clock" label="Last checked" up={apiUp} detail={fulfilledTimeStamp ? relativeTime(fulfilledTimeStamp) : '—'} />
      </div>
    </div>
  );
}

export default HealthPage;
