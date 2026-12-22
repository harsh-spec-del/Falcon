import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Filter,
  FlaskConical,
  GitBranch,
  HelpCircle,
  Info,
  Network,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import { BLAST_RADIUS_INCIDENTS } from '../../data/blastRadiusData';
import type {
  AiSubView,
  BlastNodeStatus,
  BlastRadiusNode,
  ImpactCertainty,
  NavModule,
  ServiceType,
} from '../../types/falcon';
import { cn, formatUtc } from '../../utils/format';
import { BlastRadiusGraph, STATUS_COLORS } from '../ui/BlastRadiusGraph';
import {
  Eyebrow,
  KpiCard,
  ServiceTypeBadge,
  SeverityBadge,
} from '../ui/Primitives';
import { AIPlaceholder } from './AIPlaceholder';

const CATEGORY_OPTIONS: Array<'all' | ServiceType> = [
  'all',
  'Application',
  'Database',
  'Pipeline',
  'Infrastructure',
];

const STATUS_OPTIONS: Array<'all' | BlastNodeStatus> = [
  'all',
  'Unavailable',
  'Degraded',
  'Healthy',
  'Infrastructure',
  'Uncertain',
];

function CertaintyBadge({ certainty }: { certainty: ImpactCertainty }) {
  if (certainty === 'Confirmed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#047857]">
        <CheckCircle2 className="h-3 w-3" />
        Confirmed Impact
      </span>
    );
  }
  if (certainty === 'Suspected') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
        <HelpCircle className="h-3 w-3" />
        Suspected Impact (Unverified)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-semibold text-[#475569]">
      <ShieldCheck className="h-3 w-3 text-[#059669]" />
      No Observed Impact
    </span>
  );
}

function NodeStatusPill({ status }: { status: BlastNodeStatus }) {
  const styles: Record<BlastNodeStatus, string> = {
    Unavailable: 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
    Degraded: 'border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C]',
    Healthy: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]',
    Infrastructure: 'border-[#FBC3A2] bg-[#FEECC2]/55 text-[#7D3A2B]',
    Uncertain: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap',
        styles[status],
      )}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: STATUS_COLORS[status].stroke }}
      />
      {STATUS_COLORS[status].label}
    </span>
  );
}

export function BlastRadiusAnalysis({
  activeSubView,
  onSubViewChange,
  onNavigate,
}: {
  activeSubView: AiSubView;
  onSubViewChange: (sub: AiSubView) => void;
  onNavigate: (mod: NavModule) => void;
}) {
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>(
    BLAST_RADIUS_INCIDENTS[0].incidentId,
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    BLAST_RADIUS_INCIDENTS[0].rootServiceId,
  );
  const [categoryFilter, setCategoryFilter] = useState<'all' | ServiceType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | BlastNodeStatus>('all');

  const incident = useMemo(
    () =>
      BLAST_RADIUS_INCIDENTS.find((i) => i.incidentId === selectedIncidentId) ??
      BLAST_RADIUS_INCIDENTS[0],
    [selectedIncidentId],
  );

  const handleIncidentChange = (nextId: string) => {
    const next = BLAST_RADIUS_INCIDENTS.find((i) => i.incidentId === nextId);
    setSelectedIncidentId(nextId);
    setSelectedNodeId(next?.rootServiceId ?? null);
    setCategoryFilter('all');
    setStatusFilter('all');
  };

  // Dynamic summary metrics computed from full incident topology
  const summaryStats = useMemo(() => {
    const directlyAffected = incident.nodes.filter(
      (n) => n.ring === 1 && n.status !== 'Healthy' && n.status !== 'Infrastructure',
    );
    const indirectlyAffected = incident.nodes.filter(
      (n) => n.ring === 2 && n.status !== 'Healthy' && n.status !== 'Infrastructure',
    );
    const rootOrigin = incident.nodes.filter((n) => n.ring === 0);
    const healthyDeps = incident.nodes.filter(
      (n) => n.status === 'Healthy' || n.status === 'Infrastructure',
    );
    const totalAffected = rootOrigin.length + directlyAffected.length + indirectlyAffected.length;
    return {
      totalAffected,
      directlyAffected,
      indirectlyAffected,
      healthyDeps,
      totalConnections: incident.edges.length,
    };
  }, [incident]);

  // Filtered nodes shown on the graph
  const visibleNodes = useMemo(() => {
    return incident.nodes.filter((n) => {
      if (categoryFilter !== 'all' && n.type !== categoryFilter) return false;
      if (statusFilter !== 'all' && n.status !== statusFilter) return false;
      return true;
    });
  }, [incident, categoryFilter, statusFilter]);

  const effectiveSelectedNode: BlastRadiusNode | null = useMemo(() => {
    if (!selectedNodeId) return null;
    return incident.nodes.find((n) => n.id === selectedNodeId) ?? null;
  }, [incident, selectedNodeId]);

  const incomingDeps = useMemo(() => {
    if (!effectiveSelectedNode) return [];
    return incident.edges
      .filter((e) => e.target === effectiveSelectedNode.id)
      .map((e) => ({
        edge: e,
        node: incident.nodes.find((n) => n.id === e.source),
      }))
      .filter((item): item is { edge: typeof item.edge; node: BlastRadiusNode } =>
        Boolean(item.node),
      );
  }, [incident, effectiveSelectedNode]);

  const outgoingDeps = useMemo(() => {
    if (!effectiveSelectedNode) return [];
    return incident.edges
      .filter((e) => e.source === effectiveSelectedNode.id)
      .map((e) => ({
        edge: e,
        node: incident.nodes.find((n) => n.id === e.target),
      }))
      .filter((item): item is { edge: typeof item.edge; node: BlastRadiusNode } =>
        Boolean(item.node),
      );
  }, [incident, effectiveSelectedNode]);

  const resetFilters = () => {
    setCategoryFilter('all');
    setStatusFilter('all');
  };

  const hasActiveFilter = categoryFilter !== 'all' || statusFilter !== 'all';

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar inside AI Investigation & Service Map (no new top-level sidebar item) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2DFD5] pb-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#F2DFD5] bg-white p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => onSubViewChange('impact-intelligence')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
              activeSubView === 'impact-intelligence'
                ? 'bg-[#A84A71] text-white shadow-xs'
                : 'text-[#64748B] hover:text-[#2C1421]',
            )}
          >
            <Target className="h-3.5 w-3.5" />
            Impact & Predictive Intelligence
          </button>
          <button
            type="button"
            onClick={() => onSubViewChange('investigation-workspace')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
              activeSubView === 'investigation-workspace'
                ? 'bg-[#A84A71] text-white shadow-xs'
                : 'text-[#64748B] hover:text-[#2C1421]',
            )}
          >
            <Network className="h-3.5 w-3.5" />
            Investigation Workspace
            <span
              className={cn(
                'rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider',
                activeSubView === 'investigation-workspace'
                  ? 'bg-white/20 text-white'
                  : 'bg-[#FDF1E8] text-[#64748B]',
              )}
            >
              Soon
            </span>
          </button>
        </div>

        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
          Read-only analysis · No remediation actions
        </span>
      </div>

      {/* Teammate placeholder preserved intact */}
      {activeSubView === 'investigation-workspace' ? (
        <AIPlaceholder onNavigate={onNavigate} />
      ) : (
        <>
          {/* A. Blast Radius Header */}
          <section className="card-surface p-5 sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Eyebrow dotColor="#A84A71">
                    AI Investigation & Service Map · Impact & Predictive Intelligence
                  </Eyebrow>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#FBC3A2] bg-[#FEECC2]/65 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#7D3A2B]">
                    <FlaskConical className="h-2.5 w-2.5" />
                    Demo Data
                  </span>
                </div>

                <h2 className="font-display mt-2 text-2xl font-extrabold text-[#2C1421]">
                  Blast Radius Analysis
                </h2>

                <div className="mt-2.5 flex flex-wrap items-center gap-2.5 text-xs">
                  <span className="font-mono-tabular rounded-md bg-[#2C1421] px-2 py-0.5 text-[11px] font-bold text-white">
                    {incident.incidentId}
                  </span>
                  <span className="font-semibold text-[#2C1421]">{incident.title}</span>
                  <SeverityBadge severity={incident.severity} />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11.5px] text-[#64748B]">
                  <span>
                    Root Service:{' '}
                    <strong className="font-mono-tabular text-[#2C1421]">
                      {incident.rootServiceName}
                    </strong>
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular">
                    <Clock className="h-3.5 w-3.5" />
                    Updated: {formatUtc(incident.lastUpdated)}
                  </span>
                </div>
              </div>

              {/* Incident Selector */}
              <div className="w-full lg:w-[320px] shrink-0">
                <label className="block text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
                  Select Incident Scenario
                </label>
                <select
                  value={selectedIncidentId}
                  onChange={(e) => handleIncidentChange(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#E6C7BA] bg-white px-3 py-2.5 text-xs font-semibold text-[#2C1421] shadow-2xs focus:border-[#A84A71] focus:outline-none focus:ring-2 focus:ring-[#A84A71]/15 cursor-pointer"
                  aria-label="Select incident for blast radius analysis"
                >
                  {BLAST_RADIUS_INCIDENTS.map((item) => (
                    <option key={item.incidentId} value={item.incidentId}>
                      {item.incidentId} · {item.rootServiceName} ({item.severity})
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-[11px] leading-snug text-[#64748B]">
                  Synthetic topology only — not live production dependencies.
                </p>
              </div>
            </div>
          </section>

          {/* B. Dynamic Impact Summary Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Total Affected Services"
              value={summaryStats.totalAffected}
              sublabel={`Includes origin (${incident.rootServiceName})`}
              accentColor="#EF4444"
              valueTone="red"
              icon={<AlertTriangle className="h-4 w-4 text-[#DC2626]" />}
            />
            <KpiCard
              label="Directly Affected"
              value={summaryStats.directlyAffected.length}
              sublabel="First-ring dependencies"
              accentColor="#F97316"
              valueTone="amber"
              icon={<Target className="h-4 w-4 text-[#EA580C]" />}
            />
            <KpiCard
              label="Indirectly Affected"
              value={summaryStats.indirectlyAffected.length}
              sublabel="Second-ring downstream impact"
              accentColor="#EAB308"
              valueTone="default"
              icon={<GitBranch className="h-4 w-4 text-[#CA8A04]" />}
            />
            <KpiCard
              label="Healthy Dependencies"
              value={summaryStats.healthyDeps.length}
              sublabel="No observed impact / infra context"
              accentColor="#10B981"
              valueTone="emerald"
              icon={<CheckCircle2 className="h-4 w-4 text-[#059669]" />}
            />
          </section>

          {/* Graph Filter Bar */}
          <section className="card-surface flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
                <Filter className="h-3.5 w-3.5" />
                Category
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {CATEGORY_OPTIONS.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={cn(
                      'rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
                      categoryFilter === cat
                        ? 'border-[#A84A71] bg-[#A84A71] text-white'
                        : 'border-[#F2DFD5] bg-white text-[#475569] hover:border-[#E6C7BA] hover:text-[#2C1421]',
                    )}
                  >
                    {cat === 'all' ? 'All' : cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-2 rounded-xl border border-[#F2DFD5] bg-white px-3 py-1.5 text-xs">
                <span className="font-medium text-[#64748B]">Status</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | BlastNodeStatus)}
                  className="bg-transparent font-semibold text-[#2C1421] focus:outline-none cursor-pointer"
                  aria-label="Filter graph by health status"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st === 'all' ? 'All Statuses' : STATUS_COLORS[st].label}
                    </option>
                  ))}
                </select>
              </label>

              <span className="font-mono-tabular text-[11px] text-[#64748B]">
                {visibleNodes.length}/{incident.nodes.length} nodes
              </span>

              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-[11px] font-semibold text-[#A84A71] hover:underline cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </section>

          {/* C. Main Interactive Blast Radius Map + E. Selected Service Detail Panel */}
          <section className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
            <div className="xl:col-span-8">
              <BlastRadiusGraph
                incidentKey={incident.incidentId}
                nodes={visibleNodes}
                edges={incident.edges}
                selectedNodeId={effectiveSelectedNode?.id ?? null}
                onSelectNode={(id) => setSelectedNodeId(id)}
                onResetFilters={resetFilters}
              />
            </div>

            {/* E. Selected Service Detail Panel */}
            <aside className="card-surface xl:col-span-4 overflow-hidden">
              {!effectiveSelectedNode ? (
                <div className="p-6 text-center">
                  <Activity className="mx-auto h-8 w-8 text-[#94A3B8]" />
                  <h3 className="font-display mt-3 text-base font-bold text-[#2C1421]">
                    Select a service node
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                    Click any service on the Blast Radius Map to inspect its dependencies, health status, supporting evidence, and impact explanation.
                  </p>
                </div>
              ) : (
                <div>
                  <div className="border-b border-[#F2DFD5] bg-[#FDF9F7] px-5 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <ServiceTypeBadge type={effectiveSelectedNode.type} />
                      <NodeStatusPill status={effectiveSelectedNode.status} />
                    </div>
                    <h3 className="font-display mt-2.5 text-lg font-bold text-[#2C1421]">
                      {effectiveSelectedNode.name}
                    </h3>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-[#F2DFD5] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#2C1421]">
                        {effectiveSelectedNode.impact}
                      </span>
                      <CertaintyBadge certainty={effectiveSelectedNode.certainty} />
                    </div>
                    <p className="mt-2.5 font-mono-tabular text-[11px] text-[#475569]">
                      {effectiveSelectedNode.metricsSummary}
                    </p>
                  </div>

                  <div className="space-y-4 p-5 text-xs">
                    {/* Related Incident & Updated */}
                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#F2DFD5] bg-[#FFFBF4] p-3">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                          Related Incident
                        </p>
                        <p className="font-mono-tabular mt-0.5 font-bold text-[#A84A71]">
                          {incident.incidentId}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                          Last Updated
                        </p>
                        <p className="font-mono-tabular mt-0.5 font-medium text-[#2C1421]">
                          {formatUtc(effectiveSelectedNode.lastUpdated, { timeOnly: true })}
                        </p>
                      </div>
                    </div>

                    {/* Incoming Dependencies */}
                    <div>
                      <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
                        <ArrowDownLeft className="h-3.5 w-3.5 text-[#A84A71]" />
                        Incoming Dependencies ({incomingDeps.length})
                      </p>
                      {incomingDeps.length === 0 ? (
                        <p className="mt-1.5 text-[11.5px] text-[#94A3B8]">
                          No upstream edges pointing into this service.
                        </p>
                      ) : (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {incomingDeps.map(({ edge, node }) => (
                            <button
                              key={edge.id}
                              type="button"
                              onClick={() => setSelectedNodeId(node.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#F2DFD5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2C1421] hover:border-[#A84A71] hover:text-[#A84A71] transition-colors cursor-pointer"
                            >
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: STATUS_COLORS[node.status].stroke }}
                              />
                              {node.name}
                              {edge.kind === 'suspected_propagation' && (
                                <span className="text-[9.5px] text-[#B45309]">(suspected)</span>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Outgoing Dependencies */}
                    <div>
                      <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
                        <ArrowUpRight className="h-3.5 w-3.5 text-[#F97316]" />
                        Outgoing Dependencies ({outgoingDeps.length})
                      </p>
                      {outgoingDeps.length === 0 ? (
                        <p className="mt-1.5 text-[11.5px] text-[#94A3B8]">
                          No downstream dependencies from this service.
                        </p>
                      ) : (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {outgoingDeps.map(({ edge, node }) => (
                            <button
                              key={edge.id}
                              type="button"
                              onClick={() => setSelectedNodeId(node.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#F2DFD5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2C1421] hover:border-[#A84A71] hover:text-[#A84A71] transition-colors cursor-pointer"
                            >
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: STATUS_COLORS[node.status].stroke }}
                              />
                              {node.name}
                              {edge.kind === 'suspected_propagation' && (
                                <span className="text-[9.5px] text-[#B45309]">(suspected)</span>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Supporting Evidence */}
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
                        Supporting Evidence ({effectiveSelectedNode.evidence.length})
                      </p>
                      <div className="mt-2 space-y-2">
                        {effectiveSelectedNode.evidence.map((ev) => (
                          <div
                            key={ev.evidenceId}
                            className="rounded-xl border border-[#F2DFD5] bg-[#FFFBF4] p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <span className="font-mono-tabular text-[10.5px] font-bold text-[#A84A71]">
                                {ev.evidenceId}
                              </span>
                              <span
                                className={cn(
                                  'rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase',
                                  ev.certainty === 'Confirmed'
                                    ? 'bg-[#ECFDF5] text-[#047857]'
                                    : 'bg-[#FFFBEB] text-[#B45309]',
                                )}
                              >
                                {ev.certainty}
                              </span>
                            </div>
                            <p className="mt-1.5 text-[11.5px] leading-snug text-[#334155]">
                              {ev.observation}
                            </p>
                            <p className="font-mono-tabular mt-1 text-[10px] text-[#64748B]">
                              {ev.source} · {formatUtc(ev.timestamp, { compact: true })}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </aside>
          </section>

          {/* G. Impact Explanation Panel (AI-generated read-only explanation) */}
          {effectiveSelectedNode && (
            <section className="card-dark overflow-hidden p-6 text-white">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <Eyebrow dark dotColor="#FBC3A2">
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="h-3 w-3 text-[#FEECC2]" />
                      AI Impact Explanation · {effectiveSelectedNode.name}
                    </span>
                  </Eyebrow>
                  <h3 className="font-display mt-1.5 text-lg font-bold text-white">
                    Why this service is classified as {effectiveSelectedNode.impact}
                  </h3>
                </div>
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold',
                    effectiveSelectedNode.certainty === 'Confirmed'
                      ? 'border-[#10B981]/40 bg-[#10B981]/18 text-[#6EE7B7]'
                      : effectiveSelectedNode.certainty === 'Suspected'
                      ? 'border-[#EAB308]/45 bg-[#EAB308]/18 text-[#FDE047]'
                      : 'border-white/20 bg-white/10 text-[#E2E8F0]',
                  )}
                >
                  {effectiveSelectedNode.certainty === 'Confirmed'
                    ? 'Confirmed Impact'
                    : effectiveSelectedNode.certainty === 'Suspected'
                    ? 'Suspected — Not Confirmed'
                    : 'No Observed Impact'}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
                <div className="rounded-xl border border-white/12 bg-white/[0.06] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#FBC3A2]">
                    Impact Rationale
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-[#FFF6F0]">
                    {effectiveSelectedNode.explanation.whyAffected}
                  </p>
                </div>

                <div className="rounded-xl border border-white/12 bg-white/[0.06] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#FBC3A2]">
                    Dependency Path from Origin
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    {effectiveSelectedNode.explanation.dependencyPath.map((step, idx) => (
                      <span key={step} className="inline-flex items-center gap-1.5">
                        <span className="rounded-md border border-white/20 bg-white/10 px-2 py-1 text-[11px] font-semibold text-white">
                          {step}
                        </span>
                        {idx < effectiveSelectedNode.explanation.dependencyPath.length - 1 && (
                          <ArrowRight className="h-3.5 w-3.5 text-[#FEECC2]" />
                        )}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-white/12 bg-white/[0.06] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#FBC3A2]">
                    Supporting Evidence Summary
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-[#FFF6F0]">
                    {effectiveSelectedNode.explanation.evidenceSummary}
                  </p>
                </div>
              </div>

              <p className="mt-4 flex items-start gap-2 text-[11.5px] leading-relaxed text-[#FEECC2]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{effectiveSelectedNode.explanation.caveat}</span>
              </p>
            </section>
          )}

          {/* F. Impact Relationship Details Section */}
          <section className="card-surface p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <Eyebrow dotColor="#A84A71">Impact Relationship Details</Eyebrow>
                <h3 className="font-display mt-1 text-lg font-bold text-[#2C1421]">
                  Affected & Connected Services Breakdown
                </h3>
              </div>
              <span className="font-mono-tabular rounded-full border border-[#F2DFD5] bg-[#FDF1E8] px-3 py-1 text-[11px] font-semibold text-[#2C1421]">
                {summaryStats.totalConnections} total dependency connections
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
              {/* Directly Affected */}
              <div className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED]/55 p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#C2410C]">
                  Directly Affected ({summaryStats.directlyAffected.length})
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {summaryStats.directlyAffected.length === 0 ? (
                    <span className="text-xs text-[#64748B]">None</span>
                  ) : (
                    summaryStats.directlyAffected.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => setSelectedNodeId(n.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#FED7AA] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#2C1421] hover:border-[#F97316] transition-colors cursor-pointer"
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: STATUS_COLORS[n.status].stroke }}
                        />
                        {n.name}
                      </button>
                    ))
                  )}
                </div>
              </div>

              {/* Indirectly Affected */}
              <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB]/65 p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#B45309]">
                  Indirectly Affected ({summaryStats.indirectlyAffected.length})
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {summaryStats.indirectlyAffected.length === 0 ? (
                    <span className="text-xs text-[#64748B]">None</span>
                  ) : (
                    summaryStats.indirectlyAffected.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => setSelectedNodeId(n.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#FDE68A] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#2C1421] hover:border-[#EAB308] transition-colors cursor-pointer"
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: STATUS_COLORS[n.status].stroke }}
                        />
                        {n.name}
                      </button>
                    ))
                  )}
                </div>
              </div>

              {/* Healthy Connected */}
              <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#047857]">
                  Healthy Connected ({summaryStats.healthyDeps.length})
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {summaryStats.healthyDeps.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => setSelectedNodeId(n.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#A7F3D0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#2C1421] hover:border-[#10B981] transition-colors cursor-pointer"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: STATUS_COLORS[n.status].stroke }}
                      />
                      {n.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
