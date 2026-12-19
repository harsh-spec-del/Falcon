import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Cpu,
  HardDrive,
  MemoryStick,
  Network as NetIcon,
  Pause,
  Play,
  Radar,
  RefreshCw,
  Search,
  Server,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  INCIDENTS,
  INFRA_SERIES,
  LIVE_ALERTS,
  MONITORED_SERVICES,
  NODE_METRICS,
} from '../../data/mockData';
import type {
  EnvironmentFilter,
  HealthStatus,
  MonitoredService,
  ServiceType,
  TimeRange,
} from '../../types/falcon';
import { cn, DEMO_NOW_ISO, formatNumber, formatUtc } from '../../utils/format';
import {
  EmptyState,
  EnvTag,
  Eyebrow,
  HealthBadge,
  KpiCard,
  ServiceTypeBadge,
  SeverityBadge,
} from '../ui/Primitives';

const TIME_RANGES: Array<{ value: TimeRange; label: string }> = [
  { value: '15m', label: '15m' },
  { value: '1h', label: '1h' },
  { value: '6h', label: '6h' },
  { value: '24h', label: '24h' },
];

const SERVICE_TYPES: Array<'all' | ServiceType> = [
  'all',
  'Application',
  'Database',
  'Pipeline',
  'Infrastructure',
];

const HEALTH_FILTERS: Array<'all' | HealthStatus> = [
  'all',
  'Healthy',
  'Degraded',
  'Unavailable',
];

function renderServiceMetricsCell(svc: MonitoredService) {
  if (svc.type === 'Application' && svc.applicationMetrics) {
    const m = svc.applicationMetrics;
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
        <span>
          <span className="text-[#64748B]">Latency:</span>{' '}
          <strong className={m.latencyP95Ms > 500 ? 'text-[#B45309]' : 'text-[#0D121F]'}>
            {m.latencyP95Ms} ms
          </strong>
        </span>
        <span>
          <span className="text-[#64748B]">RPS:</span>{' '}
          <strong className="text-[#0D121F]">{formatNumber(m.requestRateRps)}</strong>
        </span>
        <span>
          <span className="text-[#64748B]">Errors:</span>{' '}
          <strong className={m.errorRatePct > 2 ? 'text-[#DC2626]' : 'text-[#047857]'}>
            {m.errorRatePct}%
          </strong>
        </span>
      </div>
    );
  }
  if (svc.type === 'Database' && svc.databaseMetrics) {
    const m = svc.databaseMetrics;
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
        <span>
          <span className="text-[#64748B]">Active Conns:</span>{' '}
          <strong className="text-[#0D121F]">{m.activeConnections}</strong>
        </span>
        <span>
          <span className="text-[#64748B]">Pool Util:</span>{' '}
          <strong className={m.poolUtilizationPct >= 85 ? 'text-[#DC2626]' : 'text-[#0D121F]'}>
            {m.poolUtilizationPct}%
          </strong>
        </span>
        <span>
          <span className="text-[#64748B]">Query Latency:</span>{' '}
          <strong className={m.queryLatencyMs > 150 ? 'text-[#B45309]' : 'text-[#0D121F]'}>
            {m.queryLatencyMs} ms
          </strong>
        </span>
      </div>
    );
  }
  if (svc.type === 'Pipeline' && svc.pipelineMetrics) {
    const m = svc.pipelineMetrics;
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
        <span>
          <span className="text-[#64748B]">Lag:</span>{' '}
          <strong className={m.processingLagSec > 300 ? 'text-[#DC2626]' : 'text-[#0D121F]'}>
            {m.processingLagSec}s
          </strong>
        </span>
        <span>
          <span className="text-[#64748B]">Backlog:</span>{' '}
          <strong className={m.queueBacklog > 5000 ? 'text-[#B45309]' : 'text-[#0D121F]'}>
            {formatNumber(m.queueBacklog)}
          </strong>
        </span>
        <span>
          <span className="text-[#64748B]">Failed:</span>{' '}
          <strong className={m.failedMessages > 100 ? 'text-[#DC2626]' : 'text-[#047857]'}>
            {formatNumber(m.failedMessages)}
          </strong>
        </span>
      </div>
    );
  }
  if (svc.type === 'Infrastructure' && svc.infrastructureMetrics) {
    const m = svc.infrastructureMetrics;
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
        <span>
          <span className="text-[#64748B]">CPU:</span>{' '}
          <strong className="text-[#0D121F]">{m.cpuPct}%</strong>
        </span>
        <span>
          <span className="text-[#64748B]">Memory:</span>{' '}
          <strong className="text-[#0D121F]">{m.memoryPct}%</strong>
        </span>
        <span>
          <span className="text-[#64748B]">Availability:</span>{' '}
          <strong className="text-[#047857]">{m.availabilityPct.toFixed(2)}%</strong>
        </span>
      </div>
    );
  }
  return <span className="text-xs text-[#94A3B8]">—</span>;
}

function getSeriesMeta(type: ServiceType) {
  switch (type) {
    case 'Application':
      return [
        { key: 'primary', label: 'p95 Latency (ms)', color: '#0038FF' },
        { key: 'secondary', label: 'Request Rate (req/s)', color: '#10B981' },
        { key: 'tertiary', label: 'Error Rate (%)', color: '#EF4444' },
      ] as const;
    case 'Database':
      return [
        { key: 'primary', label: 'Active Connections', color: '#0038FF' },
        { key: 'secondary', label: 'Pool Utilization (%)', color: '#F59E0B' },
        { key: 'tertiary', label: 'Query Latency (ms)', color: '#6366F1' },
      ] as const;
    case 'Pipeline':
      return [
        { key: 'primary', label: 'Processing Lag (s)', color: '#7C3AED' },
        { key: 'secondary', label: 'Queue Backlog', color: '#F59E0B' },
        { key: 'tertiary', label: 'Failed Messages', color: '#EF4444' },
      ] as const;
    case 'Infrastructure':
      return [
        { key: 'primary', label: 'CPU Utilization (%)', color: '#0038FF' },
        { key: 'secondary', label: 'Memory Utilization (%)', color: '#10B981' },
        { key: 'tertiary', label: 'Availability (%)', color: '#0EA5E9' },
      ] as const;
  }
}

export function LiveMonitoring({
  onOpenIncident,
}: {
  onOpenIncident: (incidentId: string) => void;
}) {
  const [timeRange, setTimeRange] = useState<TimeRange>('1h');
  const [environment, setEnvironment] = useState<EnvironmentFilter>('all');
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
  const [lastUpdated, setLastUpdated] = useState<string>(DEMO_NOW_ISO);
  const [refreshing, setRefreshing] = useState(false);

  const [infraView, setInfraView] = useState<'cluster' | 'node'>('cluster');
  const [serviceSearch, setServiceSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ServiceType>('all');
  const [healthFilter, setHealthFilter] = useState<'all' | HealthStatus>('all');
  const [selectedService, setSelectedService] = useState<MonitoredService | null>(null);

  const triggerManualRefresh = () => {
    setRefreshing(true);
    window.setTimeout(() => {
      setLastUpdated(new Date(Date.parse(lastUpdated) + 15_000).toISOString());
      setRefreshing(false);
    }, 350);
  };

  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      setLastUpdated((prev) => new Date(Date.parse(prev) + 30_000).toISOString());
    }, 30_000);
    return () => window.clearInterval(id);
  }, [autoRefresh]);

  const envServices = useMemo(
    () =>
      environment === 'all'
        ? MONITORED_SERVICES
        : MONITORED_SERVICES.filter((s) => s.environment === environment),
    [environment],
  );

  const filteredServices = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    return envServices.filter((svc) => {
      if (typeFilter !== 'all' && svc.type !== typeFilter) return false;
      if (healthFilter !== 'all' && svc.status !== healthFilter) return false;
      if (
        q &&
        !svc.name.toLowerCase().includes(q) &&
        !svc.type.toLowerCase().includes(q) &&
        !svc.owner.toLowerCase().includes(q) &&
        !svc.cluster.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [envServices, serviceSearch, typeFilter, healthFilter]);

  const envNodes = useMemo(
    () =>
      environment === 'all'
        ? NODE_METRICS
        : NODE_METRICS.filter((n) => n.environment === environment),
    [environment],
  );

  const envAlerts = useMemo(
    () =>
      environment === 'all'
        ? LIVE_ALERTS
        : LIVE_ALERTS.filter((a) => a.environment === environment),
    [environment],
  );

  const infraData = INFRA_SERIES[timeRange][environment];
  const latestPoint = infraData[infraData.length - 1];

  const healthyCount = envServices.filter((s) => s.status === 'Healthy').length;
  const activeAlertsCount = envAlerts.length;
  const anomalyCount = envAlerts.filter((a) => a.kind === 'Anomaly').length;

  const charts = [
    {
      title: 'CPU Utilization',
      key: 'cpu' as const,
      unit: '%',
      value: `${latestPoint.cpu}%`,
      color: '#0038FF',
      gradId: 'gradCpu',
      icon: Cpu,
      domain: [0, 100] as [number, number],
    },
    {
      title: 'Memory Utilization',
      key: 'memory' as const,
      unit: '%',
      value: `${latestPoint.memory}%`,
      color: '#6366F1',
      gradId: 'gradMem',
      icon: MemoryStick,
      domain: [0, 100] as [number, number],
    },
    {
      title: 'Network Throughput',
      key: 'networkMbps' as const,
      unit: ' Mbps',
      value: `${formatNumber(latestPoint.networkMbps)} Mbps`,
      color: '#10B981',
      gradId: 'gradNet',
      icon: NetIcon,
      domain: ['auto', 'auto'] as ['auto', 'auto'],
    },
    {
      title: 'Disk Utilization',
      key: 'disk' as const,
      unit: '%',
      value: `${latestPoint.disk}%`,
      color: '#F59E0B',
      gradId: 'gradDisk',
      icon: HardDrive,
      domain: [0, 100] as [number, number],
    },
  ];

  return (
    <div className="space-y-6">
      {/* Monitoring Controls Bar */}
      <section className="card-surface flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Time Range */}
          <div className="inline-flex items-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
            {TIME_RANGES.map((tr) => (
              <button
                key={tr.value}
                type="button"
                onClick={() => setTimeRange(tr.value)}
                className={cn(
                  'rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                  timeRange === tr.value
                    ? 'bg-[#0038FF] text-white shadow-xs'
                    : 'text-[#475569] hover:text-[#0D121F]',
                )}
              >
                {tr.label}
              </button>
            ))}
          </div>

          {/* Environment Filter */}
          <label className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs">
            <span className="font-medium text-[#64748B]">Env</span>
            <select
              value={environment}
              onChange={(e) => setEnvironment(e.target.value as EnvironmentFilter)}
              className="bg-transparent font-semibold text-[#0D121F] focus:outline-none cursor-pointer"
            >
              <option value="all">All Environments</option>
              <option value="production">Production</option>
              <option value="staging">Staging</option>
              <option value="demo">Demo Sandbox</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Last Updated Timestamp */}
          <span className="font-mono-tabular inline-flex items-center gap-1.5 text-[11px] text-[#64748B]">
            <Clock className="h-3.5 w-3.5" />
            Updated {formatUtc(lastUpdated, { timeOnly: true })}
          </span>

          {/* Auto-refresh control */}
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
              autoRefresh
                ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                : 'border-[#E2E8F0] bg-white text-[#475569] hover:text-[#0D121F]',
            )}
          >
            {autoRefresh ? (
              <>
                <Pause className="h-3 w-3" />
                Auto-refresh: 30s
              </>
            ) : (
              <>
                <Play className="h-3 w-3" />
                Auto-refresh: Off
              </>
            )}
          </button>

          <button
            type="button"
            onClick={triggerManualRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D121F] hover:border-[#0038FF] hover:text-[#0038FF] transition-colors cursor-pointer"
            aria-label="Refresh telemetry snapshot"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} />
            Refresh
          </button>
        </div>
      </section>

      {/* Top-level Overview Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Services"
          value={envServices.length}
          sublabel={environment === 'all' ? 'All environments' : `Filtered: ${environment}`}
          accentColor="#0038FF"
          icon={<Server className="h-4 w-4 text-[#0038FF]" />}
        />
        <KpiCard
          label="Healthy Services"
          value={healthyCount}
          sublabel={`${envServices.length - healthyCount} degraded or unavailable`}
          accentColor="#10B981"
          valueTone="emerald"
          icon={<CheckCircle2 className="h-4 w-4 text-[#059669]" />}
        />
        <KpiCard
          label="Active Alerts"
          value={activeAlertsCount}
          sublabel="Correlated & standalone triggers"
          accentColor="#EF4444"
          valueTone="red"
          icon={<AlertCircle className="h-4 w-4 text-[#DC2626]" />}
        />
        <KpiCard
          label="Anomalies Detected"
          value={anomalyCount}
          sublabel={`Window: last ${timeRange}`}
          accentColor="#F59E0B"
          valueTone="amber"
          icon={<Radar className="h-4 w-4 text-[#D97706]" />}
        />
      </section>

      {/* Infrastructure Performance */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Eyebrow>Infrastructure Performance · {timeRange} Window</Eyebrow>
            <h2 className="font-display mt-1 text-lg font-bold text-[#0D121F]">
              {infraView === 'cluster' ? 'Cluster-Level Telemetry' : 'Node-Level Breakdown'}
            </h2>
          </div>

          <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setInfraView('cluster')}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                infraView === 'cluster'
                  ? 'bg-[#0A0F24] text-white'
                  : 'text-[#64748B] hover:text-[#0D121F]',
              )}
            >
              Cluster View
            </button>
            <button
              type="button"
              onClick={() => setInfraView('node')}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                infraView === 'node'
                  ? 'bg-[#0A0F24] text-white'
                  : 'text-[#64748B] hover:text-[#0D121F]',
              )}
            >
              Node Breakdown ({envNodes.length})
            </button>
          </div>
        </div>

        {infraView === 'cluster' ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {charts.map((ch) => {
              const Icon = ch.icon;
              return (
                <div key={ch.key} className="card-surface p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-8 w-8 items-center justify-center rounded-lg"
                        style={{ backgroundColor: `${ch.color}14`, color: ch.color }}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-[#0D121F]">{ch.title}</h3>
                        <p className="text-[11px] text-[#64748B]">Simulated demo series (UTC)</p>
                      </div>
                    </div>
                    <p className="font-display tabular-nums text-xl font-bold text-[#0D121F]">
                      {ch.value}
                    </p>
                  </div>
                  <div className="mt-4 h-[180px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={infraData} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
                        <defs>
                          <linearGradient id={ch.gradId} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={ch.color} stopOpacity={0.22} />
                            <stop offset="95%" stopColor={ch.color} stopOpacity={0.01} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="#EEF2F7" strokeDasharray="3 3" vertical={false} />
                        <XAxis
                          dataKey="time"
                          tick={{ fontSize: 10, fill: '#64748B' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          domain={ch.domain}
                          tick={{ fontSize: 10, fill: '#64748B' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '10px',
                            border: '1px solid #E2E8F0',
                            fontSize: '12px',
                            boxShadow: '0 10px 25px -10px rgba(10,15,36,0.18)',
                          }}
                          formatter={(val: number) => [`${val}${ch.unit}`, ch.title]}
                          labelFormatter={(lbl) => `${lbl} UTC`}
                        />
                        <Area
                          type="monotone"
                          dataKey={ch.key}
                          stroke={ch.color}
                          strokeWidth={2.2}
                          fill={`url(#${ch.gradId})`}
                          activeDot={{ r: 4, strokeWidth: 0 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="card-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
                    <th className="px-5 py-3">Node</th>
                    <th className="px-4 py-3">Cluster / Zone</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">CPU</th>
                    <th className="px-4 py-3">Memory</th>
                    <th className="px-4 py-3">Network</th>
                    <th className="px-4 py-3">Disk</th>
                    <th className="px-5 py-3">Pods</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F7] text-[12.5px]">
                  {envNodes.map((node) => (
                    <tr key={node.nodeId} className="hover:bg-[#F5F7FD] transition-colors">
                      <td className="px-5 py-3.5">
                        <p className="font-mono-tabular font-semibold text-[#0D121F]">{node.nodeId}</p>
                        <div className="mt-1">
                          <EnvTag env={node.environment} />
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#475569]">
                        <p className="font-medium text-[#0D121F]">{node.cluster}</p>
                        <p className="font-mono-tabular text-[11px] text-[#64748B]">{node.zone}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <HealthBadge status={node.status} />
                      </td>
                      {[
                        { val: node.cpu, warn: 75, crit: 85 },
                        { val: node.memory, warn: 75, crit: 85 },
                      ].map((metric, i) => (
                        <td key={i} className="px-4 py-3.5 w-[130px]">
                          <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums">
                            <span>{metric.val}%</span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#EEF2F7]">
                            <div
                              className={cn(
                                'h-full rounded-full',
                                metric.val >= metric.crit
                                  ? 'bg-[#EF4444]'
                                  : metric.val >= metric.warn
                                  ? 'bg-[#F59E0B]'
                                  : 'bg-[#0038FF]',
                              )}
                              style={{ width: `${metric.val}%` }}
                            />
                          </div>
                        </td>
                      ))}
                      <td className="px-4 py-3.5 font-mono-tabular text-xs text-[#0D121F]">
                        {formatNumber(node.networkMbps)} Mbps
                      </td>
                      <td className="px-4 py-3.5 font-mono-tabular text-xs text-[#0D121F]">
                        {node.disk}%
                      </td>
                      <td className="px-5 py-3.5 font-mono-tabular text-xs text-[#475569]">
                        {node.podsRunning}/{node.podsTotal}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Unified Service Health Table (ONE single searchable list) */}
      <section className="card-surface overflow-hidden">
        <div className="border-b border-[#E2E8F0] px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <Eyebrow dotColor="#10B981">Unified Service Health</Eyebrow>
              <h2 className="font-display mt-1 text-lg font-bold text-[#0D121F]">
                All Monitored Services
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Click any service row to inspect detailed metrics, metadata, and correlated alerts.
              </p>
            </div>
            <span className="font-mono-tabular rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#475569]">
              {filteredServices.length} / {envServices.length} shown
            </span>
          </div>

          {/* Search & Filters */}
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="search"
                value={serviceSearch}
                onChange={(e) => setServiceSearch(e.target.value)}
                placeholder="Search service, cluster, or owner..."
                className="w-full rounded-xl border border-[#CBD5E1] bg-white py-2 pl-9 pr-3 text-xs text-[#0D121F] placeholder:text-[#94A3B8] focus:border-[#0038FF] focus:outline-none focus:ring-2 focus:ring-[#0038FF]/15"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {SERVICE_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer',
                    typeFilter === t
                      ? 'border-[#0038FF] bg-[#0038FF] text-white'
                      : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1] hover:text-[#0D121F]',
                  )}
                >
                  {t === 'all' ? 'All Types' : t}
                </button>
              ))}
            </div>

            <select
              value={healthFilter}
              onChange={(e) => setHealthFilter(e.target.value as 'all' | HealthStatus)}
              className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0D121F] focus:border-[#0038FF] focus:outline-none cursor-pointer"
              aria-label="Filter by health status"
            >
              {HEALTH_FILTERS.map((h) => (
                <option key={h} value={h}>
                  {h === 'all' ? 'All Statuses' : h}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredServices.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No matching services"
              description="No monitored services match your current search query or filters."
              actionLabel="Reset filters"
              onAction={() => {
                setServiceSearch('');
                setTypeFilter('all');
                setHealthFilter('all');
              }}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
                  <th className="px-6 py-3">Service Name</th>
                  <th className="px-4 py-3">Service Type</th>
                  <th className="px-4 py-3">Health Status</th>
                  <th className="px-4 py-3">Relevant Performance Metrics</th>
                  <th className="px-6 py-3 text-right">Last Updated (UTC)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7] text-[13px]">
                {filteredServices.map((svc) => (
                  <tr
                    key={svc.id}
                    onClick={() => setSelectedService(svc)}
                    className="group cursor-pointer hover:bg-[#F5F7FD] transition-colors"
                  >
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular text-[13px] font-semibold text-[#0D121F] group-hover:text-[#0038FF] transition-colors">
                          {svc.name}
                        </span>
                        <EnvTag env={svc.environment} />
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#64748B]">
                        {svc.cluster} · {svc.owner}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <ServiceTypeBadge type={svc.type} />
                    </td>
                    <td className="px-4 py-3.5">
                      <HealthBadge status={svc.status} />
                    </td>
                    <td className="px-4 py-3.5">{renderServiceMetricsCell(svc)}</td>
                    <td className="px-6 py-3.5 text-right font-mono-tabular text-xs text-[#64748B] whitespace-nowrap">
                      {formatUtc(svc.lastUpdated, { timeOnly: true })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Live Alerts & Anomalies */}
      <section className="card-surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-6 py-4">
          <div>
            <Eyebrow dotColor="#F97316">Live Alerts & Anomalies</Eyebrow>
            <h2 className="font-display mt-1 text-base font-bold text-[#0D121F]">
              Detected Signals
            </h2>
          </div>
          <span className="font-mono-tabular text-xs text-[#64748B]">
            {envAlerts.length} active items
          </span>
        </div>

        {envAlerts.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No active alerts or anomalies"
              description="No signals have been triggered in the selected environment."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
                  <th className="px-6 py-3">Severity</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Affected Service</th>
                  <th className="px-4 py-3">Detected (UTC)</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-6 py-3 text-right">Related Incident</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7] text-[12.5px]">
                {envAlerts.map((alert) => (
                  <tr key={alert.id} className="hover:bg-[#FAFBFD] transition-colors">
                    <td className="px-6 py-3.5">
                      <SeverityBadge severity={alert.severity} />
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={cn(
                          'inline-flex rounded-md border px-2 py-0.5 text-[10.5px] font-semibold',
                          alert.kind === 'Anomaly'
                            ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]',
                        )}
                      >
                        {alert.kind}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono-tabular text-xs font-semibold text-[#0D121F] whitespace-nowrap">
                      {alert.affectedService}
                    </td>
                    <td className="px-4 py-3.5 font-mono-tabular text-xs text-[#64748B] whitespace-nowrap">
                      {formatUtc(alert.detectedAt, { compact: true })}
                    </td>
                    <td className="px-4 py-3.5 text-[#334155] leading-snug max-w-md">
                      {alert.description}
                    </td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      {alert.relatedIncidentId ? (
                        <button
                          type="button"
                          onClick={() => onOpenIncident(alert.relatedIncidentId!)}
                          className="font-mono-tabular rounded-lg border border-[#C7D7FE] bg-[#EBF0FF] px-2.5 py-1 text-[11px] font-semibold text-[#0038FF] hover:bg-[#0038FF] hover:text-white transition-colors cursor-pointer"
                        >
                          {alert.relatedIncidentId}
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#94A3B8]">No incident</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Service Detail Metrics Slide-Over Drawer */}
      {selectedService && (
        <ServiceDetailDrawer
          service={selectedService}
          onClose={() => setSelectedService(null)}
          onOpenIncident={(id) => {
            setSelectedService(null);
            onOpenIncident(id);
          }}
        />
      )}
    </div>
  );
}

function ServiceDetailDrawer({
  service,
  onClose,
  onOpenIncident,
}: {
  service: MonitoredService;
  onClose: () => void;
  onOpenIncident: (incidentId: string) => void;
}) {
  const seriesMeta = getSeriesMeta(service.type);
  const relatedIncidents = INCIDENTS.filter((i) => i.affectedServiceId === service.id);
  const relatedAlerts = LIVE_ALERTS.filter((a) => a.serviceId === service.id);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#0A0F24]/50 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl border-l border-[#E2E8F0]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] bg-[#FAFBFD] px-6 py-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <ServiceTypeBadge type={service.type} />
              <HealthBadge status={service.status} />
              <EnvTag env={service.environment} />
            </div>
            <h2 className="font-mono-tabular mt-2.5 text-xl font-bold text-[#0D121F] truncate">
              {service.name}
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              {service.owner} · {service.cluster} ({service.region}) · {service.version}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#64748B] hover:text-[#0D121F] cursor-pointer"
            aria-label="Close service details"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Current snapshot summary */}
          <div>
            <Eyebrow>Current Performance Snapshot</Eyebrow>
            <div className="mt-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              {renderServiceMetricsCell(service)}
              <p className="font-mono-tabular mt-2 text-[10.5px] text-[#64748B]">
                Last updated: {formatUtc(service.lastUpdated)} · Read-only telemetry
              </p>
            </div>
          </div>

          {/* Per-metric mini charts */}
          <div className="space-y-4">
            <Eyebrow>Detailed Metrics Trend (UTC)</Eyebrow>
            {seriesMeta.map((sm) => (
              <div key={sm.key} className="rounded-xl border border-[#E2E8F0] p-4">
                <p className="text-xs font-semibold text-[#0D121F]">{sm.label}</p>
                <div className="mt-2 h-[120px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={service.series} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id={`svc-${sm.key}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={sm.color} stopOpacity={0.22} />
                          <stop offset="95%" stopColor={sm.color} stopOpacity={0.01} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="#EEF2F7" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid #E2E8F0',
                          fontSize: '11px',
                        }}
                        labelFormatter={(lbl) => `${lbl} UTC`}
                      />
                      <Area
                        type="monotone"
                        dataKey={sm.key}
                        name={sm.label}
                        stroke={sm.color}
                        strokeWidth={2}
                        fill={`url(#svc-${sm.key})`}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ))}
          </div>

          {/* Related Alerts */}
          <div>
            <Eyebrow dotColor="#F97316">Related Alerts ({relatedAlerts.length})</Eyebrow>
            {relatedAlerts.length === 0 ? (
              <p className="mt-2 text-xs text-[#64748B]">No active alerts on this service.</p>
            ) : (
              <div className="mt-2.5 space-y-2">
                {relatedAlerts.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <SeverityBadge severity={a.severity} />
                      <span className="font-mono-tabular text-[10px] text-[#64748B]">
                        {formatUtc(a.detectedAt, { compact: true })}
                      </span>
                    </div>
                    <p className="mt-2 text-[#334155] leading-snug">{a.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Related Incidents */}
          <div>
            <Eyebrow dotColor="#EF4444">Related Incidents ({relatedIncidents.length})</Eyebrow>
            {relatedIncidents.length === 0 ? (
              <p className="mt-2 text-xs text-[#64748B]">No incidents linked to this service.</p>
            ) : (
              <div className="mt-2.5 space-y-2">
                {relatedIncidents.map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => onOpenIncident(inc.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3 text-left hover:border-[#0038FF] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="font-mono-tabular text-[11px] font-bold text-[#0038FF]">{inc.id}</p>
                      <p className="mt-0.5 text-xs font-semibold text-[#0D121F] truncate">{inc.title}</p>
                    </div>
                    <SeverityBadge severity={inc.severity} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
