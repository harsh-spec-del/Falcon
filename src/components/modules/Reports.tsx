import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileBarChart2,
  HelpCircle,
  Lock,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { INVESTIGATION_REPORTS } from '../../data/mockData';
import type { InvestigationReport, ReportOutcome } from '../../types/falcon';
import { cn, formatUtc } from '../../utils/format';
import {
  EmptyState,
  EnvTag,
  Eyebrow,
  OutcomeBadge,
  ServiceTypeBadge,
} from '../ui/Primitives';

const OUTCOMES: Array<'all' | ReportOutcome> = [
  'all',
  'Root Cause Identified',
  'Inconclusive',
  'Insufficient Evidence',
];

export function Reports({
  initialReportId,
  onClearInitialReport,
  onOpenIncident,
}: {
  initialReportId?: string | null;
  onClearInitialReport?: () => void;
  onOpenIncident: (incidentId: string) => void;
}) {
  const [selectedReportId, setSelectedReportId] = useState<string | null>(
    initialReportId ?? null,
  );
  const [search, setSearch] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState<'all' | ReportOutcome>('all');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  useEffect(() => {
    if (initialReportId) {
      setSelectedReportId(initialReportId);
      onClearInitialReport?.();
    }
  }, [initialReportId, onClearInitialReport]);

  const filteredReports = useMemo(() => {
    const q = search.trim().toLowerCase();
    return INVESTIGATION_REPORTS.filter((rpt) => {
      if (outcomeFilter !== 'all' && rpt.outcome !== outcomeFilter) return false;
      if (
        q &&
        !rpt.id.toLowerCase().includes(q) &&
        !rpt.title.toLowerCase().includes(q) &&
        !rpt.incidentId.toLowerCase().includes(q) &&
        !rpt.affectedService.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [search, outcomeFilter]);

  const selectedReport = INVESTIGATION_REPORTS.find((r) => r.id === selectedReportId) ?? null;

  const handleExportPdf = (report: InvestigationReport) => {
    setSelectedReportId(report.id);
    setExportNotice(`Preparing print-ready PDF for ${report.id}…`);
    window.setTimeout(() => {
      window.print();
      window.setTimeout(() => setExportNotice(null), 1500);
    }, 180);
  };

  if (selectedReport) {
    return (
      <ReportDetailView
        report={selectedReport}
        exportNotice={exportNotice}
        onBack={() => setSelectedReportId(null)}
        onExport={() => handleExportPdf(selectedReport)}
        onOpenIncident={onOpenIncident}
      />
    );
  }

  const confirmedCount = INVESTIGATION_REPORTS.filter(
    (r) => r.outcome === 'Root Cause Identified',
  ).length;
  const inconclusiveCount = INVESTIGATION_REPORTS.filter(
    (r) => r.outcome === 'Inconclusive',
  ).length;
  const insufficientCount = INVESTIGATION_REPORTS.filter(
    (r) => r.outcome === 'Insufficient Evidence',
  ).length;

  return (
    <div className="space-y-6">
      {/* Compact Outcome Rollup Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setOutcomeFilter('Root Cause Identified')}
          className="card-surface relative overflow-hidden p-5 text-left hover:border-[#A7F3D0] transition-colors cursor-pointer"
        >
          <div className="absolute inset-x-0 top-0 h-[3px] bg-[#10B981]" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#64748B]">
            Root Cause Identified
          </p>
          <p className="font-display tabular-nums mt-2 text-3xl font-bold text-[#047857]">
            {confirmedCount}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Backed by corroborating evidence</p>
        </button>

        <button
          type="button"
          onClick={() => setOutcomeFilter('Inconclusive')}
          className="card-surface relative overflow-hidden p-5 text-left hover:border-[#FDE68A] transition-colors cursor-pointer"
        >
          <div className="absolute inset-x-0 top-0 h-[3px] bg-[#F59E0B]" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#64748B]">
            Inconclusive
          </p>
          <p className="font-display tabular-nums mt-2 text-3xl font-bold text-[#B45309]">
            {inconclusiveCount}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Partial signals; needs deeper profiling</p>
        </button>

        <button
          type="button"
          onClick={() => setOutcomeFilter('Insufficient Evidence')}
          className="card-surface relative overflow-hidden p-5 text-left hover:border-[#E6C7BA] transition-colors cursor-pointer"
        >
          <div className="absolute inset-x-0 top-0 h-[3px] bg-[#64748B]" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#64748B]">
            Insufficient Evidence
          </p>
          <p className="font-display tabular-nums mt-2 text-3xl font-bold text-[#334155]">
            {insufficientCount}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Missing telemetry documented clearly</p>
        </button>
      </section>

      {/* Reports List */}
      <section className="card-surface overflow-hidden">
        <div className="border-b border-[#F2DFD5] px-6 py-4 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <Eyebrow dotColor="#A84A71">Investigation Reports</Eyebrow>
              <h2 className="font-display mt-1 text-lg font-bold text-[#2C1421]">
                Review & Export Reports
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Every report explicitly separates confirmed facts, suspected causes, and missing evidence.
              </p>
            </div>
            <span className="font-mono-tabular rounded-full border border-[#F2DFD5] bg-[#FDF1E8] px-2.5 py-1 text-[11px] font-semibold text-[#475569]">
              {filteredReports.length} / {INVESTIGATION_REPORTS.length} reports
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search report ID, incident, or service..."
                className="w-full rounded-xl border border-[#E6C7BA] bg-white py-2 pl-9 pr-3 text-xs text-[#2C1421] placeholder:text-[#94A3B8] focus:border-[#A84A71] focus:outline-none focus:ring-2 focus:ring-[#A84A71]/15"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {OUTCOMES.map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => setOutcomeFilter(o)}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer',
                    outcomeFilter === o
                      ? 'border-[#A84A71] bg-[#A84A71] text-white'
                      : 'border-[#F2DFD5] bg-white text-[#475569] hover:border-[#E6C7BA] hover:text-[#2C1421]',
                  )}
                >
                  {o === 'all' ? 'All Outcomes' : o}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredReports.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No matching reports"
              description="No investigation reports match your current search or outcome filter."
              actionLabel="Clear filters"
              onAction={() => {
                setSearch('');
                setOutcomeFilter('all');
              }}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#F2DFD5] bg-[#FDF1E8] text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
                  <th className="px-5 py-3">Report Title / ID</th>
                  <th className="px-3 py-3">Linked Incident</th>
                  <th className="px-3 py-3">Affected Service</th>
                  <th className="px-3 py-3 whitespace-nowrap">Generated (UTC)</th>
                  <th className="px-3 py-3">Outcome</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FDF1E8] text-[12.5px]">
                {filteredReports.map((rpt) => (
                  <tr
                    key={rpt.id}
                    className="group hover:bg-[#FDF1E8] transition-colors"
                  >
                    <td className="px-5 py-3.5 min-w-[210px]">
                      <button
                        type="button"
                        onClick={() => setSelectedReportId(rpt.id)}
                        className="text-left cursor-pointer"
                      >
                        <p className="font-mono-tabular text-[11px] font-bold text-[#A84A71]">
                          {rpt.id}
                        </p>
                        <p className="mt-0.5 font-semibold leading-snug text-[#2C1421] group-hover:text-[#A84A71] transition-colors">
                          {rpt.title}
                        </p>
                      </button>
                    </td>
                    <td className="px-3 py-3.5">
                      <button
                        type="button"
                        onClick={() => onOpenIncident(rpt.incidentId)}
                        className="font-mono-tabular text-xs font-semibold text-[#A84A71] hover:underline cursor-pointer"
                      >
                        {rpt.incidentId}
                      </button>
                      <p className="mt-0.5 text-[11px] text-[#64748B] max-w-[155px] truncate">
                        {rpt.incidentTitle}
                      </p>
                    </td>
                    <td className="px-3 py-3.5">
                      <p className="font-mono-tabular text-[11.5px] font-medium text-[#2C1421] whitespace-nowrap">
                        {rpt.affectedService}
                      </p>
                      <div className="mt-1">
                        <EnvTag env={rpt.environment} />
                      </div>
                    </td>
                    <td className="px-3 py-3.5 font-mono-tabular text-[11.5px] text-[#64748B] whitespace-nowrap">
                      {formatUtc(rpt.generatedAt, { compact: true })}
                    </td>
                    <td className="px-3 py-3.5">
                      <OutcomeBadge outcome={rpt.outcome} />
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedReportId(rpt.id)}
                          className="rounded-lg border border-[#E6C7BA] bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-[#2C1421] hover:border-[#A84A71] hover:text-[#A84A71] transition-colors cursor-pointer"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportPdf(rpt)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#2C1421] px-2.5 py-1.5 text-[11.5px] font-semibold text-white hover:bg-[#A84A71] transition-colors cursor-pointer"
                        >
                          <Download className="h-3 w-3" />
                          PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function ReportDetailView({
  report,
  exportNotice,
  onBack,
  onExport,
  onOpenIncident,
}: {
  report: InvestigationReport;
  exportNotice: string | null;
  onBack: () => void;
  onExport: () => void;
  onOpenIncident: (incidentId: string) => void;
}) {
  return (
    <div className="space-y-5">
      {/* Toolbar (hidden in print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6C7BA] bg-white px-3.5 py-2 text-xs font-semibold text-[#2C1421] hover:border-[#A84A71] hover:text-[#A84A71] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Reports List
        </button>

        <div className="flex items-center gap-3">
          {exportNotice && (
            <span className="text-xs font-medium text-[#A84A71]">{exportNotice}</span>
          )}
          <button
            type="button"
            onClick={() => onOpenIncident(report.incidentId)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6C7BA] bg-white px-3.5 py-2 text-xs font-semibold text-[#2C1421] hover:border-[#A84A71] hover:text-[#A84A71] transition-colors cursor-pointer"
          >
            View Linked Incident ({report.incidentId})
          </button>
          <button
            type="button"
            onClick={onExport}
            className="inline-flex items-center gap-2 rounded-xl bg-[#A84A71] px-4 py-2 text-xs font-semibold text-white shadow-[0_8px_20px_-8px_rgba(168,74,113,0.8)] hover:bg-[#8C385B] transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Print-only Brand Header */}
      <div className="print-only mb-4 border-b border-[#E6C7BA] pb-3">
        <p className="text-xs font-bold uppercase tracking-widest text-[#A84A71]">
          FALCON · Read-Only Incident Intelligence Report (Demo Data)
        </p>
        <p className="font-mono-tabular mt-1 text-[11px] text-[#64748B]">
          Report ID: {report.id} · Incident: {report.incidentId} · Generated: {formatUtc(report.generatedAt)}
        </p>
      </div>

      {/* Report Document Body */}
      <article className="card-surface print-surface overflow-hidden">
        {/* Header */}
        <div className="border-b border-[#F2DFD5] bg-[#2C1421] px-6 py-6 text-white sm:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-tabular inline-flex items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-[#FBC3A2]">
              <FileBarChart2 className="h-3 w-3" />
              {report.id}
            </span>
            <OutcomeBadge outcome={report.outcome} />
            <span className="rounded-full border border-white/20 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-[#E6C7BA]">
              Diagnostic Support: {report.confidenceLabel}
            </span>
            <EnvTag env={report.environment} />
          </div>

          <h2 className="font-display mt-3 text-2xl font-extrabold text-white">
            {report.title}
          </h2>
          <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#E6C7BA]">
            <span>
              Incident: <strong className="font-mono-tabular text-white">{report.incidentId}</strong>
            </span>
            <span>
              Service: <strong className="font-mono-tabular text-white">{report.affectedService}</strong>
            </span>
            <span>
              Generated: <strong className="font-mono-tabular text-white">{formatUtc(report.generatedAt)}</strong>
            </span>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-8">
          {/* Incident & Impact Summary */}
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#F2DFD5] bg-[#FFFBF4] p-5">
              <Eyebrow dotColor="#A84A71">Incident Summary</Eyebrow>
              <p className="mt-2.5 text-sm leading-relaxed text-[#334155]">
                {report.incidentSummary}
              </p>
            </div>
            <div className="rounded-xl border border-[#F2DFD5] bg-[#FFFBF4] p-5">
              <Eyebrow dotColor="#F97316">Impact Summary</Eyebrow>
              <p className="mt-2.5 text-sm leading-relaxed text-[#334155]">
                {report.impactSummary}
              </p>
            </div>
          </section>

          {/* Investigation Overview & Steps */}
          <section className="space-y-4">
            <div>
              <Eyebrow dotColor="#6366F1">Investigation Overview</Eyebrow>
              <p className="mt-2 text-sm leading-relaxed text-[#334155]">
                {report.investigationOverview}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
                Investigation Steps
              </p>
              <div className="mt-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {report.investigationSteps.map((st) => (
                  <div
                    key={st.stepNumber}
                    className="flex items-start gap-3 rounded-xl border border-[#F2DFD5] bg-white p-3.5"
                  >
                    <span className="font-mono-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FCECF0] text-[11px] font-bold text-[#A84A71]">
                      {st.stepNumber}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[#2C1421]">{st.title}</p>
                        <span
                          className={cn(
                            'rounded px-1.5 py-0.5 text-[10px] font-semibold',
                            st.status === 'Completed'
                              ? 'bg-[#ECFDF5] text-[#047857]'
                              : st.status === 'Partial'
                              ? 'bg-[#FFFBEB] text-[#B45309]'
                              : 'bg-[#F1F5F9] text-[#475569]',
                          )}
                        >
                          {st.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#64748B] leading-snug">{st.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Epistemic Separation: Confirmed Facts vs Suspected Causes vs Missing Evidence */}
          <section className="space-y-4">
            <Eyebrow dotColor="#2C1421">
              Evidence Separation · Facts vs Hypotheses vs Gaps
            </Eyebrow>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Confirmed Facts */}
              <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#047857]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Confirmed Facts</span>
                </div>
                <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#064E3B]">
                  {report.confirmedFacts.map((fact, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#10B981]" />
                      <span>{fact}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Suspected Causes (Unverified) */}
              <div className="rounded-xl border border-dashed border-[#F59E0B] bg-[#FFFBEB]/70 p-5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#B45309]">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>Suspected Causes (Unverified)</span>
                </div>
                {report.suspectedCauses.length === 0 ? (
                  <p className="mt-3 text-xs text-[#92400E]">
                    None — all material findings in this report are backed by retrieved evidence.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#78350F]">
                    {report.suspectedCauses.map((cause, idx) => (
                      <li key={idx} className="flex gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F59E0B]" />
                        <span>{cause}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Missing Evidence / Unresolved Questions */}
              <div className="rounded-xl border border-[#E6C7BA] bg-[#FDF1E8] p-5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#334155]">
                  <HelpCircle className="h-4 w-4 shrink-0 text-[#64748B]" />
                  <span>Unresolved Questions / Gaps</span>
                </div>
                {report.unresolvedQuestions.length === 0 ? (
                  <p className="mt-3 text-xs text-[#64748B]">
                    No unresolved evidence gaps recorded.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#475569]">
                    {report.unresolvedQuestions.map((q, idx) => (
                      <li key={idx} className="flex gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#64748B]" />
                        <span>{q}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>

          {/* Root Cause Assessment */}
          <section
            className={cn(
              'rounded-xl border p-5',
              report.isRootCauseConfirmed
                ? 'border-[#A7F3D0] bg-white'
                : 'border-[#FDE68A] bg-[#FFFBEB]/40',
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Eyebrow dotColor={report.isRootCauseConfirmed ? '#10B981' : '#F59E0B'}>
                Root Cause Assessment
              </Eyebrow>
              <span
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                  report.isRootCauseConfirmed
                    ? 'bg-[#ECFDF5] text-[#047857]'
                    : 'bg-[#FEF3C7] text-[#92400E]',
                )}
              >
                {report.isRootCauseConfirmed ? 'Confirmed Root Cause' : 'Not Confirmed'}
              </span>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[#2C1421] font-medium">
              {report.rootCauseAssessment}
            </p>
          </section>

          {/* Affected Components */}
          <section>
            <Eyebrow>Affected Components</Eyebrow>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              {report.affectedComponents.map((comp) => (
                <div
                  key={comp.name}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[#F2DFD5] bg-[#FFFBF4] p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-tabular text-xs font-bold text-[#2C1421]">
                        {comp.name}
                      </span>
                      <ServiceTypeBadge type={comp.type} />
                    </div>
                    <p className="mt-1.5 text-xs text-[#475569]">{comp.impact}</p>
                  </div>
                  <span className="shrink-0 rounded-md border border-[#F2DFD5] bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#475569]">
                    {comp.relationship}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Supporting Evidence Table */}
          <section>
            <Eyebrow dotColor="#A84A71">Supporting Evidence & Source References</Eyebrow>
            <div className="mt-3 overflow-x-auto rounded-xl border border-[#F2DFD5]">
              <table className="w-full min-w-[680px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#F2DFD5] bg-[#FDF1E8] text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
                    <th className="px-4 py-2.5">Evidence ID</th>
                    <th className="px-4 py-2.5">Source</th>
                    <th className="px-4 py-2.5">Observed (UTC)</th>
                    <th className="px-4 py-2.5">Observation</th>
                    <th className="px-4 py-2.5 text-right">Reliability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#FDF1E8] text-xs">
                  {report.supportingEvidence.map((ev) => (
                    <tr key={ev.evidenceId}>
                      <td className="px-4 py-3 font-mono-tabular font-bold text-[#A84A71] whitespace-nowrap">
                        {ev.evidenceId}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono-tabular font-medium text-[#2C1421]">
                          {ev.sourceName}
                        </p>
                        <p className="text-[10px] uppercase tracking-wider text-[#64748B]">
                          {ev.sourceType}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-[#64748B] whitespace-nowrap">
                        {formatUtc(ev.timestamp)}
                      </td>
                      <td className="px-4 py-3 text-[#334155]">
                        <span>{ev.observation}</span>
                        {ev.redacted && (
                          <span className="ml-2 inline-flex items-center gap-1 rounded border border-[#F2DFD5] bg-[#FDF1E8] px-1.5 py-0.5 text-[10px] text-[#475569]">
                            <Lock className="h-2.5 w-2.5 text-[#059669]" />
                            Redacted
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-[#334155]">
                        {ev.reliability}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Alternative Hypotheses */}
          <section>
            <Eyebrow dotColor="#6366F1">Alternative Hypotheses Considered</Eyebrow>
            <div className="mt-3 space-y-2.5">
              {report.alternativeHypotheses.map((alt, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[#F2DFD5] bg-white p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#2C1421]">{alt.hypothesis}</p>
                    <span
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold',
                        alt.status === 'Ruled Out'
                          ? 'border-[#F2DFD5] bg-[#F1F5F9] text-[#475569]'
                          : alt.status === 'Partially Supported'
                          ? 'border-[#FBC3A2] bg-[#FCECF0] text-[#A84A71]'
                          : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
                      )}
                    >
                      {alt.status}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">{alt.rationale}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Advisory & Usage Footer */}
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F2DFD5] pt-4 text-[11px] text-[#64748B]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#334155]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
              Read-only advisory report · No remediation executed automatically
            </span>
            <span className="font-mono-tabular">{report.modelUsageNote}</span>
          </footer>
        </div>
      </article>
    </div>
  );
}
