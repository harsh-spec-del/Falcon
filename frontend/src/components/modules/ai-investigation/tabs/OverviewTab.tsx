import type { ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Lightbulb,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { InvestigationResult } from '../../../../types/agent';
import { cn } from '../../../../utils/format';
import {
  BulletList,
  DiagnosisStatusBadge,
  formatEnumLabel,
  formatTimestamp,
  IdChip,
  MetaRow,
  QualitativeBadge,
  SeverityPill,
  SubHeading,
  stringifyJson,
  INVESTIGATION_STATUS_META,
} from '../ui';

function StatTile({
  label,
  value,
  sublabel,
  accent,
  icon,
}: {
  label: string;
  value: string;
  sublabel: string;
  accent: string;
  icon: ReactNode;
}) {
  return (
    <div className="card-surface relative overflow-hidden p-4">
      <span className="absolute inset-x-0 top-0 h-[3px]" style={{ backgroundColor: accent }} aria-hidden="true" />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">{label}</p>
          <p className="font-display tabular-nums mt-1.5 text-2xl font-bold leading-none text-[#0D121F]">{value}</p>
          <p className="mt-1.5 text-[11px] leading-snug text-[#64748B]">{sublabel}</p>
        </div>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
          {icon}
        </span>
      </div>
    </div>
  );
}

function formatAttributeValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return stringifyJson(value);
}

export function OverviewTab({ result }: { result: InvestigationResult }) {
  const triage = result.triage;
  const rca = result.root_cause_analysis;
  const safety = result.safety;
  const validCount = result.evidence_validation
    ? result.evidence_validation.valid_unique_count
    : result.evidence_collected.filter((item) => item.is_valid).length;
  const criticalGaps = result.evidence_gaps.filter((gap) => gap.is_critical).length;
  const attributeEntries = Object.entries(triage.relevant_attributes ?? {});
  const selectedHypothesis = result.hypotheses.find((hyp) => hyp.hypothesis_id === rca.selected_hypothesis_id) ?? null;
  const statusMeta = INVESTIGATION_STATUS_META[result.status];

  const safetyPosture: Array<{
    label: string;
    actual: boolean;
    expectedForSafePosture: boolean;
  }> = [
    { label: 'Read-only tools only', actual: safety.read_only_tools_only, expectedForSafePosture: true },
    { label: 'Autonomous remediation executed', actual: safety.autonomous_remediation_executed, expectedForSafePosture: false },
    { label: 'Auto-approved recommendations', actual: safety.auto_approved_recommendations, expectedForSafePosture: false },
    { label: 'Human review required', actual: safety.human_review_required, expectedForSafePosture: true },
    { label: 'External content treated as untrusted', actual: safety.external_content_treated_as_untrusted, expectedForSafePosture: true },
  ];

  return (
    <div className="space-y-5" data-testid="tab-overview">
      {result.status !== 'COMPLETED' && (
        <div
          className={cn(
            'flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-[12px] leading-relaxed',
            statusMeta.panelClass,
          )}
        >
          {result.status === 'FAILED' || result.status === 'CANCELLED' ? (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
          )}
          <p className="min-w-0 text-[#334155]">
            <span className="font-mono-tabular font-bold">{statusMeta.label}:</span> {statusMeta.description} This
            screen shows only the data Team B returned for this run.
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="Evidence items"
          value={`${validCount}/${result.evidence_collected.length}`}
          sublabel="valid unique / collected"
          accent="#0038FF"
          icon={<Database className="h-4 w-4" />}
        />
        <StatTile
          label="Evidence gaps"
          value={`${result.evidence_gaps.length}`}
          sublabel={`${criticalGaps} marked critical`}
          accent={criticalGaps > 0 ? '#DC2626' : '#D97706'}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <StatTile
          label="Hypotheses"
          value={`${result.hypotheses.length}`}
          sublabel={rca.selected_hypothesis_id ? `Selected: ${rca.selected_hypothesis_id}` : 'No hypothesis selected'}
          accent="#7C3AED"
          icon={<Lightbulb className="h-4 w-4" />}
        />
        <StatTile
          label="Recommendations"
          value={`${result.recommendations.length}`}
          sublabel="Advisory only · human approval"
          accent="#0A0F24"
          icon={<ShieldAlert className="h-4 w-4" />}
        />
      </div>

      {result.partial_errors.length > 0 && (
        <section className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4" role="alert">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
            <div className="min-w-0">
              <h3 className="text-[12.5px] font-bold text-[#78350F]">
                Partial errors reported by Team B ({result.partial_errors.length})
              </h3>
              <BulletList items={result.partial_errors} markerColor="#D97706" className="mt-1.5 text-[#78350F]" />
            </div>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <section className="card-surface p-5 xl:col-span-7">
          <SubHeading
            right={
              <span className="font-mono-tabular rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[10px] font-semibold text-[#475569]">
                {triage.triage_mode}
              </span>
            }
          >
            Signal &amp; Triage
          </SubHeading>

          <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
            <MetaRow label="Signal type">
              <IdChip tone="blue">{triage.signal_type}</IdChip>
            </MetaRow>
            <MetaRow label="Affected service">
              <IdChip>{triage.affected_service}</IdChip>
            </MetaRow>
            <MetaRow label="Severity">
              <SeverityPill severity={triage.severity} />
            </MetaRow>
            <MetaRow label="Signal timestamp">
              <span className="font-mono-tabular text-[11.5px]">{formatTimestamp(triage.timestamp)}</span>
            </MetaRow>
            <MetaRow label="Triage classification">
              <span className="font-mono-tabular inline-flex rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[10.5px] font-bold text-[#334155]">
                {triage.classification}
              </span>
            </MetaRow>
            <MetaRow label="Classification confidence">
              <QualitativeBadge level={triage.classification_confidence} size="sm" />
            </MetaRow>
            <MetaRow label="Sufficient information">
              <span className="font-mono-tabular text-[11.5px] font-semibold">
                {triage.sufficient_information ? 'true' : 'false'}
              </span>
            </MetaRow>
            <MetaRow label="Duplicate signal">
              <span className="font-mono-tabular text-[11.5px] font-semibold">
                {triage.is_duplicate_signal ? 'true' : 'false'}
              </span>
            </MetaRow>
            <MetaRow label="Early exit">
              <span className="font-mono-tabular text-[11.5px] font-semibold">
                {triage.early_exit ? 'true' : 'false'}
              </span>
            </MetaRow>
            <MetaRow label="Missing signal fields">
              {triage.missing_signal_fields.length > 0 ? (
                <span className="flex flex-wrap gap-1.5">
                  {triage.missing_signal_fields.map((field) => (
                    <IdChip key={field} tone="amber">{field}</IdChip>
                  ))}
                </span>
              ) : (
                <span className="text-[#64748B]">None</span>
              )}
            </MetaRow>
          </dl>

          {triage.early_exit && triage.early_exit_reason && (
            <div className="mt-4 rounded-xl border border-[#C7D2FE] bg-[#F5F7FF] px-3.5 py-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#3730A3]">Early-exit reason</p>
              <p className="mt-1 text-[12px] leading-relaxed text-[#1E1B4B]">{triage.early_exit_reason}</p>
            </div>
          )}

          <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-3.5 py-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
              Classification rationale
            </p>
            <p className="mt-1 break-words text-[12px] leading-relaxed text-[#334155]">
              {triage.classification_rationale || 'No rationale recorded.'}
            </p>
          </div>

          <div className="mt-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
              Relevant attributes
            </p>
            {attributeEntries.length === 0 ? (
              <p className="mt-1.5 text-[11.5px] italic text-[#64748B]">No relevant attributes recorded.</p>
            ) : (
              <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {attributeEntries.map(([key, value]) => (
                  <div key={key} className="min-w-0 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2">
                    <dt className="font-mono-tabular break-all text-[10px] font-semibold text-[#64748B]">{key}</dt>
                    <dd className="font-mono-tabular mt-0.5 break-words text-[11.5px] font-semibold text-[#0D121F]">
                      {formatAttributeValue(value)}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </section>

        <div className="space-y-5 xl:col-span-5">
          <section className="card-surface p-5">
            <SubHeading
              right={<DiagnosisStatusBadge status={rca.diagnosis_status} />}
            >
              Diagnosis Snapshot
            </SubHeading>

            {rca.diagnosis_status !== 'ROOT_CAUSE_IDENTIFIED' && (
              <p className="mt-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2.5 text-[11.5px] leading-relaxed text-[#78350F]">
                Team B did not confirm a root cause for this run. The recorded diagnosis status is{' '}
                <span className="font-mono-tabular font-bold">{rca.diagnosis_status}</span>; explanation below is not a
                confirmed conclusion.
              </p>
            )}

            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3.5">
              <MetaRow label="Selected hypothesis">
                {rca.selected_hypothesis_id ? (
                  <IdChip tone="blue">{rca.selected_hypothesis_id}</IdChip>
                ) : (
                  <span className="text-[#64748B]">None</span>
                )}
              </MetaRow>
              <MetaRow label="Diagnosis evidence strength">
                <QualitativeBadge level={rca.diagnosis_evidence_strength} size="sm" />
              </MetaRow>
              <MetaRow label="Synthesis mode">
                <span className="font-mono-tabular text-[11px] font-semibold text-[#334155]">{rca.synthesis_mode}</span>
              </MetaRow>
              <MetaRow label="Causal chain steps">
                <span className="font-mono-tabular text-[11.5px] font-semibold">{rca.causal_chain.length}</span>
              </MetaRow>
            </dl>

            <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-3.5 py-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
                Root-cause explanation
              </p>
              <p className="mt-1 break-words text-[12px] leading-relaxed text-[#334155]">
                {rca.root_cause_explanation || 'No explanation recorded.'}
              </p>
              {selectedHypothesis && (
                <p className="mt-2 break-words text-[11px] leading-relaxed text-[#64748B]">
                  <span className="font-semibold text-[#475569]">{selectedHypothesis.hypothesis_id}:</span>{' '}
                  {selectedHypothesis.description}
                </p>
              )}
            </div>
          </section>

          <section className="card-surface p-5">
            <SubHeading>Safety Posture</SubHeading>
            <p className="mt-1 text-[11px] leading-relaxed text-[#64748B]">
              Recorded by Team B for this run. Values are shown as returned.
            </p>
            <ul className="mt-3 space-y-2">
              {safetyPosture.map((row) => {
                const matches = row.actual === row.expectedForSafePosture;
                return (
                  <li key={row.label} className="flex items-start justify-between gap-3">
                    <span className="text-[11.5px] leading-snug text-[#334155]">{row.label}</span>
                    <span
                      className={cn(
                        'font-mono-tabular inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold',
                        matches
                          ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                          : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
                      )}
                    >
                      {matches ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                      {String(row.actual)}
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3.5 flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-3 py-2 text-[11px] leading-relaxed text-[#475569]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#047857]" />
              <span>Read-only investigation. No remediation, approval, or write actions are available.</span>
            </div>
          </section>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <section className="card-surface p-5 xl:col-span-7">
          <SubHeading>Risks &amp; Limitations</SubHeading>
          <div className="mt-3">
            <BulletList
              items={result.risks_and_limitations}
              emptyText="No additional risks or limitations were recorded by Team B."
              markerColor="#D97706"
            />
          </div>
        </section>

        <section className="card-surface p-5 xl:col-span-5">
          <SubHeading>Investigation Scope</SubHeading>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3.5">
            <MetaRow label="Workflow status">
              <span className="font-mono-tabular text-[11px] font-bold">{result.status}</span>
            </MetaRow>
            <MetaRow label="Incident classification">
              <span className="font-mono-tabular text-[11px] font-bold">{result.incident_classification}</span>
            </MetaRow>
            <MetaRow label="Planning">
              <span className="font-mono-tabular text-[11px]">
                {result.plan ? formatEnumLabel(result.plan.planning_mode) : 'No plan recorded'}
              </span>
            </MetaRow>
            <MetaRow label="Evidence validation">
              {result.evidence_validation
                ? `${result.evidence_validation.valid_unique_count} valid / ${result.evidence_validation.total_received} received`
                : 'Not run'}
            </MetaRow>
          </dl>
        </section>
      </div>
    </div>
  );
}
