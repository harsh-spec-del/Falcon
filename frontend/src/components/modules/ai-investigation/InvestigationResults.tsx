import { useState, type ComponentType, type KeyboardEvent } from 'react';
import {
  AlertTriangle,
  ClipboardList,
  Database,
  FileText,
  GitBranch,
  LayoutDashboard,
  Lightbulb,
  Plus,
  Target,
} from 'lucide-react';
import type {
  InvestigationPackage,
  InvestigationResult,
  LowMedHigh,
} from '../../../types/agent';
import { cn } from '../../../utils/format';
import { AuditTrace } from './AuditTrace';
import { CausalChainTab } from './tabs/CausalChainTab';
import { EvidenceGapsTab } from './tabs/EvidenceGapsTab';
import { EvidenceTab } from './tabs/EvidenceTab';
import { HypothesesTab } from './tabs/HypothesesTab';
import { OverviewTab } from './tabs/OverviewTab';
import { RecommendationsTab } from './tabs/RecommendationsTab';
import { ReportTab } from './tabs/ReportTab';
import { RootCauseTab } from './tabs/RootCauseTab';
import {
  DiagnosisStatusBadge,
  formatNumber,
  formatTimestamp,
  IdChip,
  INVESTIGATION_STATUS_META,
  InvestigationStatusBadge,
  MetaRow,
  QualitativeBadge,
  SeverityPill,
} from './ui';

export interface RunMeta {
  mode: 'demo' | 'custom';
  /** Short label shown in the result header, e.g. scenario title or "Custom signal". */
  label: string;
  /** ISO timestamp captured when the user submitted the run. */
  submittedAt: string;
}

type TabId =
  | 'overview'
  | 'hypotheses'
  | 'evidence'
  | 'root-cause'
  | 'causal-chain'
  | 'recommendations'
  | 'evidence-gaps'
  | 'report';

interface TabDefinition {
  id: TabId;
  label: string;
  icon: ComponentType<{ className?: string }>;
  count?: number;
}

const RISK_ORDER: Record<LowMedHigh, number> = { LOW: 0, MEDIUM: 1, HIGH: 2 };

function highestRisk(result: InvestigationResult): LowMedHigh | null {
  if (result.recommendations.length === 0) return null;
  return result.recommendations.reduce<LowMedHigh>((highest, rec) => {
    return RISK_ORDER[rec.risk_level] > RISK_ORDER[highest] ? rec.risk_level : highest;
  }, 'LOW');
}

function statusOutcomeNote(result: InvestigationResult): string | null {
  const { status } = result;
  const diagnosis = result.root_cause_analysis.diagnosis_status;
  if (status === 'COMPLETED' && diagnosis !== 'ROOT_CAUSE_IDENTIFIED') {
    return `The workflow completed, but Team B did not confirm a root cause (diagnosis: ${diagnosis}). Treat the findings as inconclusive and review the evidence gaps, hypothesis evaluations, and root cause analysis.`;
  }
  if (status === 'COMPLETED' && diagnosis === 'ROOT_CAUSE_IDENTIFIED') {
    return 'Team B identified a root cause and selected a hypothesis. Diagnosis evidence strength is qualitative — review the supporting and contradicting evidence before acting.';
  }
  if (status === 'PARTIAL') {
    return 'Only partial findings are available. Missing evidence and partial errors may affect the diagnosis and recommendations.';
  }
  if (status === 'EARLY_EXIT') {
    return 'Triage stopped the workflow before evidence collection or reasoning. No root cause, evidence, or recommendation was produced.';
  }
  if (status === 'FAILED') {
    return 'No conclusion or recommendation from this run should be treated as reliable.';
  }
  if (status === 'CANCELLED') {
    return 'The result may be incomplete because the run was cancelled.';
  }
  return null;
}

export function InvestigationResults({
  pkg,
  runMeta,
  onNewInvestigation,
}: {
  pkg: InvestigationPackage;
  runMeta: RunMeta;
  onNewInvestigation: () => void;
}) {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const result = pkg.result;
  const statusMeta = INVESTIGATION_STATUS_META[result.status];
  const StatusIcon = statusMeta.icon;
  const rca = result.root_cause_analysis;
  const topRisk = highestRisk(result);
  const outcomeNote = statusOutcomeNote(result);

  const tabs: TabDefinition[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'hypotheses', label: 'Hypotheses', icon: Lightbulb, count: result.hypotheses.length },
    { id: 'evidence', label: 'Evidence', icon: Database, count: result.evidence_collected.length },
    { id: 'root-cause', label: 'Root Cause Analysis', icon: Target },
    { id: 'causal-chain', label: 'Causal Chain', icon: GitBranch, count: rca.causal_chain.length },
    { id: 'recommendations', label: 'Recommendations', icon: ClipboardList, count: result.recommendations.length },
    { id: 'evidence-gaps', label: 'Evidence Gaps', icon: AlertTriangle, count: result.evidence_gaps.length },
    { id: 'report', label: 'Investigation Report', icon: FileText },
  ];

  const activeTabDefinition = tabs.find((tab) => tab.id === activeTab) ?? tabs[0];

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    else return;

    event.preventDefault();
    const nextTab = tabs[nextIndex];
    setActiveTab(nextTab.id);
    window.requestAnimationFrame(() => {
      document.getElementById(`ai-tab-${nextTab.id}`)?.focus();
    });
  };

  const renderActiveTab = () => {
    switch (activeTab) {
      case 'overview':
        return <OverviewTab result={result} />;
      case 'hypotheses':
        return <HypothesesTab result={result} />;
      case 'evidence':
        return <EvidenceTab result={result} />;
      case 'root-cause':
        return <RootCauseTab result={result} />;
      case 'causal-chain':
        return <CausalChainTab result={result} />;
      case 'recommendations':
        return <RecommendationsTab result={result} />;
      case 'evidence-gaps':
        return <EvidenceGapsTab result={result} />;
      case 'report':
        return <ReportTab result={result} markdown={pkg.report_markdown} />;
    }
  };

  return (
    <div className="space-y-5" data-testid="investigation-results">
      {/* Result header + workflow status */}
      <section className="card-surface overflow-hidden">
        <div
          className={cn(
            'h-1.5 w-full',
            result.status === 'COMPLETED'
              ? 'bg-[#0038FF]'
              : result.status === 'FAILED'
                ? 'bg-[#DC2626]'
                : result.status === 'EARLY_EXIT'
                  ? 'bg-[#6366F1]'
                  : 'bg-[#D97706]',
          )}
          aria-hidden="true"
        />
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="eyebrow text-[#0038FF]">Investigation Package · Team B Orchestrator</p>
              <h2 className="font-display mt-1.5 max-w-4xl text-lg font-bold leading-snug text-[#0D121F] sm:text-xl">
                {result.incident_summary}
              </h2>
            </div>
            <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
              <span
                className={cn(
                  'font-mono-tabular inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide',
                  runMeta.mode === 'demo'
                    ? 'border-[#C7D7FE] bg-[#EBF0FF] text-[#0038FF]'
                    : 'border-[#CBD5E1] bg-[#F1F5F9] text-[#334155]',
                )}
              >
                {runMeta.mode === 'demo' ? 'One-click demo' : 'Custom signal'}
              </span>
              <button
                type="button"
                onClick={onNewInvestigation}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#0D121F] transition-colors hover:border-[#0038FF] hover:text-[#0038FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0038FF]/30 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                New investigation
              </button>
            </div>
          </div>

          <div
            className={cn('mt-4 flex items-start gap-3 rounded-2xl border p-4', statusMeta.panelClass)}
            data-testid="investigation-status-panel"
          >
            <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', statusMeta.iconWrapClass)}>
              <StatusIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <InvestigationStatusBadge status={result.status} size="lg" />
                <DiagnosisStatusBadge status={rca.diagnosis_status} />
              </div>
              <p className="mt-2 text-[12.5px] font-bold text-[#0D121F]">{statusMeta.description}</p>
              {outcomeNote && (
                <p className="mt-1 text-[11.5px] leading-relaxed text-[#475569]">{outcomeNote}</p>
              )}
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetaRow label="Investigation ID">
              <IdChip tone="blue">{result.investigation_id}</IdChip>
            </MetaRow>
            <MetaRow label="Signal ID">
              <IdChip>{result.signal_id}</IdChip>
            </MetaRow>
            <MetaRow label="Run source">
              <span className="text-[11.5px] font-medium text-[#0D121F]">{runMeta.label}</span>
              <span className="font-mono-tabular mt-0.5 block text-[10px] text-[#64748B]">
                submitted {formatTimestamp(runMeta.submittedAt)}
              </span>
            </MetaRow>
            <MetaRow label="Affected services">
              {result.affected_services.length > 0 ? (
                <span className="flex flex-wrap gap-1.5">
                  {result.affected_services.map((service) => (
                    <IdChip key={service}>{service}</IdChip>
                  ))}
                </span>
              ) : (
                <span className="text-[#64748B]">None listed</span>
              )}
            </MetaRow>
            <MetaRow label="Signal">
              <span className="flex flex-wrap items-center gap-1.5">
                <IdChip>{result.triage.signal_type}</IdChip>
                <span className="text-[#94A3B8]">→</span>
                <IdChip>{result.triage.affected_service}</IdChip>
                <SeverityPill severity={result.triage.severity} />
              </span>
            </MetaRow>
            <MetaRow label="Incident classification">
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono-tabular rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[10.5px] font-bold text-[#334155]">
                  {result.incident_classification}
                </span>
                <span className="text-[10.5px] text-[#64748B]">triage at</span>
                <span className="font-mono-tabular text-[10.5px] text-[#475569]">
                  {formatTimestamp(result.triage.timestamp, { compact: true })}
                </span>
              </span>
            </MetaRow>
            <MetaRow label="Started → completed (UTC)">
              <span className="font-mono-tabular text-[10.5px] leading-relaxed">
                {formatTimestamp(result.started_at)}
                <br />
                {formatTimestamp(result.completed_at)}
              </span>
            </MetaRow>
            <MetaRow label="Workflow latency">
              <span className="font-mono-tabular text-[11.5px] font-semibold">
                {formatNumber(result.total_latency_ms)} ms
              </span>
              <span className="font-mono-tabular mt-0.5 block text-[10px] text-[#64748B]">
                schema {result.schema_version} · workflow {result.workflow_version} · prompt {result.prompt_version}
              </span>
            </MetaRow>
          </dl>
        </div>
      </section>

      {/* Three separate qualitative badges — never merged or shown as percentages */}
      <section
        className="grid grid-cols-1 gap-4 lg:grid-cols-3"
        aria-label="Three separate qualitative indicators"
        data-testid="qualitative-badge-cards"
      >
        <div className="card-surface relative overflow-hidden p-5" data-testid="badge-card-classification-confidence">
          <span className="absolute inset-x-0 top-0 h-[3px] bg-[#0038FF]" aria-hidden="true" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#64748B]">
                Classification confidence
              </p>
              <p className="mt-2">
                <QualitativeBadge level={result.incident_classification_confidence} size="lg" />
              </p>
            </div>
            <span className="font-mono-tabular rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-bold text-[#334155]">
              {result.incident_classification}
            </span>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-[#64748B]">
            Confidence that the signal was classified correctly by triage. Qualitative level only — not a probability
            or percentage.
          </p>
        </div>

        <div className="card-surface relative overflow-hidden p-5" data-testid="badge-card-diagnosis-evidence-strength">
          <span className="absolute inset-x-0 top-0 h-[3px] bg-[#7C3AED]" aria-hidden="true" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#64748B]">
                Diagnosis evidence strength
              </p>
              <p className="mt-2">
                <QualitativeBadge level={result.diagnosis_evidence_strength} size="lg" />
              </p>
            </div>
            <DiagnosisStatusBadge status={rca.diagnosis_status} />
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-[#64748B]">
            Strength of validated evidence behind the diagnosis. Qualitative level only — not a probability, and kept
            separate from classification confidence and recommendation risk.
          </p>
        </div>

        <div className="card-surface relative overflow-hidden p-5" data-testid="badge-card-recommendation-risk">
          <span className="absolute inset-x-0 top-0 h-[3px] bg-[#D97706]" aria-hidden="true" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#64748B]">
                Recommendation risk
              </p>
              <p className="mt-2">
                {topRisk ? (
                  <QualitativeBadge level={topRisk} tone="risk" size="lg" />
                ) : (
                  <span className="text-[12px] font-semibold text-[#64748B]">Not applicable</span>
                )}
              </p>
            </div>
            <span className="font-mono-tabular rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-bold text-[#334155]">
              {result.recommendations.length} advisory
            </span>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-[#64748B]">
            {topRisk
              ? `Highest risk level among ${result.recommendations.length} advisory recommendation(s) if a human acted on them. Qualitative level only — not a probability, and never merged with the other indicators.`
              : 'No advisory recommendations were generated, so no recommendation risk applies to this run.'}
          </p>
        </div>
      </section>

      {/* Tabbed investigation detail */}
      <section className="card-surface overflow-hidden">
        <div className="border-b border-[#E2E8F0] px-2 pt-1 sm:px-4">
          <div
            role="tablist"
            aria-label="Investigation result sections"
            className="flex gap-0.5 overflow-x-auto"
          >
            {tabs.map((tab, index) => {
              const active = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  id={`ai-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`ai-tabpanel-${tab.id}`}
                  tabIndex={active ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-[11.5px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0038FF]/35 cursor-pointer',
                    active
                      ? 'border-[#0038FF] text-[#0038FF]'
                      : 'border-transparent text-[#64748B] hover:border-[#CBD5E1] hover:text-[#0D121F]',
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={cn(
                        'font-mono-tabular inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[9.5px] font-bold',
                        active ? 'bg-[#EBF0FF] text-[#0038FF]' : 'bg-[#F1F5F9] text-[#64748B]',
                        tab.id === 'evidence-gaps' &&
                          tab.count > 0 &&
                          result.evidence_gaps.some((gap) => gap.is_critical) &&
                          'bg-[#FEF2F2] text-[#B91C1C]',
                      )}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div
          id={`ai-tabpanel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`ai-tab-${activeTab}`}
          tabIndex={0}
          className="p-4 focus:outline-none sm:p-5"
          data-testid={`tabpanel-${activeTabDefinition.id}`}
        >
          {renderActiveTab()}
        </div>
      </section>

      <AuditTrace result={result} />

      <p className="text-center text-[10.5px] leading-relaxed text-[#64748B]">
        Rendered from the unmodified <span className="font-mono-tabular">InvestigationPackage</span> returned by the
        read-only API. Timestamps are UTC. Nothing on this screen executes remediation or records an approval.
      </p>
    </div>
  );
}
