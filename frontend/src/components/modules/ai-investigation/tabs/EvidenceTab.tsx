import { AlertTriangle, CheckCircle2, Database, FlaskConical, XCircle } from 'lucide-react';
import type { EvidenceItem, InvestigationResult } from '../../../../types/agent';
import { cn } from '../../../../utils/format';
import { EmptyState } from '../../../ui/Primitives';
import {
  BulletList,
  formatTimestamp,
  FreshnessBadge,
  IdChip,
  MetaRow,
  sourceTypeLabel,
  stringifyJson,
  SubHeading,
} from '../ui';

function evidenceEmptyDescription(result: InvestigationResult): string {
  if (result.status === 'EARLY_EXIT') {
    return 'Triage exited early, so Team B did not plan or perform evidence collection for this signal.';
  }
  if (result.status === 'FAILED') {
    return 'The investigation failed before evidence could be collected. No evidence is fabricated or inferred by the UI.';
  }
  if (result.status === 'CANCELLED') {
    return 'The investigation was cancelled before evidence collection completed.';
  }
  if (result.evidence_gaps.length > 0) {
    const critical = result.evidence_gaps.filter((gap) => gap.is_critical).length;
    return `Team B returned no evidence items. ${result.evidence_gaps.length} evidence gap(s) were recorded (${critical} critical) — see the Evidence Gaps tab for each missing source and reason.`;
  }
  return 'Team B returned no evidence items for this investigation and recorded no gaps.';
}

function ValidationSummary({ result }: { result: InvestigationResult }) {
  const validation = result.evidence_validation;
  if (!validation) return null;
  const tiles = [
    { label: 'Total received', value: validation.total_received },
    { label: 'Valid unique', value: validation.valid_unique_count },
    { label: 'Duplicates', value: validation.duplicate_count },
    { label: 'Invalid', value: validation.invalid_count },
    { label: 'Stale', value: validation.stale_count },
    { label: 'Injection flagged', value: validation.injection_flagged_count },
    { label: 'Redacted items', value: validation.redacted_item_count },
  ];
  return (
    <section className="card-surface p-5" data-testid="evidence-validation-summary">
      <SubHeading
        right={
          <span className="font-mono-tabular inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[10px] font-semibold text-[#475569]">
            <Database className="h-3 w-3" />
            {validation.distinct_valid_source_types.length} independent valid source type(s)
          </span>
        }
      >
        Evidence Validation Summary
      </SubHeading>
      <p className="mt-1 text-[11px] leading-relaxed text-[#64748B]">
        Deterministic validation output from Team B. Only valid unique evidence is used for reasoning.
      </p>

      <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-3 py-2.5">
            <dt className="text-[9px] font-bold uppercase tracking-[0.08em] text-[#64748B]">{tile.label}</dt>
            <dd
              className={cn(
                'font-mono-tabular mt-1 text-lg font-bold',
                (tile.label === 'Invalid' || tile.label === 'Injection flagged') && tile.value > 0
                  ? 'text-[#B91C1C]'
                  : tile.label === 'Stale' && tile.value > 0
                    ? 'text-[#B45309]'
                    : 'text-[#0D121F]',
              )}
            >
              {tile.value}
            </dd>
          </div>
        ))}
      </dl>

      {validation.distinct_valid_source_types.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
            Distinct valid source types
          </span>
          {validation.distinct_valid_source_types.map((type) => (
            <span
              key={type}
              className="font-mono-tabular rounded-md border border-[#C7D7FE] bg-[#EBF0FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#0038FF]"
            >
              {sourceTypeLabel(type)}
            </span>
          ))}
        </div>
      )}

      {validation.issues.length > 0 && (
        <div className="mt-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#B45309]">
            Validation issues reported by Team B
          </p>
          <div className="mt-2">
            <BulletList items={validation.issues} markerColor="#D97706" className="text-[#78350F]" />
          </div>
        </div>
      )}
    </section>
  );
}

function EvidenceCard({ item }: { item: EvidenceItem }) {
  const structuredEntries = Object.entries(item.structured_observation ?? {});
  const redactionEntries = Object.entries(item.redaction_counts ?? {});
  const hasMinorFlags = item.is_duplicate || item.redaction_applied || item.injection_risk_detected;

  return (
    <article className="card-surface overflow-hidden" data-testid={`evidence-card-${item.evidence_id}`}>
      <div className={cn('h-1.5 w-full', item.is_valid ? 'bg-[#10B981]' : 'bg-[#DC2626]')} aria-hidden="true" />
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <IdChip tone="blue">{item.evidence_id}</IdChip>
            <span
              className={cn(
                'font-mono-tabular inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                item.is_valid
                  ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                  : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
              )}
            >
              {item.is_valid ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
              {item.is_valid ? 'valid' : 'invalid'}
            </span>
            <FreshnessBadge freshness={item.freshness} />
            <span className="font-mono-tabular rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-bold text-[#475569]">
              {item.completeness}
            </span>
            {hasMinorFlags && (
              <>
                {item.is_duplicate && <IdChip tone="amber">duplicate</IdChip>}
                {item.redaction_applied && <IdChip tone="amber">redacted</IdChip>}
                {item.injection_risk_detected && <IdChip tone="red">injection flagged</IdChip>}
              </>
            )}
          </div>
          <div className="text-right">
            <p className="text-[11.5px] font-semibold text-[#0D121F]">{sourceTypeLabel(item.source_type)}</p>
            <p className="font-mono-tabular mt-0.5 text-[10px] text-[#64748B]">{item.source_name}</p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-[#1E293B] bg-[#0A0F24] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-[#94A3B8]">
              Redacted content · untrusted external data
            </p>
            {item.redaction_applied && (
              <span className="font-mono-tabular rounded border border-[#475569] bg-[#1E293B] px-1.5 py-0.5 text-[9px] font-semibold text-[#FDE68A]">
                redaction applied
              </span>
            )}
          </div>
          <pre className="font-mono-tabular mt-2 whitespace-pre-wrap break-words text-[11.5px] leading-relaxed text-[#E2E8F0]">
            {item.redacted_content || '—'}
          </pre>
        </div>

        {(item.collection_errors.length > 0 ||
          item.validation_issues.length > 0 ||
          item.injection_flags.length > 0) && (
          <div className="mt-3 space-y-2">
            {item.injection_flags.length > 0 && (
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5">
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#B91C1C]">
                  <AlertTriangle className="h-3.5 w-3.5" /> Prompt-injection flags (evidence treated as untrusted)
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {item.injection_flags.map((flag) => (
                    <IdChip key={flag} tone="red">{flag}</IdChip>
                  ))}
                </div>
              </div>
            )}
            {item.validation_issues.length > 0 && (
              <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#B45309]">
                  Validation issues
                </p>
                <div className="mt-1.5">
                  <BulletList items={item.validation_issues} markerColor="#D97706" className="text-[#78350F]" />
                </div>
              </div>
            )}
            {item.collection_errors.length > 0 && (
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#B91C1C]">
                  Collection errors
                </p>
                <div className="mt-1.5">
                  <BulletList items={item.collection_errors} markerColor="#DC2626" className="text-[#7F1D1D]" />
                </div>
              </div>
            )}
          </div>
        )}

        {structuredEntries.length > 0 && (
          <div className="mt-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
              Structured observation
            </p>
            <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {structuredEntries.map(([key, value]) => (
                <div key={key} className="min-w-0 rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] px-3 py-2">
                  <dt className="font-mono-tabular break-all text-[10px] font-semibold text-[#64748B]">{key}</dt>
                  <dd className="font-mono-tabular mt-0.5 break-words text-[11.5px] font-semibold text-[#0D121F]">
                    {typeof value === 'object' && value !== null ? stringifyJson(value) : String(value)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3.5 border-t border-[#EEF2F7] pt-4 sm:grid-cols-2 lg:grid-cols-3">
          <MetaRow label="Service">
            <span className="font-mono-tabular text-[11.5px]">{item.service ?? '—'}</span>
          </MetaRow>
          <MetaRow label="Operation ID">
            <span className="font-mono-tabular text-[11.5px]">{item.operation_id}</span>
          </MetaRow>
          <MetaRow label="Retrieved at">
            <span className="font-mono-tabular text-[11px]">{formatTimestamp(item.retrieved_at)}</span>
          </MetaRow>
          <MetaRow label="Evidence window start">
            <span className="font-mono-tabular text-[11px]">{formatTimestamp(item.timestamp_start)}</span>
          </MetaRow>
          <MetaRow label="Evidence window end">
            <span className="font-mono-tabular text-[11px]">{formatTimestamp(item.timestamp_end)}</span>
          </MetaRow>
          <MetaRow label="Duplicate of">
            {item.duplicate_of_evidence_id ? (
              <IdChip tone="amber">{item.duplicate_of_evidence_id}</IdChip>
            ) : (
              <span className="text-[#64748B]">Not a duplicate</span>
            )}
          </MetaRow>
          <MetaRow label="Content hash (SHA-256)">
            <span className="font-mono-tabular block break-all text-[10.5px] leading-relaxed text-[#475569]">
              {item.content_hash}
            </span>
          </MetaRow>
          {redactionEntries.length > 0 && (
            <MetaRow label="Redaction counts">
              <span className="flex flex-wrap gap-1.5">
                {redactionEntries.map(([category, count]) => (
                  <IdChip key={category} tone="amber">
                    {category}: {count}
                  </IdChip>
                ))}
              </span>
            </MetaRow>
          )}
        </dl>

        <details className="group mt-4 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD]">
          <summary className="cursor-pointer list-none px-3.5 py-2.5 text-[11px] font-semibold text-[#475569] marker:hidden hover:text-[#0D121F]">
            <span className="inline-flex items-center gap-1.5">
              <span className="text-[#94A3B8] transition-transform group-open:rotate-90">▸</span>
              Query metadata
            </span>
          </summary>
          <pre className="font-mono-tabular overflow-x-auto border-t border-[#E2E8F0] bg-white px-3.5 py-3 text-[10.5px] leading-relaxed text-[#334155]">
            {stringifyJson(item.query_metadata)}
          </pre>
        </details>
      </div>
    </article>
  );
}

export function EvidenceTab({ result }: { result: InvestigationResult }) {
  return (
    <div className="space-y-5" data-testid="tab-evidence">
      <ValidationSummary result={result} />

      {result.evidence_collected.length === 0 ? (
        <EmptyState title="No evidence collected" description={evidenceEmptyDescription(result)} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-[11.5px] text-[#475569]">
              <FlaskConical className="h-3.5 w-3.5 text-[#0038FF]" />
              Evidence returned by Team B exactly as validated and redacted. In this iteration, records come from
              development fixtures only.
            </p>
            <span className="font-mono-tabular rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#475569]">
              {result.evidence_collected.length} item(s)
            </span>
          </div>
          {result.evidence_collected.map((item) => (
            <EvidenceCard key={item.evidence_id} item={item} />
          ))}
        </>
      )}

      {!result.evidence_validation && (
        <p className="text-[11px] italic text-[#64748B]">
          No evidence validation report was returned for this investigation.
        </p>
      )}
    </div>
  );
}
