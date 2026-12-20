import { AlertTriangle, CheckCircle2, FileWarning } from 'lucide-react';
import type { EvidenceGap, EvidenceGapReason, InvestigationResult } from '../../../../types/agent';
import { cn } from '../../../../utils/format';
import { EmptyState } from '../../../ui/Primitives';
import {
  BulletList,
  formatTimestamp,
  GAP_REASON_DESCRIPTIONS,
  IdChip,
  sourceTypeLabel,
  SubHeading,
} from '../ui';

const GAP_REASON_STYLES: Record<EvidenceGapReason, string> = {
  SOURCE_UNAVAILABLE: 'border-[#CBD5E1] bg-[#F1F5F9] text-[#475569]',
  TIMEOUT: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
  PERMISSION_DENIED: 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
  EMPTY_RESULT: 'border-[#C7D7FE] bg-[#EBF0FF] text-[#0038FF]',
  INVALID_RESPONSE: 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
  BUDGET_EXHAUSTED: 'border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]',
  CANCELLED: 'border-[#CBD5E1] bg-[#F8FAFC] text-[#475569]',
  GATEWAY_ERROR: 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
};

function gapsEmptyDescription(result: InvestigationResult): string {
  if (result.status === 'EARLY_EXIT') {
    return 'No evidence collection ran because triage exited early, and Team B recorded no evidence gaps for this run.';
  }
  if (result.status === 'FAILED') {
    return 'The investigation failed before evidence gaps could be recorded. Check partial errors and the Audit and Trace panel for details.';
  }
  if (result.status === 'CANCELLED') {
    return 'The investigation was cancelled before gaps could be recorded.';
  }
  return 'Team B recorded no evidence gaps: every planned read-only source returned usable results. This does not guarantee that all possible telemetry was observed — see Risks & Limitations.';
}

function GapCard({ gap }: { gap: EvidenceGap }) {
  const reasonDescription = GAP_REASON_DESCRIPTIONS[gap.reason];
  return (
    <article
      className={cn(
        'card-surface overflow-hidden',
        gap.is_critical ? 'ring-1 ring-[#FECACA]' : '',
      )}
      data-testid={`gap-card-${gap.gap_id}`}
    >
      <div className={cn('h-1.5 w-full', gap.is_critical ? 'bg-[#DC2626]' : 'bg-[#D97706]')} aria-hidden="true" />
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <IdChip>{gap.gap_id}</IdChip>
            <span
              className={cn(
                'font-mono-tabular inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-wide',
                GAP_REASON_STYLES[gap.reason] ?? GAP_REASON_STYLES.SOURCE_UNAVAILABLE,
              )}
            >
              {gap.reason}
            </span>
            <span
              className={cn(
                'font-mono-tabular inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wide',
                gap.is_critical
                  ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]',
              )}
            >
              {gap.is_critical ? 'critical gap' : 'non-critical'}
            </span>
          </div>
          <div className="text-right">
            <p className="text-[11.5px] font-semibold text-[#0D121F]">{gap.source_name}</p>
            <p className="font-mono-tabular mt-0.5 text-[10px] text-[#64748B]">
              {gap.source_type ? sourceTypeLabel(gap.source_type) : 'Unknown source type'}
            </p>
          </div>
        </div>

        <div className="mt-3.5 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-3.5 py-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">Gap detail</p>
          <p className="mt-1 break-words text-[12.5px] leading-relaxed text-[#0D121F]">
            {gap.detail || 'No detail recorded.'}
          </p>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[10.5px] text-[#64748B]">
          <span>
            <span className="font-bold uppercase tracking-[0.07em]">Meaning:</span> {reasonDescription}
          </span>
        </div>

        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 border-t border-[#EEF2F7] pt-3 text-[10.5px]">
          <div className="flex items-center gap-1.5">
            <dt className="font-bold uppercase tracking-[0.07em] text-[#64748B]">Operation ID</dt>
            <dd className="font-mono-tabular text-[#334155]">{gap.operation_id ?? 'None (not planned)'}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt className="font-bold uppercase tracking-[0.07em] text-[#64748B]">Recorded at</dt>
            <dd className="font-mono-tabular text-[#334155]">{formatTimestamp(gap.recorded_at)}</dd>
          </div>
        </dl>
      </div>
    </article>
  );
}

export function EvidenceGapsTab({ result }: { result: InvestigationResult }) {
  return (
    <div className="space-y-5" data-testid="tab-evidence-gaps">
      {result.evidence_gaps.length === 0 ? (
        <EmptyState title="No evidence gaps recorded" description={gapsEmptyDescription(result)} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11.5px] leading-relaxed text-[#475569]">
              Missing or unusable sources recorded by Team B. Critical gaps mean the missing evidence was important to
              the investigation.
            </p>
            <span className="font-mono-tabular rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-[10px] font-semibold text-[#B45309]">
              {result.evidence_gaps.length} gap(s) ·{' '}
              {result.evidence_gaps.filter((gap) => gap.is_critical).length} critical
            </span>
          </div>
          {result.evidence_gaps.map((gap) => (
            <GapCard key={gap.gap_id} gap={gap} />
          ))}
        </>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="card-surface p-5">
          <SubHeading>Risks &amp; Limitations</SubHeading>
          <div className="mt-3">
            <BulletList
              items={result.risks_and_limitations}
              emptyText="No risks or limitations were recorded by Team B."
              markerColor="#D97706"
            />
          </div>
        </section>

        <section
          className={cn(
            'card-surface p-5',
            result.partial_errors.length > 0 ? 'border-[#FECACA]' : '',
          )}
        >
          <SubHeading
            right={
              result.partial_errors.length > 0 ? (
                <span className="font-mono-tabular inline-flex items-center gap-1 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-0.5 text-[10px] font-bold text-[#B91C1C]">
                  <FileWarning className="h-3 w-3" /> {result.partial_errors.length} error(s)
                </span>
              ) : undefined
            }
          >
            Partial Errors
          </SubHeading>
          <div className="mt-3">
            {result.partial_errors.length === 0 ? (
              <p className="flex items-start gap-2 text-[12px] leading-relaxed text-[#475569]">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669]" />
                No partial errors were recorded by Team B for this investigation.
              </p>
            ) : (
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-3">
                <p className="flex items-start gap-2 text-[11.5px] leading-relaxed text-[#7F1D1D]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#DC2626]" />
                  The investigation completed with errors. Findings that depend on the affected stages or sources may
                  be incomplete.
                </p>
                <div className="mt-2">
                  <BulletList items={result.partial_errors} markerColor="#DC2626" className="text-[#7F1D1D]" />
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
