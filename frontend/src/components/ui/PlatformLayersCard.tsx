import { useMemo, useState } from 'react';
import {
  INCIDENTS,
  INVESTIGATION_REPORTS,
  LIVE_ALERTS,
  LOG_ENTRIES,
  MONITORED_SERVICES,
} from '../../data/mockData';
import type { NavModule } from '../../types/falcon';
import { cn } from '../../utils/format';
import { type MorphMode, UnifiedLayersCanvas } from './UnifiedLayersCanvas';

interface LayerDef {
  id: string;
  label: string;
  countLabel: string;
  color: string;     // crisp accent for right-hand LAYERS bars
  neonColor: string; // cohesive warm-neon glow color (bright beige replaces blue!)
  nodeLabel: string;
  barPct: number;
  detail: string;
  target: NavModule;
}

export function PlatformLayersCard({
  onNavigate,
}: {
  onNavigate: (mod: NavModule) => void;
}) {
  const [tab, setTab] = useState<MorphMode>('world');
  const [activeLayerId, setActiveLayerId] = useState<string>('infra');

  const healthyServices = MONITORED_SERVICES.filter((s) => s.status === 'Healthy').length;
  const activeIncidents = INCIDENTS.filter((i) => i.status !== 'Resolved').length;

  const layers: LayerDef[] = useMemo(() => {
    if (tab === 'health') {
      return [
        {
          id: 'apps',
          label: 'Applications',
          countLabel: '3 svc',
          color: '#0D9488',
          neonColor: '#2FFFD5',
          nodeLabel: 'API · shipment-events-api',
          barPct: 67,
          detail: '2 Healthy · 1 Degraded (elevated p95 latency)',
          target: 'live-monitoring',
        },
        {
          id: 'dbs',
          label: 'Databases',
          countLabel: '3 svc',
          color: '#E11D48',
          neonColor: '#FF5E8E',
          nodeLabel: 'DB · tracking-db-primary',
          barPct: 67,
          detail: '2 Healthy · 1 Degraded (94% pool utilization)',
          target: 'live-monitoring',
        },
        {
          id: 'pipes',
          label: 'Pipelines',
          countLabel: '3 svc',
          color: '#EA580C',
          neonColor: '#FF9E64',
          nodeLabel: 'Job · dataflow-job-01',
          barPct: 67,
          detail: '2 Healthy · 1 Unavailable (run-123 halted)',
          target: 'live-monitoring',
        },
        {
          id: 'infra',
          label: 'Infrastructure',
          countLabel: '3 svc',
          color: '#B5835A',
          neonColor: '#FFE8C2',
          nodeLabel: 'Pool · gke-prod-node-pool-a',
          barPct: 100,
          detail: '3 Healthy · 1 node showing localized CPU skew',
          target: 'live-monitoring',
        },
        {
          id: 'alerts',
          label: 'Open Alerts',
          countLabel: `${LIVE_ALERTS.length}`,
          color: '#D97706',
          neonColor: '#FFD43B',
          nodeLabel: 'Alert · ALT-9081 Critical',
          barPct: 70,
          detail: `${LIVE_ALERTS.filter((a) => a.kind === 'Anomaly').length} anomalies & ${LIVE_ALERTS.filter((a) => a.kind === 'Alert').length} threshold alerts`,
          target: 'live-monitoring',
        },
        {
          id: 'incidents',
          label: 'Active Incidents',
          countLabel: `${activeIncidents}`,
          color: '#9333EA',
          neonColor: '#E599FF',
          nodeLabel: 'Case · INC-1042 Investigating',
          barPct: 50,
          detail: `${activeIncidents} active of ${INCIDENTS.length} total demo incidents`,
          target: 'incidents-logs',
        },
      ];
    }

    if (tab === 'signals') {
      return [
        {
          id: 'error-logs',
          label: 'ERROR Logs',
          countLabel: `${LOG_ENTRIES.filter((l) => l.level === 'ERROR').length}`,
          color: '#E11D48',
          neonColor: '#FF5E8E',
          nodeLabel: 'Log · HTTP 403 objects.create',
          barPct: 35,
          detail: 'High-severity errors scoped to INC-1042 and INC-1041',
          target: 'incidents-logs',
        },
        {
          id: 'warn-logs',
          label: 'WARN Logs',
          countLabel: `${LOG_ENTRIES.filter((l) => l.level === 'WARN').length}`,
          color: '#D97706',
          neonColor: '#FFD43B',
          nodeLabel: 'Warn · Pool utilization 94%',
          barPct: 62,
          detail: 'Retry bursts, schema warnings, and node CPU elevation',
          target: 'incidents-logs',
        },
        {
          id: 'info-logs',
          label: 'INFO Logs',
          countLabel: `${LOG_ENTRIES.filter((l) => l.level === 'INFO').length}`,
          color: '#B5835A',
          neonColor: '#FFE8C2',
          nodeLabel: 'Info · Config rev cfg-rev-412',
          barPct: 80,
          detail: 'Heartbeats, config revisions, and rollout events',
          target: 'incidents-logs',
        },
        {
          id: 'debug-logs',
          label: 'DEBUG Logs',
          countLabel: `${LOG_ENTRIES.filter((l) => l.level === 'DEBUG').length}`,
          color: '#EA580C',
          neonColor: '#FF9E64',
          nodeLabel: 'Debug · Connector unavailable',
          barPct: 24,
          detail: 'Mock connector diagnostics and eviction metrics',
          target: 'incidents-logs',
        },
        {
          id: 'anomalies',
          label: 'Anomalies',
          countLabel: `${LIVE_ALERTS.filter((a) => a.kind === 'Anomaly').length}`,
          color: '#0D9488',
          neonColor: '#2FFFD5',
          nodeLabel: 'Anomaly · Pool spike +20 pts',
          barPct: 54,
          detail: 'Statistical drift signals detected in demo window',
          target: 'live-monitoring',
        },
        {
          id: 'reports',
          label: 'Reports',
          countLabel: `${INVESTIGATION_REPORTS.length}`,
          color: '#9333EA',
          neonColor: '#E599FF',
          nodeLabel: 'Report · RPT-2026-104',
          barPct: 68,
          detail: 'Exportable evidence-separated post-incident reports',
          target: 'reports',
        },
      ];
    }

    return [
      {
        id: 'telemetry',
        label: 'Observability',
        countLabel: '4 streams',
        color: '#0D9488',
        neonColor: '#2FFFD5',
        nodeLabel: 'Signal · CPU, Memory, Net, Disk',
        barPct: 92,
        detail: 'Cluster & node-level metrics sampled across 15m–24h windows.',
        target: 'live-monitoring',
      },
      {
        id: 'logs',
        label: 'Logs & Events',
        countLabel: `${LOG_ENTRIES.length} entries`,
        color: '#E11D48',
        neonColor: '#FF5E8E',
        nodeLabel: 'Evidence · HTTP 403 storage denial',
        barPct: 78,
        detail: 'Redacted, incident-scoped logs with expandable raw JSON payloads.',
        target: 'incidents-logs',
      },
      {
        id: 'services',
        label: 'Services',
        countLabel: `${MONITORED_SERVICES.length} total`,
        color: '#EA580C',
        neonColor: '#FF9E64',
        nodeLabel: 'Service · shipment-events-api',
        barPct: 66,
        detail: `${healthyServices} healthy, 2 degraded, 1 unavailable across 4 service types.`,
        target: 'live-monitoring',
      },
      {
        id: 'infra',
        label: 'Infrastructure',
        countLabel: '6 nodes',
        color: '#B5835A',
        neonColor: '#FFE8C2',
        nodeLabel: 'Node · gke-prod-a-node-02',
        barPct: 84,
        detail: '3 clusters across production, staging, and demo sandbox.',
        target: 'live-monitoring',
      },
      {
        id: 'incidents',
        label: 'Incidents',
        countLabel: `${INCIDENTS.length} cases`,
        color: '#D97706',
        neonColor: '#FFD43B',
        nodeLabel: 'Case · INC-1042 (Critical)',
        barPct: 48,
        detail: `${activeIncidents} active and ${INCIDENTS.length - activeIncidents} resolved with full UTC timelines.`,
        target: 'incidents-logs',
      },
      {
        id: 'reports',
        label: 'Evidence Reports',
        countLabel: `${INVESTIGATION_REPORTS.length} ready`,
        color: '#9333EA',
        neonColor: '#E599FF',
        nodeLabel: 'PDF · RPT-2026-104 (Gap Noted)',
        barPct: 60,
        detail: 'Clearly separates confirmed facts, suspected causes, and evidence gaps.',
        target: 'reports',
      },
    ];
  }, [tab, activeIncidents, healthyServices]);

  const activeLayer = layers.find((l) => l.id === activeLayerId) ?? layers[0];

  const leftCanvasBg =
    'radial-gradient(64% 74% at 50% 48%, #52243F 0%, #311428 62%, #1D0B18 100%)';

  return (
    <section
      className="layers-shell overflow-hidden rounded-[20px] border border-[#ECCFC3] text-[#2A121F] shadow-[0_14px_40px_-24px_rgba(168,74,113,0.22)]"
      style={{
        background:
          'linear-gradient(150deg, #FFFFFF 0%, #FFF9F2 56%, #FCECF0 100%)',
      }}
    >
      {/* Top Stats Bar */}
      <div className="layers-topbar flex flex-wrap items-center justify-between gap-3 border-b border-[#F2DFD5] bg-white/75 px-6 py-4 backdrop-blur-xs">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] font-mono-tabular uppercase tracking-[0.12em]">
          <span>
            <strong className="text-sm font-bold text-[#2A121F]">{MONITORED_SERVICES.length}</strong>{' '}
            <span className="text-[#785966]">Services</span>
          </span>
          <span>
            <strong className="text-sm font-bold text-[#2A121F]">{LOG_ENTRIES.length}</strong>{' '}
            <span className="text-[#785966]">Log Records</span>
          </span>
          <span>
            <strong className="text-sm font-bold text-[#2A121F]">6</strong>{' '}
            <span className="text-[#785966]">Layers</span>
          </span>
          <span>
            <strong className="text-sm font-bold text-[#2A121F]">3</strong>{' '}
            <span className="text-[#785966]">Environments</span>
          </span>
        </div>
        <span className="font-mono-tabular rounded-full border border-[#FBC3A2] bg-[#FEECC2]/65 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#7D3A2B]">
          Illustrative · Demo Data
        </span>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left Unified Morphing Canvas */}
        <div
          className="relative lg:col-span-8 p-5 sm:p-6"
          style={{ background: leftCanvasBg }}
        >
          {/* Crisp Glass Segmented Pill Tabs */}
          <div className="relative z-10 inline-flex rounded-full border border-white/25 bg-white/14 p-1 backdrop-blur-xs">
            {(
              [
                { id: 'world', label: 'World' },
                { id: 'stack', label: 'Strata' },
                { id: 'health', label: 'Health' },
                { id: 'signals', label: 'Signals' },
              ] as Array<{ id: MorphMode; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setActiveLayerId(
                    t.id === 'world' ? 'infra' : t.id === 'health' ? 'infra' : t.id === 'signals' ? 'error-logs' : 'telemetry',
                  );
                }}
                className={cn(
                  'rounded-full px-4 py-1 text-xs font-semibold transition-colors cursor-pointer',
                  tab === t.id
                    ? 'bg-white text-[#5B2440] shadow-xs'
                    : 'text-white/85 hover:text-white',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Single persistently mounted 60fps morphing canvas */}
          <UnifiedLayersCanvas
            mode={tab}
            layers={layers}
            activeLayerId={activeLayer.id}
            onSelectLayer={(id) => setActiveLayerId(id)}
          />
        </div>

        {/* Right: Layers Bar List + Active Detail */}
        <div className="layers-panel flex flex-col justify-between border-t border-[#F2DFD5] bg-[#FFF8F4]/90 p-6 lg:col-span-4 lg:border-l lg:border-t-0">
          <div>
            <p className="font-mono-tabular text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#785966]">
              Layers
            </p>
            <div className="mt-4 space-y-2">
              {layers.map((layer) => {
                const isActive = activeLayer.id === layer.id;
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onMouseEnter={() => setActiveLayerId(layer.id)}
                    onClick={() => setActiveLayerId(layer.id)}
                    className={cn(
                      'w-full rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer',
                      isActive
                        ? 'border-[#ECCFC3] bg-white shadow-[0_6px_16px_-10px_rgba(168,74,113,0.28)]'
                        : 'border-transparent hover:bg-white/60',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-2 font-semibold text-[#2A121F]">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: layer.color }}
                        />
                        {layer.label}
                      </span>
                      <span className="font-mono-tabular text-[11px] font-medium text-[#694957]">
                        {layer.countLabel}
                      </span>
                    </div>
                    <div className="mt-2 h-[5px] w-full overflow-hidden rounded-full bg-[#EFE0D7]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${layer.barPct}%`,
                          backgroundColor: layer.color,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Detail Readout Box */}
          <div className="mt-5 rounded-xl border border-[#ECCFC3] bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.1em]"
                style={{ color: activeLayer.color }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: activeLayer.color }}
                />
                {activeLayer.label}
              </span>
              <span className="font-mono-tabular text-[10px] font-semibold text-[#785966]">
                READ-ONLY
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#4F3742]">{activeLayer.detail}</p>
            <button
              type="button"
              onClick={() => onNavigate(activeLayer.target)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#A84A71] px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#8C385B] transition-colors cursor-pointer"
            >
              Inspect in module →
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
