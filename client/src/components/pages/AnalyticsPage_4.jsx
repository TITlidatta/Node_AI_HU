/**
 * @atomic page
 * @component AnalyticsPage
 * @spec Brownie · Analytics (page 61) · route /analytics (HR, Admin): period switch (4 / 8 / 12 / 26 weeks),
 *       average approval time per week (line + area, change vs previous period), rejection rate by type (bars),
 *       bottleneck heatmap (median hours per approver × weekday) and the three slowest approvers.
 *       Charts are hand-drawn SVG (no chart library) with text alternatives.
 * @composedOf templates/PageHeader, molecules/SegmentedControl, molecules/Delta, atoms/Card, atoms/Avatar, atoms/Badge
 */
import { useEffect, useState } from 'react';
import { PageHeader } from '../templates/PageHeader_1';
import { SegmentedControl } from '../molecules/SegmentedControl_2';
import { Delta } from '../molecules/StatCard_4';
import { EmptyState, ErrorState } from '../molecules/EmptyState_5';
import { Card } from '../atoms/Card_1';
import { Avatar } from '../atoms/Avatar_1';
import { RoleChip } from '../atoms/Badge_1';
import { Skeleton } from '../atoms/Skeleton_5';
import { useGetAnalyticsQuery } from '../../features/analytics/analyticsApi_4';
import { REQUEST_TYPE_LABELS } from '../../utils/constants_1';
import { hoursLabel, shortDate } from '../../utils/format_1';

const TYPE_COLORS = { LEAVE: 'var(--chart-1)', WFH: 'var(--chart-2)', EXPENSE: 'var(--chart-3)' };
export const heatLevel = (h) => (h === null || h === undefined ? 0 : h < 4 ? 1 : h < 12 ? 2 : h < 24 ? 3 : 4);

/** Line chart of { weekStart, hours } (gaps for weeks without decisions) */
export function LineChart({ series = [], width = 640, height = 220 }) {
  const pad = { l: 36, r: 12, t: 12, b: 28 };
  const vals = series.map((p) => p.hours).filter((v) => v !== null && v !== undefined);
  const max = Math.max(4, ...vals) * 1.15;
  const x = (i) => pad.l + (series.length > 1 ? (i / (series.length - 1)) * (width - pad.l - pad.r) : 0);
  const y = (v) => pad.t + (1 - v / max) * (height - pad.t - pad.b);
  const pts = series.map((p, i) => (p.hours === null || p.hours === undefined ? null : [x(i), y(p.hours)]));
  const segs = [];
  let cur = [];
  pts.forEach((p) => { if (p) cur.push(p); else if (cur.length) { segs.push(cur); cur = []; } });
  if (cur.length) segs.push(cur);
  const ticks = [0, max / 2, max].map((v) => Math.round(v));
  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Average approval time per week: ${series.map((p) => `${shortDate(p.weekStart)} ${p.hours ?? 'no data'}`).join(', ')}`}>
      {ticks.map((t) => <g key={t}><line className="chart__grid" x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} /><text className="chart__axis" x={pad.l - 8} y={y(t) + 4} textAnchor="end">{t}h</text></g>)}
      {series.map((p, i) => (i % Math.ceil(series.length / 6) === 0 || i === series.length - 1) && <text key={p.weekStart} className="chart__axis" x={x(i)} y={height - 8} textAnchor="middle">{shortDate(p.weekStart)}</text>)}
      {segs.map((s, i) => (
        <g key={i}>
          {s.length > 1 && <path className="chart__area" d={`M${s[0][0]},${height - pad.b} ${s.map(([a, b]) => `L${a},${b}`).join(' ')} L${s[s.length - 1][0]},${height - pad.b} Z`} />}
          <path className="chart__line" d={s.map(([a, b], j) => `${j ? 'L' : 'M'}${a},${b}`).join(' ')} />
          {s.map(([a, b]) => <circle key={`${a}`} className="chart__dot" cx={a} cy={b} r="3.5" />)}
        </g>
      ))}
    </svg>
  );
}

export function AnalyticsPage() {
  const [weeks, setWeeks] = useState('12');
  const { data, isLoading, isFetching, error, refetch } = useGetAnalyticsQuery(Number(weeks));
  useEffect(() => { document.title = 'Analytics · ApproveIt'; }, []);
  const vals = (data?.avgApproval.series || []).map((p) => p.hours).filter((v) => v !== null && v !== undefined);
  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;

  return (
    <div data-atomic="page" data-component="AnalyticsPage">
      <PageHeader
        breadcrumb={[{ label: 'All Requests', to: '/requests/all' }, { label: 'Analytics' }]}
        title="Analytics"
        subtitle="How fast requests move and where they get stuck."
        actions={<SegmentedControl label="Period" size="sm" value={weeks} onChange={setWeeks} options={[{ value: '4', label: '4 w' }, { value: '8', label: '8 w' }, { value: '12', label: '12 w' }, { value: '26', label: '26 w' }]} />}
      />
      {error ? <ErrorState onRetry={refetch} /> : (
        <div className="stack" style={{ gap: 20, opacity: isFetching && data ? 0.6 : 1, transition: 'opacity var(--dur-base)' }}>
          <Card title="Average approval time" sub={`Per week · last ${weeks} weeks`} actions={data && <span className="row" style={{ gap: 10 }}><strong style={{ fontSize: 20 }}>{avg === null ? '—' : hoursLabel(avg)}</strong><Delta value={data.avgApproval.changePct} suffix="%" invert>vs previous</Delta></span>}>
            {isLoading ? <Skeleton h={200} /> : vals.length ? <LineChart series={data.avgApproval.series} /> : <EmptyState compact icon="activity" tone="neutral" title="No decisions in this period" />}
          </Card>
          <div className="dash-split dash-split--even" style={{ marginTop: 0 }}>
            <Card title="Rejection rate by type" sub="Share of decided requests that were rejected">
              {isLoading ? <Skeleton h={120} /> : (
                <div className="hbars">
                  {data.rejectionRate.map((r) => (
                    <div className="hbar" key={r.type}>
                      <span>{REQUEST_TYPE_LABELS[r.type]}</span>
                      <span className="hbar__track" title={`${r.rejected} of ${r.total}`}><span className="hbar__fill" style={{ width: `${r.pct}%`, background: TYPE_COLORS[r.type] }} /></span>
                      <span className="hbar__value">{r.pct}%</span>
                    </div>
                  ))}
                  <p className="t-small" style={{ color: 'var(--text-tertiary)' }}>{data.rejectionRate.map((r) => `${REQUEST_TYPE_LABELS[r.type]} ${r.rejected}/${r.total}`).join(' · ')}</p>
                </div>
              )}
            </Card>
            <Card title="Slowest approvers" sub="Median hours to decide">
              {isLoading ? <Skeleton h={120} /> : data.slowest.length ? (
                <div className="mini-list">
                  {data.slowest.map((p, i) => (
                    <div className="mini-row" key={p.id}>
                      <span className="path__node" style={{ width: 28, height: 28 }}>{i + 1}</span>
                      <Avatar name={p.name} size="sm" />
                      <span className="mini-row__body"><span className="mini-row__title" style={{ display: 'block' }}>{p.name}</span><span className="mini-row__sub">{p.decisions} decisions</span></span>
                      <span className="mini-row__end"><RoleChip role={p.role} size="sm" withIcon={false} /><strong style={{ color: 'var(--text-primary)' }}>{hoursLabel(p.medianHours)}</strong></span>
                    </div>
                  ))}
                </div>
              ) : <EmptyState compact icon="users" tone="neutral" title="No approvers yet" />}
            </Card>
          </div>
          <Card title="Bottleneck heatmap" sub="Median hours to decide, by approver and weekday — darker is slower">
            {isLoading ? <Skeleton h={180} /> : data.heatmap.rows.length ? (
              <div className="table-wrap">
                <table className="heatmap">
                  <thead><tr><th scope="col">Approver</th>{data.heatmap.weekdays.map((d) => <th key={d} scope="col">{d}</th>)}</tr></thead>
                  <tbody>
                    {data.heatmap.rows.map((row) => (
                      <tr key={row.id}>
                        <td className="heatmap__who"><span className="row" style={{ gap: 8 }}><Avatar name={row.name} size="xs" />{row.name}</span></td>
                        {row.byWeekday.map((h, i) => <td key={data.heatmap.weekdays[i]} className={`heat-${heatLevel(h)}`} aria-label={`${row.name}, ${data.heatmap.weekdays[i]}: ${h === null ? 'no decisions' : hoursLabel(h)}`}>{h === null ? '·' : Math.round(h)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="legend"><span><i className="heat-1" /> &lt; 4 h</span><span><i className="heat-2" /> 4–12 h</span><span><i className="heat-3" /> 12–24 h</span><span><i className="heat-4" /> 24 h +</span></div>
              </div>
            ) : <EmptyState compact icon="bar-chart" tone="neutral" title="Not enough decisions yet" />}
          </Card>
        </div>
      )}
    </div>
  );
}

export default AnalyticsPage;
