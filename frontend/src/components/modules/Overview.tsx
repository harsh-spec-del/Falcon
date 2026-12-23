import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Database,
  FileSearch,
  GitBranch,
  Layers,
  RefreshCw,
  Server,
  Siren,
  Sparkles,
} from 'lucide-react';
import { API_BASE_URL } from '../../api/agentClient';
import {
  INCIDENTS,
  LIVE_ALERTS,
  MONITORED_SERVICES,
  RECENT_ACTIVITY,
} from '../../data/mockData';
import type { NavModule, ServiceType } from '../../types/falcon';
import { formatRelativeFromDemoNow, formatUtc } from '../../utils/format';
import { PlatformLayersCard } from '../ui/PlatformLayersCard';
import {
  CircularDotMatrix,
  Eyebrow,
  IncidentStatusBadge,
  SeverityBadge,
} from '../ui/Primitives';

interface IngestedSignalRow {
  signal_id: string;
  signal_type: string;
  affected_service: string;
  severity: string;
  timestamp: string;
  summary?: string;
  source_system?: string;
  environment?: string;
}

const CATEGORY_CARDS: Array<{
  type: ServiceType;
  accent: string;
  subtitle: string;
  items: string[];
}> = [
  {
    type: 'Application',
    accent: '#84A955', // sage (BigPanda Image 5)
    subtitle: 'APIs & Gateways',
    items: ['Latency p95', 'Request rate', 'Error rate'],
  },
  {
    type: 'Database',
    accent: '#E07A5F', // coral
    subtitle: 'Primary & Cache Stores',
    items: ['Active connections', 'Pool utilization', 'Query latency'],
  },
  {
    type: 'Pipeline',
    accent: '#6366F1', // indigo
    subtitle: 'Streaming & Batch Jobs',
    items: ['Processing lag', 'Queue backlog', 'Failed messages'],
  },
  {
    type: 'Infrastructure',
    accent: '#D99B38', // amber
    subtitle: 'Nodes & Compute Pools',
    items: ['CPU & Memory', 'Cluster balance', 'Availability'],
  },
];

export function Overview({
  onNavigate,
  onOpenIncident,
  onOpenAiWorkspace,
  refreshToken,
}: {
  onNavigate: (mod: NavModule) => void;
  onOpenIncident: (incidentId: string) => void;
  onOpenAiWorkspace?: () => void;
  refreshToken?: number;
}) {
  const [signals, setSignals] = useState<IngestedSignalRow[]>([]);
  const [signalsLoading, setSignalsLoading] = useState(true);
  const [signalsError, setSignalsError] = useState<string | null>(null);
  const [hasPolledOnce, setHasPolledOnce] = useState(false);

  const loadSignals = useCallback(async (isBackground = false) => {
    if (!isBackground) {
      setSignalsLoading(true);
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/signals?limit=10`, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as IngestedSignalRow[];
      setSignals(Array.isArray(data) ? data : []);
      setSignalsError(null);
    } catch (e) {
      setSignalsError(e instanceof Error ? e.message : 'Failed to load signals');
      setSignals([]);
    } finally {
      setSignalsLoading(false);
      setHasPolledOnce(true);
    }
  }, []);

  useEffect(() => {
    loadSignals(hasPolledOnce);
    const interval = setInterval(() => loadSignals(true), 8000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadSignals, refreshToken]);

  const totalServices = MONITORED_SERVICES.length;
  const healthyCount = MONITORED_SERVICES.filter((s) => s.status === 'Healthy').length;
  const degradedCount = MONITORED_SERVICES.filter((s) => s.status === 'Degraded').length;
  const unavailableCount = MONITORED_SERVICES.filter((s) => s.status === 'Unavailable').length;

  const activeIncidents = INCIDENTS.filter((i) => i.status !== 'Resolved').length;
  const anomaliesDetected = LIVE_ALERTS.filter((a) => a.kind === 'Anomaly').length;
  const healthyPct = Math.round((healthyCount / totalServices) * 100);
  const degradedPct = Math.round((degradedCount / totalServices) * 100);
  const unavailablePct = Math.round((unavailableCount / totalServices) * 100);
  const anomalyPct = Math.round((anomaliesDetected / Math.max(1, LIVE_ALERTS.length)) * 100);

  const recentIncidents = INCIDENTS.slice(0, 5);

  return (
    <div className="space-y-7">
      {/* 1. BigPanda-style Airy Centered Light Hero */}
      <section className="light-hero-wash rounded-3xl border border-[#F2DFD5] px-6 py-10 text-center sm:px-10 sm:py-12">
        <Eyebrow dotColor="#A84A71">Read-Only Incident Intelligence · Demo Environment</Eyebrow>
        <h2 className="font-display mx-auto mt-3 max-w-2xl text-3xl font-extrabold tracking-tight text-[#2C1421] sm:text-[42px] sm:leading-[1.08]">
          Infrastructure on{' '}
          <span className="text-[#A84A71]">clear sight.</span>
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#4B5563] sm:text-[15px]">
          {healthyCount} of {totalServices} services are healthy across production, staging, and demo clusters. Track alerts, inspect evidence-backed logs, and export structured reports.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('live-monitoring')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#A84A71] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_8px_20px_-8px_rgba(168,74,113,0.75)] hover:bg-[#8C385B] transition-colors cursor-pointer"
          >
            <Activity className="h-3.5 w-3.5" />
            Explore Live Monitoring
          </button>
          <button
            type="button"
            onClick={() => onNavigate('incidents-logs')}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E6C7BA] bg-white px-5 py-2.5 text-xs font-semibold text-[#2C1421] shadow-2xs hover:border-[#A84A71] hover:text-[#A84A71] transition-colors cursor-pointer"
          >
            View Active Incidents ({activeIncidents})
          </button>
        </div>
      </section>

      {/* 2. Signature Isometric Layered Telemetry Card (BigPanda Image 10) */}
      <PlatformLayersCard onNavigate={onNavigate} />

      {/* 2b. Live Ingested Signals from PostgreSQL (integrated from main) */}
      <section className="card-surface overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#FDF1E8] px-5 py-4 sm:px-6">
          <div>
            <Eyebrow dotColor="#10B981">Live Ingested Signals (PostgreSQL)</Eyebrow>
            <h3 className="font-display mt-1 text-lg font-bold text-[#2C1421]">
              Simulator signals visible to the platform
            </h3>
            <p className="mt-1 text-xs text-[#64748B]">
              Reads live rows from <span className="font-mono-tabular">/api/v1/signals</span>. Click{' '}
              <strong className="text-[#2C1421]">Simulate Random Workflow</strong> in the header or use the simulator to inject new signals.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 text-[10px] font-bold text-[#047857]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#10B981]" />
              {signals.length} signal{signals.length === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={() => loadSignals()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6C7BA] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#2C1421] hover:border-[#A84A71] hover:text-[#A84A71] transition-colors cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${signalsLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {signalsError && (
          <div className="border-b border-[#FECACA] bg-[#FEF2F2] px-5 py-3 text-xs text-[#B91C1C]">
            Backend offline or unreachable ({signalsError}). Start FastAPI on{' '}
            <span className="font-mono-tabular">{API_BASE_URL}</span> to stream live PostgreSQL signals.
          </div>
        )}

        <div className="grid grid-cols-1 gap-0 lg:grid-cols-12">
          <div className="border-b border-[#FDF1E8] p-5 lg:col-span-4 lg:border-b-0 lg:border-r">
            <div className="rounded-xl border border-[#F2DFD5] bg-[#FFFBF4] p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                Latest ingested signal
              </p>
              {signals.length > 0 ? (
                <>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#047857]">
                      {signals[0]?.severity}
                    </span>
                    <span className="font-mono-tabular truncate text-[11px] text-[#64748B]">
                      {signals[0]?.signal_id}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-[#2C1421]">
                    {signals[0]?.signal_type}
                  </p>
                  <p className="mt-1 text-xs text-[#4B5563]">
                    {signals[0]?.summary || 'No summary provided.'}
                  </p>
                  <dl className="mt-3 space-y-1.5 text-[11px]">
                    <div className="flex justify-between gap-3">
                      <dt className="text-[#64748B]">Service</dt>
                      <dd className="font-mono-tabular font-semibold text-[#2C1421]">
                        {signals[0]?.affected_service}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-[#64748B]">Source</dt>
                      <dd className="font-mono-tabular text-[#2C1421]">
                        {signals[0]?.source_system}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-[#64748B]">Environment</dt>
                      <dd className="font-mono-tabular text-[#2C1421]">
                        {signals[0]?.environment}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-[#64748B]">Timestamp</dt>
                      <dd className="font-mono-tabular text-[#2C1421]">
                        {signals[0]?.timestamp}
                      </dd>
                    </div>
                  </dl>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenAiWorkspace ? onOpenAiWorkspace() : onNavigate('ai-investigation')
                    }
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#A84A71] px-3 py-2 text-[11px] font-semibold text-white hover:bg-[#8C385B] transition-colors cursor-pointer"
                  >
                    <Siren className="h-3.5 w-3.5" />
                    Investigate in AI module
                  </button>
                </>
              ) : (
                <div className="mt-3 rounded-lg border border-dashed border-[#E6C7BA] bg-white p-4 text-xs text-[#64748B]">
                  {signalsLoading && !hasPolledOnce
                    ? 'Loading signals...'
                    : 'No signals ingested yet. Use Simulate Random Workflow in the header to inject a fault signal.'}
                </div>
              )}
            </div>
          </div>

          <div className="p-5 lg:col-span-8">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left">
                <thead>
                  <tr className="border-b border-[#FDF1E8] text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                    <th className="px-2 py-2">Severity</th>
                    <th className="px-2 py-2">Signal</th>
                    <th className="px-2 py-2">Service</th>
                    <th className="px-2 py-2">Source</th>
                    <th className="px-2 py-2">Timestamp (UTC)</th>
                    <th className="px-2 py-2">ID</th>
                  </tr>
                </thead>
                <tbody>
                  {signals.map((s) => (
                    <tr
                      key={s.signal_id}
                      className="border-b border-[#FDF1E8] text-xs text-[#334155] last:border-0"
                    >
                      <td className="px-2 py-2.5">
                        <span className="font-semibold text-[#047857]">{s.severity}</span>
                      </td>
                      <td className="px-2 py-2.5">
                        <div className="font-semibold text-[#2C1421]">{s.signal_type}</div>
                        <div className="mt-0.5 max-w-[300px] truncate text-[11px] text-[#64748B]">
                          {s.summary || '-'}
                        </div>
                      </td>
                      <td className="px-2 py-2.5 font-mono-tabular text-[11px]">
                        {s.affected_service}
                      </td>
                      <td className="px-2 py-2.5 font-mono-tabular text-[11px]">
                        {s.source_system}
                      </td>
                      <td className="px-2 py-2.5 font-mono-tabular text-[11px] text-[#64748B]">
                        {s.timestamp}
                      </td>
                      <td className="px-2 py-2.5 font-mono-tabular text-[11px] font-semibold text-[#A84A71]">
                        {s.signal_id}
                      </td>
                    </tr>
                  ))}
                  {!signalsLoading && signals.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-2 py-8 text-center text-xs text-[#64748B]">
                        No ingested signals found. Click{' '}
                        <span className="font-semibold text-[#2C1421]">
                          Simulate Random Workflow
                        </span>{' '}
                        in the header to create a live signal.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Dark Rounded Hairline-Divided Summary Banner (BigPanda Image 8) */}
      <section className="card-dark px-6 py-7 text-white sm:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-4">
            <Eyebrow dark dotColor="#EE999E">
              Current Platform Snapshot
            </Eyebrow>
            <h3 className="font-display mt-2 text-2xl font-extrabold leading-tight text-white">
              4 key signals.
              <br />
              One overview.
            </h3>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('live-monitoring')}
                className="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#2C1421] hover:bg-[#FCECF0] transition-colors cursor-pointer"
              >
                Live telemetry →
              </button>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="rounded-xl border border-white/20 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                Open reports
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4 lg:col-span-8">
            {[
              { value: totalServices, label: 'Total services monitored across 3 clusters', onClick: () => onNavigate('live-monitoring') },
              { value: healthyCount, label: `Healthy services (${healthyPct}% passing checks)`, onClick: () => onNavigate('live-monitoring') },
              { value: activeIncidents, label: 'Active incidents open or investigating', onClick: () => onNavigate('incidents-logs') },
              { value: anomaliesDetected, label: 'Anomalies detected in last 24h window', onClick: () => onNavigate('live-monitoring') },
            ].map((kpi, idx) => (
              <button
                key={kpi.label}
                type="button"
                onClick={kpi.onClick}
                className={`text-left transition-opacity hover:opacity-85 cursor-pointer ${
                  idx > 0 ? 'sm:border-l sm:border-white/12 sm:pl-5' : ''
                }`}
              >
                <p className="font-display tabular-nums text-4xl font-light tracking-tight text-[#FBC3A2]">
                  {kpi.value}
                </p>
                <p className="mt-2 text-xs leading-snug text-[#94A3B8]">{kpi.label}</p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4. BigPanda Image 6 Split: Vertical Dark Stat Card + 10×10 Circular Dot-Matrix Grid */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Vertical Midnight Navy Card */}
        <div className="card-dark lg:col-span-3 flex flex-col justify-between p-6 text-white">
          <div>
            <Eyebrow dark dotColor="#EE999E">
              Health Posture
            </Eyebrow>
            <p className="font-display tabular-nums mt-4 text-5xl font-light tracking-tight text-white">
              {healthyPct}%
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">
              of monitored demo services are passing health checks right now.
            </p>
          </div>
          <div className="mt-6 border-t border-white/12 pt-5">
            <p className="font-display tabular-nums text-3xl font-light text-[#FBC3A2]">
              {activeIncidents}
            </p>
            <p className="mt-1 text-xs leading-snug text-[#94A3B8]">
              active incidents awaiting diagnosis or review.
            </p>
          </div>
        </div>

        {/* White 4× Circular Dot Matrix Card ("Platform Health Summary") */}
        <div className="card-surface lg:col-span-9 p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Eyebrow dotColor="#A84A71">Platform Health Summary</Eyebrow>
            <span className="text-[11px] font-medium text-[#64748B]">
              100 dots = 100% scale · Highlighted dots show current share
            </span>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-6 xl:grid-cols-4">
            {[
              {
                title: 'Healthy Services',
                pct: healthyPct,
                display: `${healthyCount}/${totalServices}`,
                sub: `${healthyPct}% healthy`,
                color: '#A84A71',
              },
              {
                title: 'Degraded Services',
                pct: degradedPct,
                display: `${degradedCount}`,
                sub: `${degradedPct}% degraded`,
                color: '#F59E0B',
              },
              {
                title: 'Unavailable',
                pct: unavailablePct,
                display: `${unavailableCount}`,
                sub: `${unavailablePct}% unavailable`,
                color: '#EF4444',
              },
              {
                title: 'Anomaly Share',
                pct: anomalyPct,
                display: `${anomaliesDetected}`,
                sub: 'of active alerts',
                color: '#6366F1',
              },
            ].map((item) => (
              <div key={item.title} className="space-y-4">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-[#64748B]">
                  {item.title}
                </p>
                <CircularDotMatrix
                  activeDots={item.pct}
                  activeColor={item.color}
                  label={`${item.title}: ${item.display}`}
                />
                <div>
                  <p className="font-display tabular-nums text-[36px] font-light leading-none tracking-tight text-[#2C1421]">
                    {item.display}
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-[#4B5563]">{item.sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. BigPanda Image 5 Architecture Flow: 4 Colored-Top Category Cards -> Cobalt Centerpiece */}
      <section className="space-y-0">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <Eyebrow dotColor="#A84A71">Service Health Summary</Eyebrow>
            <h3 className="font-display mt-1 text-xl font-bold text-[#2C1421]">
              Unified Coverage by Category
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('live-monitoring')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6C7BA] bg-white px-3.5 py-2 text-xs font-semibold text-[#2C1421] shadow-2xs hover:border-[#A84A71] hover:text-[#A84A71] transition-colors cursor-pointer"
          >
            Open Live Monitoring
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* 4 Category Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORY_CARDS.map((card) => {
            const list = MONITORED_SERVICES.filter((s) => s.type === card.type);
            const h = list.filter((s) => s.status === 'Healthy').length;
            const d = list.filter((s) => s.status === 'Degraded').length;
            const u = list.filter((s) => s.status === 'Unavailable').length;
            const Icon =
              card.type === 'Application'
                ? Layers
                : card.type === 'Database'
                ? Database
                : card.type === 'Pipeline'
                ? GitBranch
                : Server;

            return (
              <div key={card.type} className="relative flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => onNavigate('live-monitoring')}
                  className="card-surface group relative w-full overflow-hidden p-5 text-center transition-all hover:-translate-y-0.5 hover:border-[#E6C7BA] hover:shadow-md cursor-pointer"
                >
                  <div
                    className="absolute inset-x-0 top-0 h-[3px]"
                    style={{ backgroundColor: card.accent }}
                  />
                  <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFFBF4] text-[#334155] group-hover:bg-[#FCECF0] group-hover:text-[#A84A71] transition-colors">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h4 className="font-display mt-3 text-base font-bold text-[#2C1421]">
                    {card.type}
                  </h4>
                  <p className="text-[11px] font-medium text-[#64748B]">{card.subtitle}</p>
                  <div className="mt-3 space-y-1 text-[11px] text-[#64748B]">
                    {card.items.map((it) => (
                      <p key={it}>{it}</p>
                    ))}
                  </div>
                  <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] font-semibold tabular-nums">
                    <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[#047857]">
                      {h} Healthy
                    </span>
                    {d > 0 && (
                      <span className="rounded-full bg-[#FFFBEB] px-2 py-0.5 text-[#B45309]">
                        {d} Degraded
                      </span>
                    )}
                    {u > 0 && (
                      <span className="rounded-full bg-[#FEF2F2] px-2 py-0.5 text-[#DC2626]">
                        {u} Down
                      </span>
                    )}
                  </div>
                </button>
                {/* Connecting Vertical Stem + Ringed Dot (desktop) */}
                <div className="hidden lg:flex flex-col items-center">
                  <span className="h-6 w-px bg-[#E6C7BA]" />
                  <span className="h-2.5 w-2.5 rounded-full border-2 border-white bg-[#A84A71] ring-2 ring-[#A84A71]/30 -mb-1.5 z-10" />
                </div>
              </div>
            );
          })}
        </div>

        {/* Vibrant Electric Cobalt Gradient Centerpiece */}
        <div className="cobalt-centerpiece relative mt-4 lg:mt-0 overflow-hidden rounded-[20px] px-7 py-7 text-white shadow-[0_20px_48px_-20px_rgba(168,74,113,0.55)]">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-lg">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FEECC2]">
                FALCON Core · Unified Read-Only Surface
              </p>
              <h4 className="font-display mt-2 text-2xl font-extrabold text-white">
                {totalServices} Monitored Services, One Unified View
              </h4>
              <p className="mt-1.5 text-sm leading-relaxed text-[#F2DFD5]">
                Drill into real-time CPU, memory, network, disk, and service-specific metrics without switching consoles.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('live-monitoring')}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#A84A71] hover:bg-[#FCECF0] transition-colors cursor-pointer"
              >
                Inspect Live Telemetry
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Subtle Isometric Wireframe Graphic echoing BigPanda Image 5 */}
            <svg
              viewBox="0 0 180 120"
              className="hidden h-28 w-44 shrink-0 opacity-85 sm:block"
              fill="none"
              aria-hidden="true"
            >
              {[18, 42, 66, 90].map((cy, idx) => (
                <polygon
                  key={cy}
                  points={`90,${cy - 14} 156,${cy} 90,${cy + 14} 24,${cy}`}
                  stroke="#FFFFFF"
                  strokeOpacity={0.28 + idx * 0.14}
                  strokeWidth="1.2"
                  fill="#FFFFFF"
                  fillOpacity={0.04}
                />
              ))}
              <polyline
                points="68,20 112,44 76,68 106,90"
                stroke="#FFFFFF"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="68" cy="20" r="3" fill="#FFFFFF" />
              <circle cx="112" cy="44" r="3" fill="#FFFFFF" />
              <circle cx="76" cy="68" r="3" fill="#FFFFFF" />
              <circle cx="106" cy="90" r="3" fill="#FFFFFF" />
            </svg>
          </div>
        </div>
      </section>

      {/* 6. Recent Incidents + Recent Activity */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Recent Incidents */}
        <div className="card-surface xl:col-span-8 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#FDF1E8] px-6 py-4">
            <div>
              <Eyebrow dotColor="#EF4444">Recent Incidents</Eyebrow>
              <h3 className="font-display mt-1 text-base font-bold text-[#2C1421]">
                Latest Detected Issues
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('incidents-logs')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#A84A71] hover:underline cursor-pointer"
            >
              All incidents & logs
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#FDF1E8] bg-[#FDF1E8] text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
                  <th className="px-4 py-3">Incident</th>
                  <th className="px-2.5 py-3">Severity</th>
                  <th className="px-2.5 py-3">Affected Service</th>
                  <th className="px-2.5 py-3 whitespace-nowrap">Detected</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-[12.5px]">
                {recentIncidents.map((inc) => (
                  <tr
                    key={inc.id}
                    onClick={() => onOpenIncident(inc.id)}
                    className="group cursor-pointer hover:bg-[#FFFBF4] transition-colors"
                  >
                    <td className="px-4 py-3.5 min-w-0">
                      <span className="font-mono-tabular text-[11px] font-bold text-[#A84A71]">
                        {inc.id}
                      </span>
                      <p className="mt-0.5 font-medium leading-snug text-[#2C1421] group-hover:text-[#A84A71] transition-colors">
                        {inc.title}
                      </p>
                    </td>
                    <td className="px-2.5 py-3.5 align-middle">
                      <SeverityBadge severity={inc.severity} />
                    </td>
                    <td className="px-2.5 py-3.5 font-mono-tabular text-[11.5px] text-[#475569] whitespace-nowrap align-middle">
                      {inc.affectedService}
                    </td>
                    <td className="px-2.5 py-3.5 font-mono-tabular text-[11px] text-[#64748B] whitespace-nowrap align-middle">
                      {formatUtc(inc.detectedAt, { compact: true })}
                    </td>
                    <td className="px-4 py-3.5 text-right align-middle">
                      <IncidentStatusBadge status={inc.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="card-surface xl:col-span-4 p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <Eyebrow dotColor="#6366F1">Recent Activity</Eyebrow>
              <h3 className="font-display mt-1 text-base font-bold text-[#2C1421]">
                Event Feed
              </h3>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981] animate-pulse-soft" />
              Demo feed
            </span>
          </div>

          <ol className="mt-5 space-y-4">
            {RECENT_ACTIVITY.map((act, idx) => {
              const iconCfg = {
                incident_created: {
                  icon: Siren,
                  cls: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]',
                },
                investigation_completed: {
                  icon: act.title.includes('Insufficient') ? FileSearch : Sparkles,
                  cls: 'bg-[#FCECF0] text-[#A84A71] border-[#FBC3A2]',
                },
                incident_resolved: {
                  icon: CheckCircle2,
                  cls: 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]',
                },
              }[act.type];
              const Icon = iconCfg.icon;
              return (
                <li key={act.id} className="relative flex gap-3">
                  {idx < RECENT_ACTIVITY.length - 1 && (
                    <span
                      className="absolute left-[15px] top-8 h-[calc(100%-8px)] w-px bg-[#F2DFD5]"
                      aria-hidden="true"
                    />
                  )}
                  <div
                    className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${iconCfg.cls}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenIncident(act.incidentId)}
                    className="min-w-0 flex-1 text-left group cursor-pointer"
                  >
                    <p className="text-[12.5px] font-semibold leading-snug text-[#2C1421] group-hover:text-[#A84A71] transition-colors">
                      {act.title}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-[#64748B] leading-snug">
                      {act.subtitle}
                    </p>
                    <p className="font-mono-tabular mt-1 text-[10px] text-[#94A3B8]">
                      {formatUtc(act.timestamp, { compact: true })} · {formatRelativeFromDemoNow(act.timestamp)}
                    </p>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </section>
    </div>
  );
}
