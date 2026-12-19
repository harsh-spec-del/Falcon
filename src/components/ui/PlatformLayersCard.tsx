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
import { WorldGlobeCanvas } from './WorldGlobeCanvas';

type LayerTab = 'world' | 'stack' | 'health' | 'signals';

interface LayerDef {
  id: string;
  label: string;
  countLabel: string;
  count: number;
  maxCount: number;
  color: string;
  nodeLabel: string;
  nodeX: number; // inside 620x420 viewBox
  nodeY: number;
  barPct: number;
  detail: string;
  target: NavModule;
}

// Deterministic pseudo-random dots inside each isometric diamond
function makeDiamondDots(seed: number, count: number, cx: number, cy: number, rx: number, ry: number) {
  const dots: Array<{ x: number; y: number; r: number; o: number }> = [];
  let s = seed * 9301 + 49297;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = 0; i < count; i++) {
    // Generate (u, v) in [-1, 1] such that |u| + |v| <= 0.92
    let u = rand() * 2 - 1;
    let v = rand() * 2 - 1;
    if (Math.abs(u) + Math.abs(v) > 0.92) {
      u *= 0.52;
      v *= 0.52;
    }
    const x = cx + u * rx;
    const y = cy + v * ry;
    dots.push({
      x: Number(x.toFixed(1)),
      y: Number(y.toFixed(1)),
      r: Number((0.9 + rand() * 1.5).toFixed(2)),
      o: Number((0.28 + rand() * 0.68).toFixed(2)),
    });
  }
  return dots;
}

/**
 * BigPanda Strata-inspired dark interactive layered platform telemetry visualization.
 * Strictly visualizes FALCON's read-only observability layers (NOT the excluded AI Investigation & Service Map module).
 */
export function PlatformLayersCard({
  onNavigate,
}: {
  onNavigate: (mod: NavModule) => void;
}) {
  const [tab, setTab] = useState<LayerTab>('world');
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
          count: 3,
          maxCount: 3,
          color: '#2DD4BF',
          nodeLabel: 'API · shipment-events-api',
          nodeX: 332,
          nodeY: 82,
          barPct: 67,
          detail: '2 Healthy · 1 Degraded (elevated p95 latency)',
          target: 'live-monitoring',
        },
        {
          id: 'dbs',
          label: 'Databases',
          countLabel: '3 svc',
          count: 3,
          maxCount: 3,
          color: '#FB7185',
          nodeLabel: 'DB · tracking-db-primary',
          nodeX: 280,
          nodeY: 132,
          barPct: 67,
          detail: '2 Healthy · 1 Degraded (94% pool utilization)',
          target: 'live-monitoring',
        },
        {
          id: 'pipes',
          label: 'Pipelines',
          countLabel: '3 svc',
          count: 3,
          maxCount: 3,
          color: '#818CF8',
          nodeLabel: 'Job · dataflow-job-01',
          nodeX: 372,
          nodeY: 184,
          barPct: 67,
          detail: '2 Healthy · 1 Unavailable (run-123 halted)',
          target: 'live-monitoring',
        },
        {
          id: 'infra',
          label: 'Infrastructure',
          countLabel: '3 svc',
          count: 3,
          maxCount: 3,
          color: '#38BDF8',
          nodeLabel: 'Pool · gke-prod-node-pool-a',
          nodeX: 256,
          nodeY: 236,
          barPct: 100,
          detail: '3 Healthy · 1 node showing localized CPU skew',
          target: 'live-monitoring',
        },
        {
          id: 'alerts',
          label: 'Open Alerts',
          countLabel: `${LIVE_ALERTS.length}`,
          count: LIVE_ALERTS.length,
          maxCount: 10,
          color: '#FBBF24',
          nodeLabel: 'Alert · ALT-9081 Critical',
          nodeX: 344,
          nodeY: 286,
          barPct: 70,
          detail: `${LIVE_ALERTS.filter((a) => a.kind === 'Anomaly').length} anomalies & ${LIVE_ALERTS.filter((a) => a.kind === 'Alert').length} threshold alerts`,
          target: 'live-monitoring',
        },
        {
          id: 'incidents',
          label: 'Active Incidents',
          countLabel: `${activeIncidents}`,
          count: activeIncidents,
          maxCount: 6,
          color: '#A78BFA',
          nodeLabel: 'Case · INC-1042 Investigating',
          nodeX: 312,
          nodeY: 338,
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
          count: LOG_ENTRIES.filter((l) => l.level === 'ERROR').length,
          maxCount: 20,
          color: '#FB7185',
          nodeLabel: 'Log · HTTP 403 objects.create',
          nodeX: 338,
          nodeY: 82,
          barPct: 35,
          detail: 'High-severity errors scoped to INC-1042 and INC-1041',
          target: 'incidents-logs',
        },
        {
          id: 'warn-logs',
          label: 'WARN Logs',
          countLabel: `${LOG_ENTRIES.filter((l) => l.level === 'WARN').length}`,
          count: LOG_ENTRIES.filter((l) => l.level === 'WARN').length,
          maxCount: 20,
          color: '#FBBF24',
          nodeLabel: 'Warn · Pool utilization 94%',
          nodeX: 274,
          nodeY: 132,
          barPct: 62,
          detail: 'Retry bursts, schema warnings, and node CPU elevation',
          target: 'incidents-logs',
        },
        {
          id: 'info-logs',
          label: 'INFO Logs',
          countLabel: `${LOG_ENTRIES.filter((l) => l.level === 'INFO').length}`,
          count: LOG_ENTRIES.filter((l) => l.level === 'INFO').length,
          maxCount: 20,
          color: '#38BDF8',
          nodeLabel: 'Info · Config rev cfg-rev-412',
          nodeX: 376,
          nodeY: 184,
          barPct: 80,
          detail: 'Heartbeats, config revisions, and rollout events',
          target: 'incidents-logs',
        },
        {
          id: 'debug-logs',
          label: 'DEBUG Logs',
          countLabel: `${LOG_ENTRIES.filter((l) => l.level === 'DEBUG').length}`,
          count: LOG_ENTRIES.filter((l) => l.level === 'DEBUG').length,
          maxCount: 20,
          color: '#818CF8',
          nodeLabel: 'Debug · Connector unavailable',
          nodeX: 256,
          nodeY: 236,
          barPct: 24,
          detail: 'Mock connector diagnostics and eviction metrics',
          target: 'incidents-logs',
        },
        {
          id: 'anomalies',
          label: 'Anomalies',
          countLabel: `${LIVE_ALERTS.filter((a) => a.kind === 'Anomaly').length}`,
          count: LIVE_ALERTS.filter((a) => a.kind === 'Anomaly').length,
          maxCount: 8,
          color: '#2DD4BF',
          nodeLabel: 'Anomaly · Pool spike +20 pts',
          nodeX: 342,
          nodeY: 286,
          barPct: 54,
          detail: 'Statistical drift signals detected in demo window',
          target: 'live-monitoring',
        },
        {
          id: 'reports',
          label: 'Reports',
          countLabel: `${INVESTIGATION_REPORTS.length}`,
          count: INVESTIGATION_REPORTS.length,
          maxCount: 6,
          color: '#E2E8F0',
          nodeLabel: 'Report · RPT-2026-104',
          nodeX: 314,
          nodeY: 338,
          barPct: 68,
          detail: 'Exportable evidence-separated post-incident reports',
          target: 'reports',
        },
      ];
    }

    // Default: "stack" — BigPanda Strata-inspired observability layers
    return [
      {
        id: 'telemetry',
        label: 'Observability',
        countLabel: '4 streams',
        count: 4,
        maxCount: 4,
        color: '#2DD4BF',
        nodeLabel: 'Signal · CPU, Memory, Net, Disk',
        nodeX: 336,
        nodeY: 82,
        barPct: 92,
        detail: 'Cluster & node-level metrics sampled across 15m–24h windows.',
        target: 'live-monitoring',
      },
      {
        id: 'logs',
        label: 'Logs & Events',
        countLabel: `${LOG_ENTRIES.length} entries`,
        count: LOG_ENTRIES.length,
        maxCount: 24,
        color: '#FB7185',
        nodeLabel: 'Evidence · HTTP 403 storage denial',
        nodeX: 278,
        nodeY: 132,
        barPct: 78,
        detail: 'Redacted, incident-scoped logs with expandable raw JSON payloads.',
        target: 'incidents-logs',
      },
      {
        id: 'services',
        label: 'Services',
        countLabel: `${MONITORED_SERVICES.length} total`,
        count: MONITORED_SERVICES.length,
        maxCount: 12,
        color: '#818CF8',
        nodeLabel: 'Service · shipment-events-api',
        nodeX: 374,
        nodeY: 184,
        barPct: 66,
        detail: `${healthyServices} healthy, 2 degraded, 1 unavailable across 4 service types.`,
        target: 'live-monitoring',
      },
      {
        id: 'infra',
        label: 'Infrastructure',
        countLabel: '6 nodes',
        count: 6,
        maxCount: 6,
        color: '#38BDF8',
        nodeLabel: 'Node · gke-prod-a-node-02',
        nodeX: 256,
        nodeY: 236,
        barPct: 84,
        detail: '3 clusters across production, staging, and demo sandbox.',
        target: 'live-monitoring',
      },
      {
        id: 'incidents',
        label: 'Incidents',
        countLabel: `${INCIDENTS.length} cases`,
        count: INCIDENTS.length,
        maxCount: 8,
        color: '#FBBF24',
        nodeLabel: 'Case · INC-1042 (Critical)',
        nodeX: 344,
        nodeY: 286,
        barPct: 48,
        detail: `${activeIncidents} active and ${INCIDENTS.length - activeIncidents} resolved with full UTC timelines.`,
        target: 'incidents-logs',
      },
      {
        id: 'reports',
        label: 'Evidence Reports',
        countLabel: `${INVESTIGATION_REPORTS.length} ready`,
        count: INVESTIGATION_REPORTS.length,
        maxCount: 6,
        color: '#C084FC',
        nodeLabel: 'PDF · RPT-2026-104 (Gap Noted)',
        nodeX: 312,
        nodeY: 338,
        barPct: 60,
        detail: 'Clearly separates confirmed facts, suspected causes, and evidence gaps.',
        target: 'reports',
      },
    ];
  }, [tab, activeIncidents, healthyServices]);

  const activeLayer = layers.find((l) => l.id === activeLayerId) ?? layers[0];

  // Precompute static dot clouds so switching tabs stays crisp & smooth
  const dotClouds = useMemo(
    () =>
      [0, 1, 2, 3, 4, 5].map((i) =>
        makeDiamondDots(i + 17, 130, 310, 82 + i * 51, 140, 48),
      ),
    [],
  );

  // Polyline trace connecting each layer's focal node
  const tracePath = layers.map((l) => `${l.nodeX},${l.nodeY}`).join(' ');

  return (
    <section className="card-dark overflow-hidden text-white">
      {/* Top Stats Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-6 py-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] font-mono-tabular uppercase tracking-[0.12em]">
          <span>
            <strong className="text-sm font-bold text-white">{MONITORED_SERVICES.length}</strong>{' '}
            <span className="text-[#94A3B8]">Services</span>
          </span>
          <span>
            <strong className="text-sm font-bold text-white">{LOG_ENTRIES.length}</strong>{' '}
            <span className="text-[#94A3B8]">Log Records</span>
          </span>
          <span>
            <strong className="text-sm font-bold text-white">6</strong>{' '}
            <span className="text-[#94A3B8]">Layers</span>
          </span>
          <span>
            <strong className="text-sm font-bold text-white">3</strong>{' '}
            <span className="text-[#94A3B8]">Environments</span>
          </span>
        </div>
        <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.14em] text-[#94A3B8]">
          Illustrative · Demo Data
        </span>
      </div>

      {/* Main Split: Isometric Stack (left) + Layers Bar List (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left Canvas */}
        <div className="relative lg:col-span-8 p-5 sm:p-6">
          {/* Segmented Pill Tabs */}
          <div className="relative z-10 inline-flex rounded-full border border-white/10 bg-white/[0.06] p-1">
            {(
              [
                { id: 'world', label: 'World' },
                { id: 'stack', label: 'Strata' },
                { id: 'health', label: 'Health' },
                { id: 'signals', label: 'Signals' },
              ] as Array<{ id: LayerTab; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setActiveLayerId(t.id === 'world' ? 'infra' : '');
                }}
                className={cn(
                  'rounded-full px-3.5 py-1 text-xs font-semibold transition-all cursor-pointer',
                  tab === t.id
                    ? 'bg-white/18 text-white shadow-xs'
                    : 'text-[#94A3B8] hover:text-white',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Ambient Radial Glow behind the visualization */}
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-25 blur-3xl"
            style={{ background: `radial-gradient(circle, ${activeLayer.color} 0%, transparent 70%)` }}
          />

          {/* Animated 3D World Globe OR Isometric Diamond Stack */}
          {tab === 'world' ? (
            <WorldGlobeCanvas
              activeLayerId={activeLayer.id}
              onSelectLayer={(id) => setActiveLayerId(id)}
            />
          ) : (
            <div className="relative mt-2 w-full overflow-x-auto">
            <svg
              viewBox="0 0 640 405"
              className="mx-auto h-auto w-full max-w-[660px] select-none"
              role="img"
              aria-label="Layered platform observability visualization"
            >
              {/* Draw layers from bottom to top so upper diamonds feel stacked in 3D */}
              {[...layers].reverse().map((layer, revIdx) => {
                const i = layers.length - 1 - revIdx;
                const cy = 82 + i * 51;
                const cx = 310;
                const rx = 148;
                const ry = 52;
                const isActive = activeLayer.id === layer.id;

                return (
                  <g
                    key={layer.id}
                    className="cursor-pointer transition-opacity duration-300"
                    style={{ opacity: isActive ? 1 : 0.78 }}
                    onMouseEnter={() => setActiveLayerId(layer.id)}
                    onClick={() => setActiveLayerId(layer.id)}
                  >
                    {/* Translucent Isometric Diamond */}
                    <polygon
                      points={`${cx},${cy - ry} ${cx + rx},${cy} ${cx},${cy + ry} ${cx - rx},${cy}`}
                      fill={layer.color}
                      fillOpacity={isActive ? 0.16 : 0.06}
                      stroke={layer.color}
                      strokeOpacity={isActive ? 0.85 : 0.34}
                      strokeWidth={isActive ? 1.5 : 0.9}
                    />

                    {/* Subtle internal grid lines for active layer */}
                    {isActive && (
                      <>
                        <line
                          x1={cx - rx * 0.5}
                          y1={cy - ry * 0.5}
                          x2={cx + rx * 0.5}
                          y2={cy + ry * 0.5}
                          stroke={layer.color}
                          strokeOpacity={0.25}
                          strokeWidth="0.7"
                        />
                        <line
                          x1={cx + rx * 0.5}
                          y1={cy - ry * 0.5}
                          x2={cx - rx * 0.5}
                          y2={cy + ry * 0.5}
                          stroke={layer.color}
                          strokeOpacity={0.25}
                          strokeWidth="0.7"
                        />
                      </>
                    )}

                    {/* Particle Cloud Dots */}
                    {dotClouds[i].map((d, di) => (
                      <circle
                        key={di}
                        cx={d.x}
                        cy={d.y}
                        r={d.r}
                        fill={layer.color}
                        fillOpacity={isActive ? Math.min(1, d.o + 0.15) : d.o * 0.72}
                      />
                    ))}

                    {/* Left Layer Pill Label */}
                    <g transform={`translate(18, ${cy - 11})`}>
                      <rect
                        width="136"
                        height="22"
                        rx="11"
                        fill={isActive ? 'rgba(255,255,255,0.12)' : 'rgba(10,15,36,0.72)'}
                        stroke={isActive ? layer.color : 'rgba(255,255,255,0.14)'}
                        strokeWidth="1"
                      />
                      <circle cx="11" cy="11" r="3" fill={layer.color} />
                      <text
                        x="20"
                        y="14.5"
                        fill={isActive ? '#FFFFFF' : '#CBD5E1'}
                        fontSize="9.8"
                        fontWeight="600"
                        fontFamily="Inter, sans-serif"
                      >
                        {layer.label}
                      </text>
                      <text
                        x="126"
                        y="14.5"
                        textAnchor="end"
                        fill="#94A3B8"
                        fontSize="8.8"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {layer.countLabel.split(' ')[0]}
                      </text>
                    </g>
                    {/* Subtle connector tick from left pill to diamond edge */}
                    <line
                      x1="154"
                      y1={cy}
                      x2={cx - rx + 4}
                      y2={cy}
                      stroke={layer.color}
                      strokeOpacity={isActive ? 0.5 : 0.18}
                      strokeDasharray="2 3"
                    />
                  </g>
                );
              })}

              {/* Glowing white trace path linking focal layer nodes (BigPanda Strata signature) */}
              <polyline
                points={tracePath}
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.28"
                strokeWidth="4"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <polyline
                points={tracePath}
                fill="none"
                stroke="#E0E7FF"
                strokeOpacity="0.92"
                strokeWidth="1.7"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* Focal nodes + right floating pills */}
              {layers.map((layer) => {
                const isActive = activeLayer.id === layer.id;
                const pillX = Math.max(layer.nodeX + 16, 405);
                return (
                  <g
                    key={`node-${layer.id}`}
                    className="cursor-pointer"
                    onMouseEnter={() => setActiveLayerId(layer.id)}
                    onClick={() => setActiveLayerId(layer.id)}
                  >
                    {isActive && (
                      <circle
                        cx={layer.nodeX}
                        cy={layer.nodeY}
                        r="10"
                        fill="none"
                        stroke={layer.color}
                        strokeOpacity="0.7"
                        strokeWidth="1.5"
                      />
                    )}
                    <circle
                      cx={layer.nodeX}
                      cy={layer.nodeY}
                      r={isActive ? 5.2 : 3.8}
                      fill={isActive ? layer.color : '#FFFFFF'}
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                    {/* Show floating pill for active layer and every other layer for clean breathing room */}
                    {(isActive || layer.id === 'telemetry' || layer.id === 'incidents' || layer.id === 'error-logs' || layer.id === 'apps') && (
                      <g>
                        <line
                          x1={layer.nodeX + 6}
                          y1={layer.nodeY}
                          x2={pillX}
                          y2={layer.nodeY}
                          stroke="rgba(255,255,255,0.28)"
                          strokeWidth="1"
                        />
                        <rect
                          x={pillX}
                          y={layer.nodeY - 12}
                          width="216"
                          height="24"
                          rx="12"
                          fill={isActive ? '#151E3F' : 'rgba(10,15,36,0.88)'}
                          stroke={isActive ? layer.color : 'rgba(255,255,255,0.18)'}
                          strokeWidth="1"
                        />
                        <circle cx={pillX + 11} cy={layer.nodeY} r="3" fill={layer.color} />
                        <text
                          x={pillX + 20}
                          y={layer.nodeY + 3.5}
                          fill={isActive ? '#FFFFFF' : '#CBD5E1'}
                          fontSize="9.8"
                          fontWeight="500"
                          fontFamily="Inter, sans-serif"
                        >
                          {layer.nodeLabel}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
            </div>
          )}
        </div>

        {/* Right: Horizontal Layer Bars + Active Detail */}
        <div className="flex flex-col justify-between border-t border-white/10 bg-white/[0.02] p-6 lg:col-span-4 lg:border-l lg:border-t-0">
          <div>
            <p className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.14em] text-[#94A3B8]">
              Layers
            </p>
            <div className="mt-4 space-y-3.5">
              {layers.map((layer) => {
                const isActive = activeLayer.id === layer.id;
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onMouseEnter={() => setActiveLayerId(layer.id)}
                    onClick={() => setActiveLayerId(layer.id)}
                    className={cn(
                      'w-full rounded-xl p-2 -mx-2 text-left transition-colors cursor-pointer',
                      isActive ? 'bg-white/[0.07]' : 'hover:bg-white/[0.04]',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-2 font-medium text-white">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: layer.color }}
                        />
                        {layer.label}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        {layer.countLabel}
                      </span>
                    </div>
                    <div className="mt-2 h-[3px] w-full overflow-hidden rounded-full bg-white/10">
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

          {/* Interactive Readout Footer */}
          <div className="mt-6 rounded-xl border border-white/10 bg-white/[0.04] p-4">
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.1em]"
                style={{ color: activeLayer.color }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: activeLayer.color }}
                />
                {activeLayer.label}
              </span>
              <span className="font-mono-tabular text-[10px] text-[#94A3B8]">READ-ONLY</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">{activeLayer.detail}</p>
            <button
              type="button"
              onClick={() => onNavigate(activeLayer.target)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#0038FF] hover:border-[#0038FF] transition-colors cursor-pointer"
            >
              Inspect in module →
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
