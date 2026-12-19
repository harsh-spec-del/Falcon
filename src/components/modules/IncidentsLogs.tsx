import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Expand,
  FileBarChart2,
  Lock,
  Network,
  Search,
  ShieldAlert,
  Siren,
  Sparkles,
} from 'lucide-react';
import { INCIDENTS, LOG_ENTRIES } from '../../data/mockData';
import type {
  IncidentRecord,
  IncidentStatus,
  LogLevel,
  NavModule,
  Severity,
  TimeRange,
} from '../../types/falcon';
import {
  cn,
  formatUtc,
  isWithinTimeRange,
  SEVERITY_RANK,
} from '../../utils/format';
import {
  EmptyState,
  EnvTag,
  Eyebrow,
  IncidentStatusBadge,
  KpiCard,
  LogLevelBadge,
  SeverityBadge,
} from '../ui/Primitives';

const SEVERITIES: Array<'all' | Severity> = ['all', 'Critical', 'High', 'Medium', 'Low'];
const STATUSES: Array<'all' | IncidentStatus> = ['all', 'Open', 'Investigating', 'Resolved'];
const LOG_LEVELS: Array<'all' | LogLevel> = ['all', 'ERROR', 'WARN', 'INFO', 'DEBUG'];
const RANGES: Array<{ value: 'all' | TimeRange; label: string }> = [
  { value: 'all', label: 'All Time' },
  { value: '15m', label: '15m' },
  { value: '1h', label: '1h' },
  { value: '6h', label: '6h' },
  { value: '24h', label: '24h' },
];

export function IncidentsLogs({
  initialIncidentId,
  onClearInitialIncident,
  onNavigate,
  onOpenReport,
}: {
  initialIncidentId?: string | null;
  onClearInitialIncident?: () => void;
  onNavigate: (mod: NavModule) => void;
  onOpenReport: (reportId: string) => void;
}) {
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(
    initialIncidentId ?? INCIDENTS[0].id,
  );
  const [mobileDetailOpen, setMobileDetailOpen] = useState<boolean>(Boolean(initialIncidentId));

  // List filters
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | Severity>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | IncidentStatus>('all');
  const [timeRangeFilter, setTimeRangeFilter] = useState<'all' | TimeRange>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'severity'>('newest');

  useEffect(() => {
    if (initialIncidentId) {
      setSelectedIncidentId(initialIncidentId);
      setMobileDetailOpen(true);
      onClearInitialIncident?.();
    }
  }, [initialIncidentId, onClearInitialIncident]);

  const totalCount = INCIDENTS.length;
  const openCount = INCIDENTS.filter((i) => i.status === 'Open').length;
  const investigatingCount = INCIDENTS.filter((i) => i.status === 'Investigating').length;
  const resolvedCount = INCIDENTS.filter((i) => i.status === 'Resolved').length;

  const filteredIncidents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = INCIDENTS.filter((inc) => {
      if (severityFilter !== 'all' && inc.severity !== severityFilter) return false;
      if (statusFilter !== 'all' && inc.status !== statusFilter) return false;
      if (timeRangeFilter !== 'all' && !isWithinTimeRange(inc.detectedAt, timeRangeFilter)) {
        return false;
      }
      if (
        q &&
        !inc.id.toLowerCase().includes(q) &&
        !inc.title.toLowerCase().includes(q) &&
        !inc.affectedService.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'severity') {
        const diff = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
        if (diff !== 0) return diff;
      }
      return new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime();
    });
  }, [search, severityFilter, statusFilter, timeRangeFilter, sortBy]);

  const selectedIncident =
    INCIDENTS.find((i) => i.id === selectedIncidentId) ?? filteredIncidents[0] ?? null;

  return (
    <div className="space-y-6">
      {/* Incident Overview Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Incidents"
          value={totalCount}
          sublabel="Captured across all environments"
          accentColor="#A84A71"
          icon={<Siren className="h-4 w-4 text-[#A84A71]" />}
          onClick={() => setStatusFilter('all')}
        />
        <KpiCard
          label="Open Incidents"
          value={openCount}
          sublabel="Awaiting triage or analysis"
          accentColor="#EF4444"
          valueTone="red"
          icon={<AlertCircle className="h-4 w-4 text-[#DC2626]" />}
          onClick={() => setStatusFilter('Open')}
        />
        <KpiCard
          label="Investigating"
          value={investigatingCount}
          sublabel="Active read-only diagnosis"
          accentColor="#6366F1"
          valueTone="blue"
          icon={<Sparkles className="h-4 w-4 text-[#A84A71]" />}
          onClick={() => setStatusFilter('Investigating')}
        />
        <KpiCard
          label="Resolved Incidents"
          value={resolvedCount}
          sublabel="Verified recovery or closed"
          accentColor="#10B981"
          valueTone="emerald"
          icon={<CheckCircle2 className="h-4 w-4 text-[#059669]" />}
          onClick={() => setStatusFilter('Resolved')}
        />
      </section>

      {/* Split Workspace: Incident List + Detailed Incident Workspace */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
        {/* Left: Searchable & Filterable Incident List */}
        <div
          className={cn(
            'card-surface xl:col-span-4 overflow-hidden xl:sticky xl:top-20',
            mobileDetailOpen && 'hidden xl:block',
          )}
        >
          <div className="border-b border-[#F2DFD5] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Eyebrow dotColor="#EF4444">Incident Queue</Eyebrow>
              <span className="font-mono-tabular text-[11px] font-semibold text-[#64748B]">
                {filteredIncidents.length} shown
              </span>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, title, or service..."
                className="w-full rounded-xl border border-[#E6C7BA] bg-white py-2 pl-9 pr-3 text-xs text-[#2C1421] placeholder:text-[#94A3B8] focus:border-[#A84A71] focus:outline-none focus:ring-2 focus:ring-[#A84A71]/15"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value as 'all' | Severity)}
                className="rounded-lg border border-[#E6C7BA] bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-[#2C1421] focus:border-[#A84A71] focus:outline-none cursor-pointer"
                aria-label="Filter by severity"
              >
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s === 'all' ? 'All Severities' : s}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | IncidentStatus)}
                className="rounded-lg border border-[#E6C7BA] bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-[#2C1421] focus:border-[#A84A71] focus:outline-none cursor-pointer"
                aria-label="Filter by status"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s === 'all' ? 'All Statuses' : s}
                  </option>
                ))}
              </select>

              <select
                value={timeRangeFilter}
                onChange={(e) => setTimeRangeFilter(e.target.value as 'all' | TimeRange)}
                className="rounded-lg border border-[#E6C7BA] bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-[#2C1421] focus:border-[#A84A71] focus:outline-none cursor-pointer"
                aria-label="Filter by time range"
              >
                {RANGES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setSortBy((prev) => (prev === 'newest' ? 'severity' : 'newest'))}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E6C7BA] bg-[#FDF1E8] px-2.5 py-1.5 text-[11.5px] font-semibold text-[#334155] hover:border-[#A84A71] hover:text-[#A84A71] transition-colors cursor-pointer"
              >
                <ArrowUpDown className="h-3 w-3" />
                {sortBy === 'newest' ? 'Newest' : 'Severity'}
              </button>
            </div>
          </div>

          <div className="max-h-[calc(100vh-22rem)] overflow-y-auto divide-y divide-[#FDF1E8]">
            {filteredIncidents.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="No incidents found"
                  description="Try broadening your search text or clearing severity/status filters."
                  actionLabel="Clear filters"
                  onAction={() => {
                    setSearch('');
                    setSeverityFilter('all');
                    setStatusFilter('all');
                    setTimeRangeFilter('all');
                  }}
                />
              </div>
            ) : (
              filteredIncidents.map((inc) => {
                const active = selectedIncident?.id === inc.id;
                return (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => {
                      setSelectedIncidentId(inc.id);
                      setMobileDetailOpen(true);
                    }}
                    className={cn(
                      'relative w-full p-4 text-left transition-all cursor-pointer',
                      active
                        ? 'incident-item-selected bg-[#FCECF0]/70'
                        : 'bg-white hover:bg-[#FDF1E8]',
                    )}
                  >
                    {active && (
                      <span
                        className="incident-selected-bar absolute inset-y-0 left-0 w-[3px] bg-[#A84A71]"
                        aria-hidden="true"
                      />
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-[11.5px] font-bold text-[#A84A71]">
                        {inc.id}
                      </span>
                      <SeverityBadge severity={inc.severity} />
                    </div>
                    <p className="mt-1.5 text-[13px] font-semibold leading-snug text-[#2C1421]">
                      {inc.title}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-tabular text-[11px] text-[#475569] truncate">
                        {inc.affectedService}
                      </span>
                      <IncidentStatusBadge status={inc.status} />
                    </div>
                    <p className="font-mono-tabular mt-1.5 text-[10px] text-[#94A3B8]">
                      Detected {formatUtc(inc.detectedAt, { compact: true })}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Incident Detail Workspace */}
        <div
          className={cn(
            'xl:col-span-8 space-y-5',
            !mobileDetailOpen && 'hidden xl:block',
          )}
        >
          {!selectedIncident ? (
            <div className="card-surface p-8">
              <EmptyState
                title="Select an incident"
                description="Choose an incident from the queue to inspect its impact, timeline, logs, and AI investigation summary."
              />
            </div>
          ) : (
            <IncidentDetailPanel
              incident={selectedIncident}
              onBackMobile={() => setMobileDetailOpen(false)}
              onNavigateAi={() => onNavigate('ai-investigation')}
              onOpenReport={onOpenReport}
            />
          )}
        </div>
      </section>
    </div>
  );
}

function IncidentDetailPanel({
  incident,
  onBackMobile,
  onNavigateAi,
  onOpenReport,
}: {
  incident: IncidentRecord;
  onBackMobile: () => void;
  onNavigateAi: () => void;
  onOpenReport: (reportId: string) => void;
}) {
  return (
    <>
      {/* Incident Information Header Card */}
      <article className="card-surface overflow-hidden">
        <div className="border-b border-[#F2DFD5] bg-[#FFFBF4] px-6 py-5">
          <button
            type="button"
            onClick={onBackMobile}
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#A84A71] xl:hidden cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Incident List
          </button>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-tabular rounded-md bg-[#2C1421] px-2 py-0.5 text-[11px] font-bold text-white">
                  {incident.id}
                </span>
                <SeverityBadge severity={incident.severity} />
                <IncidentStatusBadge status={incident.status} />
                <EnvTag env={incident.environment} />
              </div>
              <h2 className="font-display mt-2.5 text-xl font-bold text-[#2C1421]">
                {incident.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                {incident.description}
              </p>
            </div>

            {incident.linkedReportId && (
              <button
                type="button"
                onClick={() => onOpenReport(incident.linkedReportId!)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#E6C7BA] bg-white px-3 py-2 text-xs font-semibold text-[#2C1421] hover:border-[#A84A71] hover:text-[#A84A71] transition-colors cursor-pointer"
              >
                <FileBarChart2 className="h-3.5 w-3.5" />
                Open Report
              </button>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#F2DFD5] pt-4 text-xs sm:grid-cols-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
                Affected Service
              </p>
              <p className="font-mono-tabular mt-1 font-semibold text-[#2C1421]">
                {incident.affectedService}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
                Detection Time (UTC)
              </p>
              <p className="font-mono-tabular mt-1 font-semibold text-[#2C1421]">
                {formatUtc(incident.detectedAt)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
                {incident.resolvedAt ? 'Resolved Time (UTC)' : 'Current Mode'}
              </p>
              <p className="font-mono-tabular mt-1 font-semibold text-[#2C1421]">
                {incident.resolvedAt ? formatUtc(incident.resolvedAt) : 'Read-only monitoring'}
              </p>
            </div>
          </div>
        </div>

        {/* Impact Summary */}
        <div className="p-6">
          <Eyebrow dotColor="#F97316">Impact Summary</Eyebrow>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-[#F2DFD5] bg-[#FFFBF4] p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                Affected Components
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {incident.impactedComponents.map((c) => (
                  <span
                    key={c}
                    className="font-mono-tabular rounded-md border border-[#E6C7BA] bg-white px-2 py-0.5 text-[11px] font-medium text-[#2C1421]"
                  >
                    {c}
                  </span>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-[#F2DFD5] bg-[#FFFBF4] p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                User / Application Impact
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#334155]">{incident.userImpact}</p>
            </div>
            <div className="rounded-xl border border-[#F2DFD5] bg-[#FFFBF4] p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                Performance / Availability
              </p>
              <p className="mt-1.5 font-mono-tabular text-sm font-bold text-[#2C1421]">
                {incident.availabilityPctDuringIncident}
              </p>
              <p className="mt-1 text-[11.5px] leading-snug text-[#475569]">
                {incident.degradationSummary}
              </p>
            </div>
          </div>
        </div>
      </article>

      {/* Compact AI Investigation Summary (strictly summary + link to placeholder module) */}
      <article className="card-dark overflow-hidden p-6 text-white">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <Eyebrow dark dotColor="#EE999E">
              AI Investigation Summary · Compact View
            </Eyebrow>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                  incident.aiSummary.isConfirmedRootCause
                    ? 'border-[#10B981]/40 bg-[#10B981]/15 text-[#6EE7B7]'
                    : 'border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#FCD34D]',
                )}
              >
                {incident.aiSummary.isConfirmedRootCause ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <AlertTriangle className="h-3 w-3" />
                )}
                {incident.aiSummary.isConfirmedRootCause
                  ? 'Confirmed Finding'
                  : 'Unverified Hypothesis — Not Confirmed'}
              </span>
              <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-[#F2DFD5]">
                Status: {incident.aiSummary.status}
              </span>
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-[#E6C7BA]">
                Diagnostic Support: {incident.aiSummary.confidenceLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onNavigateAi}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#A84A71] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#8C385B] transition-colors cursor-pointer"
          >
            <Network className="h-3.5 w-3.5" />
            Open AI Investigation & Service Map
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#94A3B8]">
            {incident.aiSummary.isConfirmedRootCause ? 'Confirmed Root Cause' : 'Leading Hypothesis (Unverified)'}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-[#F1F5F9]">
            {incident.aiSummary.leadingHypothesis}
          </p>
        </div>

        {/* Key Supporting Evidence */}
        <div className="mt-4 space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#94A3B8]">
            Key Supporting Evidence
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {incident.aiSummary.keySupportingEvidence.map((ev) => (
              <div
                key={ev.evidenceId}
                className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular font-semibold text-[#FBC3A2]">
                    {ev.evidenceId}
                  </span>
                  <span className="font-mono-tabular text-[10px] text-[#94A3B8]">
                    {ev.source}
                  </span>
                </div>
                <p className="mt-1 text-[#E6C7BA] leading-snug">{ev.summary}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="mt-4 flex items-start gap-2 text-[11.5px] leading-relaxed text-[#FDE68A]">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{incident.aiSummary.caveat}</span>
        </p>
      </article>

      {/* Logs & Evidence Explorer */}
      <LogsExplorer incident={incident} />

      {/* Chronological Incident History / Timeline */}
      <article className="card-surface p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <Eyebrow dotColor="#6366F1">Incident History / Timeline</Eyebrow>
            <h3 className="font-display mt-1 text-base font-bold text-[#2C1421]">
              Chronological Event Sequence (UTC)
            </h3>
          </div>
          <span className="font-mono-tabular text-xs text-[#64748B]">
            {incident.timeline.length} events
          </span>
        </div>

        <ol className="mt-5 space-y-4">
          {incident.timeline.map((evt, idx) => {
            const isResolved = evt.stage === 'Incident Resolved';
            const isDiagnosis = evt.stage === 'Diagnosis Produced';
            const dotClass = isResolved
              ? 'bg-[#10B981] ring-[#ECFDF5]'
              : isDiagnosis
              ? 'bg-[#A84A71] ring-[#FCECF0]'
              : evt.stage === 'Anomaly Detected' || evt.stage === 'Alert Generated'
              ? 'bg-[#F59E0B] ring-[#FFFBEB]'
              : 'bg-[#6366F1] ring-[#EEF2FF]';

            return (
              <li key={evt.id} className="relative flex gap-4">
                {idx < incident.timeline.length - 1 && (
                  <span
                    className="absolute left-[7px] top-4 h-[calc(100%+4px)] w-px bg-[#F2DFD5]"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={cn(
                    'relative z-10 mt-1 h-3.5 w-3.5 shrink-0 rounded-full ring-4',
                    dotClass,
                  )}
                />
                <div className="min-w-0 flex-1 rounded-xl border border-[#FDF1E8] bg-[#FFFBF4] px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#2C1421]">{evt.stage}</span>
                    <span className="font-mono-tabular text-[11px] text-[#64748B]">
                      {formatUtc(evt.timestamp)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#475569]">{evt.summary}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[10.5px]">
                    <span className="font-mono-tabular text-[#64748B]">source: {evt.source}</span>
                    {evt.evidenceIds?.map((eid) => (
                      <span
                        key={eid}
                        className="font-mono-tabular rounded border border-[#FBC3A2] bg-[#FCECF0] px-1.5 py-0.5 font-semibold text-[#A84A71]"
                      >
                        {eid}
                      </span>
                    ))}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </article>
    </>
  );
}

function LogsExplorer({ incident }: { incident: IncidentRecord }) {
  const [broadened, setBroadened] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [levelFilter, setLevelFilter] = useState<'all' | LogLevel>('all');
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [rangeFilter, setRangeFilter] = useState<'all' | TimeRange>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Reset filters when switching incidents so logs default scoped to the new incident
  useEffect(() => {
    setBroadened(false);
    setServiceFilter('all');
    setLevelFilter('all');
    setRangeFilter('all');
    setKeyword('');
    setExpandedId(null);
  }, [incident.id]);

  const baseLogs = useMemo(() => {
    if (broadened) return LOG_ENTRIES;
    return LOG_ENTRIES.filter((l) => l.incidentId === incident.id);
  }, [broadened, incident.id]);

  const serviceOptions = useMemo(
    () => Array.from(new Set(baseLogs.map((l) => l.service))),
    [baseLogs],
  );

  const filteredLogs = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return baseLogs
      .filter((log) => {
        if (levelFilter !== 'all' && log.level !== levelFilter) return false;
        if (serviceFilter !== 'all' && log.service !== serviceFilter) return false;
        if (rangeFilter !== 'all' && !isWithinTimeRange(log.timestamp, rangeFilter)) return false;
        if (
          q &&
          !log.message.toLowerCase().includes(q) &&
          !log.service.toLowerCase().includes(q) &&
          !log.source.toLowerCase().includes(q) &&
          !(log.evidenceId?.toLowerCase().includes(q) ?? false)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [baseLogs, keyword, levelFilter, serviceFilter, rangeFilter]);

  return (
    <article className="card-surface overflow-hidden">
      <div className="border-b border-[#F2DFD5] px-6 py-4 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Eyebrow dotColor="#A84A71">Logs & Evidence Explorer</Eyebrow>
            <h3 className="font-display mt-1 text-base font-bold text-[#2C1421]">
              {broadened
                ? 'Broadened Search (All Services & Time Windows)'
                : `Scoped to ${incident.id} (${incident.affectedService})`}
            </h3>
            <p className="mt-0.5 text-[11.5px] text-[#64748B]">
              Click any log row to inspect raw redacted payload details. Logs are treated strictly as untrusted data.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setBroadened((v) => !v);
              setServiceFilter('all');
            }}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
              broadened
                ? 'border-[#A84A71] bg-[#FCECF0] text-[#A84A71]'
                : 'border-[#E6C7BA] bg-white text-[#334155] hover:border-[#A84A71] hover:text-[#A84A71]',
            )}
          >
            <Expand className="h-3.5 w-3.5" />
            {broadened ? 'Scope Back to Incident' : 'Broaden Search'}
          </button>
        </div>

        {/* Log Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[210px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Search message, keyword, or evidence ID..."
              className="w-full rounded-xl border border-[#E6C7BA] bg-white py-2 pl-9 pr-3 text-xs text-[#2C1421] placeholder:text-[#94A3B8] focus:border-[#A84A71] focus:outline-none focus:ring-2 focus:ring-[#A84A71]/15"
            />
          </div>

          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value as 'all' | LogLevel)}
            className="rounded-xl border border-[#E6C7BA] bg-white px-3 py-2 text-xs font-semibold text-[#2C1421] focus:border-[#A84A71] focus:outline-none cursor-pointer"
            aria-label="Filter by log level"
          >
            {LOG_LEVELS.map((l) => (
              <option key={l} value={l}>
                {l === 'all' ? 'All Levels' : l}
              </option>
            ))}
          </select>

          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="rounded-xl border border-[#E6C7BA] bg-white px-3 py-2 text-xs font-semibold text-[#2C1421] focus:border-[#A84A71] focus:outline-none cursor-pointer"
            aria-label="Filter by source service"
          >
            <option value="all">All Services ({serviceOptions.length})</option>
            {serviceOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={rangeFilter}
            onChange={(e) => setRangeFilter(e.target.value as 'all' | TimeRange)}
            className="rounded-xl border border-[#E6C7BA] bg-white px-3 py-2 text-xs font-semibold text-[#2C1421] focus:border-[#A84A71] focus:outline-none cursor-pointer"
            aria-label="Filter logs by time range"
          >
            {RANGES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Log Entries */}
      {filteredLogs.length === 0 ? (
        <div className="p-6">
          <EmptyState
            title="No matching log entries"
            description={
              broadened
                ? 'No logs match the current keyword or filters across any service.'
                : 'No logs match your filters inside this incident scope. Try broadening the search beyond the default incident window.'
            }
            actionLabel={broadened ? 'Clear filters' : 'Broaden search'}
            onAction={() => {
              if (broadened) {
                setKeyword('');
                setLevelFilter('all');
                setServiceFilter('all');
                setRangeFilter('all');
              } else {
                setBroadened(true);
              }
            }}
          />
        </div>
      ) : (
        <div className="divide-y divide-[#FDF1E8]">
          <div className="hidden grid-cols-[175px_165px_72px_1fr_24px] gap-3 bg-[#FDF1E8] px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B] md:grid">
            <span>Timestamp (UTC)</span>
            <span>Source Service</span>
            <span>Level</span>
            <span>Message</span>
            <span />
          </div>
          {filteredLogs.map((log) => {
            const expanded = expandedId === log.id;
            return (
              <div key={log.id} className={cn(expanded && 'bg-[#FDF1E8]')}>
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : log.id)}
                  className="grid w-full grid-cols-1 gap-2 px-5 py-3 text-left hover:bg-[#FDF1E8] transition-colors cursor-pointer md:grid-cols-[175px_165px_72px_1fr_24px] md:items-start md:gap-3"
                >
                  <span className="font-mono-tabular inline-flex items-center gap-1.5 text-[11px] text-[#64748B]">
                    <Clock className="h-3 w-3 shrink-0 md:hidden" />
                    {formatUtc(log.timestamp)}
                  </span>
                  <span className="font-mono-tabular text-[11.5px] font-semibold text-[#2C1421] truncate">
                    {log.service}
                  </span>
                  <span>
                    <LogLevelBadge level={log.level} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-mono-tabular text-[11.5px] leading-relaxed text-[#334155] break-words">
                      {log.message}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {log.evidenceId && (
                        <span className="font-mono-tabular rounded border border-[#FBC3A2] bg-[#FCECF0] px-1.5 py-0.5 text-[10px] font-semibold text-[#A84A71]">
                          {log.evidenceId}
                        </span>
                      )}
                      {log.redactionsApplied && log.redactionsApplied.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded border border-[#F2DFD5] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#475569]">
                          <Lock className="h-2.5 w-2.5 text-[#059669]" />
                          Redacted: {log.redactionsApplied.join(', ')}
                        </span>
                      )}
                      {broadened && log.incidentId && log.incidentId !== incident.id && (
                        <span className="font-mono-tabular rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-medium text-[#475569]">
                          {log.incidentId}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="hidden text-[#94A3B8] md:flex md:justify-end md:pt-0.5">
                    {expanded ? (
                      <ChevronDown className="h-4 w-4 text-[#A84A71]" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </span>
                </button>

                {expanded && (
                  <div className="px-5 pb-4 pt-1">
                    <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#2C1421] p-4 text-[#F2DFD5]">
                      <div className="mb-2 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.1em] text-[#94A3B8]">
                        <span>Raw Log Payload · source: {log.source}</span>
                        <span className="text-[#6EE7B7]">Redacted Read-Only Snapshot</span>
                      </div>
                      <pre className="font-mono-tabular text-[11.5px] leading-relaxed whitespace-pre-wrap">
                        {JSON.stringify(log.raw, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}
