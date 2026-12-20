import { AlertTriangle, CheckCircle2, CircleSlash, FlaskConical } from 'lucide-react';
import type {
  CitationCheck,
  EvidenceItem,
  Hypothesis,
  HypothesisEvaluation,
  InvestigationResult,
} from '../../../../types/agent';
import { cn } from '../../../../utils/format';
import { EmptyState } from '../../../ui/Primitives';
import {
  BulletList,
  formatNumber,
  IdChip,
  QualitativeBadge,
  snippet,
  sourceTypeLabel,
} from '../ui';

function hypothesesEmptyDescription(result: InvestigationResult): string {
  if (result.status === 'EARLY_EXIT') {
    return 'Triage exited early, so Team B did not plan evidence collection, evaluate hypotheses, or perform root-cause analysis.';
  }
  if (result.status === 'FAILED') {
    return 'The investigation failed before Team B could generate hypotheses. No hypotheses are shown or inferred by the UI.';
  }
  if (result.status === 'CANCELLED') {
    return 'The investigation was cancelled before hypotheses were generated.';
  }
  if (result.evidence_collected.length === 0) {
    return 'No validated evidence was available, so Team B did not generate root-cause hypotheses. Review the Evidence Gaps tab for missing sources.';
  }
  return 'Team B returned no root-cause hypotheses for this investigation. Review Evidence Gaps, the diagnosis status, and Audit and Trace for details.';
}

function CitationCard({ check, evidence }: { check: CitationCheck; evidence: EvidenceItem | undefined }) {
  const isSupporting = check.stance === 'supporting';
  const fullyValid =
    check.exists_in_store && check.is_valid_evidence && check.alignment_passed && !check.polarity_conflict;
  return (
    <div
      className={cn(
        'rounded-xl border p-3',
        isSupporting ? 'border-[#A7F3D0] bg-[#F6FEFB]' : 'border-[#FECACA] bg-[#FFF8F8]',
      )}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <IdChip tone={isSupporting ? 'green' : 'red'}>{check.evidence_id}</IdChip>
        <span
          className={cn(
            'font-mono-tabular rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide',
            isSupporting
              ? 'border-[#A7F3D0] bg-white text-[#047857]'
              : 'border-[#FECACA] bg-white text-[#B91C1C]',
          )}
        >
          {check.stance}
        </span>
        {fullyValid ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#047857]">
            <CheckCircle2 className="h-3 w-3" /> passed validation
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#B91C1C]">
            <AlertTriangle className="h-3 w-3" /> did not pass all checks
          </span>
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {[
          { label: 'exists', ok: check.exists_in_store },
          { label: 'valid evidence', ok: check.is_valid_evidence },
          { label: 'aligned', ok: check.alignment_passed },
          { label: 'no polarity conflict', ok: !check.polarity_conflict },
        ].map((item) => (
          <span
            key={item.label}
            className={cn(
              'font-mono-tabular rounded border px-1.5 py-0.5 text-[9px] font-semibold',
              item.ok
                ? 'border-[#CBD5E1] bg-white text-[#475569]'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
            )}
          >
            {item.ok ? '✓' : '✕'} {item.label}
          </span>
        ))}
        <span className="font-mono-tabular rounded border border-[#CBD5E1] bg-white px-1.5 py-0.5 text-[9px] font-semibold text-[#475569]">
          overlap {formatNumber(check.overlap_score, 3)}
        </span>
      </div>

      {evidence ? (
        <p className="mt-2 break-words text-[11px] leading-relaxed text-[#475569]">
          <span className="font-semibold text-[#334155]">{sourceTypeLabel(evidence.source_type)}:</span>{' '}
          “{snippet(evidence.redacted_content, 170)}”
        </p>
      ) : (
        <p className="mt-2 text-[11px] italic text-[#64748B]">
          No matching item exists in <span className="font-mono-tabular">evidence_collected</span>.
        </p>
      )}

      {check.note && (
        <p className="mt-1.5 break-words text-[10.5px] leading-relaxed text-[#64748B]">{check.note}</p>
      )}
    </div>
  );
}

function HypothesisCard({
  hypothesis,
  evaluation,
  result,
  evidenceById,
}: {
  hypothesis: Hypothesis;
  evaluation: HypothesisEvaluation | undefined;
  result: InvestigationResult;
  evidenceById: Map<string, EvidenceItem>;
}) {
  const rca = result.root_cause_analysis;
  const isSelected = rca.selected_hypothesis_id === hypothesis.hypothesis_id;
  const rawSupport = hypothesis.supporting_evidence_ids;
  const rawContradict = hypothesis.contradicting_evidence_ids;
  const citationChecks = evaluation?.citation_checks ?? [];

  return (
    <article
      className={cn(
        'card-surface overflow-hidden',
        isSelected ? 'ring-1 ring-[#0038FF]/25' : '',
      )}
      data-testid={`hypothesis-card-${hypothesis.hypothesis_id}`}
    >
      <div className={cn('h-1.5 w-full', isSelected ? 'bg-[#0038FF]' : 'bg-[#CBD5E1]')} aria-hidden="true" />
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {evaluation ? (
              <span className="font-mono-tabular inline-flex items-center rounded-lg bg-[#0A0F24] px-2.5 py-1 text-[11px] font-bold text-white">
                Rank #{evaluation.rank}
              </span>
            ) : (
              <span className="font-mono-tabular inline-flex items-center rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-bold text-[#475569]">
                Unranked
              </span>
            )}
            <IdChip tone="blue">{hypothesis.hypothesis_id}</IdChip>
            {isSelected && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-bold text-[#047857]">
                <CheckCircle2 className="h-3 w-3" /> Selected for diagnosis
              </span>
            )}
            {evaluation && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold',
                  evaluation.eligible_for_selection
                    ? 'border-[#C7D7FE] bg-[#EBF0FF] text-[#0038FF]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]',
                )}
              >
                {evaluation.eligible_for_selection ? 'Eligible for selection' : 'Not eligible for selection'}
              </span>
            )}
            {hypothesis.temporal_correlation_only_risk && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 text-[10px] font-bold text-[#B45309]">
                <AlertTriangle className="h-3 w-3" /> Temporal correlation risk
              </span>
            )}
            {evaluation && evaluation.stale_evidence_ids.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-0.5 text-[10px] font-bold text-[#B45309]">
                Stale supporting evidence
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5">
              <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                Evidence strength
              </span>
              {evaluation ? (
                <QualitativeBadge level={evaluation.evidence_strength} size="sm" />
              ) : (
                <span className="text-[11px] text-[#64748B]">Not evaluated</span>
              )}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                Mechanism plausibility
              </span>
              <QualitativeBadge level={hypothesis.mechanism_plausibility} size="sm" />
            </span>
          </div>
        </div>

        <h3 className="font-display mt-3 text-[15px] font-bold leading-snug text-[#0D121F]">
          {hypothesis.description}
        </h3>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
            Affected component
          </span>
          <IdChip>{hypothesis.affected_component}</IdChip>
        </div>

        <div className="mt-3 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-3.5 py-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
            Proposed technical mechanism
          </p>
          <p className="mt-1 break-words text-[12.5px] leading-relaxed text-[#334155]">
            {hypothesis.proposed_technical_mechanism || 'No mechanism recorded.'}
          </p>
        </div>

        {evaluation && (
          <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: 'Valid supporting', value: `${evaluation.valid_supporting_ids.length}` },
              { label: 'Valid contradicting', value: `${evaluation.valid_contradicting_ids.length}` },
              { label: 'Independent source types', value: `${evaluation.independent_source_types.length}` },
              { label: 'Stale supporting IDs', value: `${evaluation.stale_evidence_ids.length}` },
            ].map((tile) => (
              <div key={tile.label} className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2">
                <dt className="text-[9px] font-bold uppercase tracking-[0.08em] text-[#64748B]">{tile.label}</dt>
                <dd className="font-mono-tabular mt-0.5 text-[15px] font-bold text-[#0D121F]">{tile.value}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display text-[13px] font-bold text-[#0D121F]">Citation validation</h4>
            {evaluation && (
              <span className="text-[10px] text-[#64748B]">
                Heuristic grounding checks from Team B — citations are never taken on trust.
              </span>
            )}
          </div>

          {!evaluation && (
            <p className="mt-2 flex items-start gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[11px] leading-relaxed text-[#78350F]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]" />
              No evaluation record was returned for this hypothesis. The citations below are Team B’s raw
              hypothesis-proposed IDs and have not been validated in this result.
            </p>
          )}

          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] px-3 py-2">
              <p className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                Hypothesis-proposed supporting IDs
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {rawSupport.length > 0 ? (
                  rawSupport.map((id) => (
                    <IdChip key={id} tone={evaluation?.valid_supporting_ids.includes(id) ? 'green' : 'default'}>
                      {id}
                    </IdChip>
                  ))
                ) : (
                  <span className="text-[11px] italic text-[#64748B]">None cited</span>
                )}
              </div>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] px-3 py-2">
              <p className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                Hypothesis-proposed contradicting IDs
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {rawContradict.length > 0 ? (
                  rawContradict.map((id) => (
                    <IdChip key={id} tone={evaluation?.valid_contradicting_ids.includes(id) ? 'red' : 'default'}>
                      {id}
                    </IdChip>
                  ))
                ) : (
                  <span className="text-[11px] italic text-[#64748B]">None cited</span>
                )}
              </div>
            </div>
          </div>

          {evaluation && (evaluation.invalid_cited_ids.length > 0 || evaluation.unsupported_citation_ids.length > 0) && (
            <div className="mt-2.5 space-y-2">
              {evaluation.invalid_cited_ids.length > 0 && (
                <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#B91C1C]">
                    Invalid / rejected citations
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {evaluation.invalid_cited_ids.map((id) => (
                      <IdChip key={id} tone="red">{id}</IdChip>
                    ))}
                  </div>
                </div>
              )}
              {evaluation.unsupported_citation_ids.length > 0 && (
                <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#B45309]">
                    Unaligned / unsupported citations
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {evaluation.unsupported_citation_ids.map((id) => (
                      <IdChip key={id} tone="amber">{id}</IdChip>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {evaluation && citationChecks.length > 0 ? (
            <div className="mt-3 space-y-2">
              {citationChecks.map((check) => (
                <div key={`${check.evidence_id}-${check.stance}`}>
                  <CitationCard check={check} evidence={evidenceById.get(check.evidence_id)} />
                </div>
              ))}
            </div>
          ) : evaluation ? (
            <p className="mt-3 rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-[11.5px] text-[#64748B]">
              No citation checks were recorded for this hypothesis.
            </p>
          ) : null}

          {evaluation && evaluation.independent_source_types.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                Independent valid source types
              </span>
              {evaluation.independent_source_types.map((type) => (
                <span
                  key={type}
                  className="font-mono-tabular rounded-md border border-[#E2E8F0] bg-white px-1.5 py-0.5 text-[10px] text-[#334155]"
                >
                  {sourceTypeLabel(type)}
                </span>
              ))}
            </div>
          )}
        </div>

        {evaluation && (
          <div className="mt-5 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-3.5 py-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
              Evaluation rationale
            </p>
            <p className="mt-1 break-words text-[12px] leading-relaxed text-[#334155]">
              {evaluation.strength_explanation || 'No rationale recorded.'}
            </p>
          </div>
        )}

        {evaluation && (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#047857]">Positive factors</p>
              <div className="mt-2">
                <BulletList items={evaluation.positive_factors} emptyText="None recorded." markerColor="#059669" />
              </div>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#B45309]">Limiting factors</p>
              <div className="mt-2">
                <BulletList items={evaluation.limiting_factors} emptyText="None recorded." markerColor="#D97706" />
              </div>
            </div>
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#EEF2F7] pt-4 md:grid-cols-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
              Expected observations
            </p>
            <div className="mt-2">
              <BulletList items={hypothesis.expected_observations} markerColor="#0038FF" />
            </div>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#B45309]">
              Missing evidence
            </p>
            <div className="mt-2">
              <BulletList items={hypothesis.missing_evidence} markerColor="#D97706" />
            </div>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
              Alternative explanations
            </p>
            <div className="mt-2">
              <BulletList items={hypothesis.alternative_explanations} markerColor="#7C3AED" />
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

export function HypothesesTab({ result }: { result: InvestigationResult }) {
  const evidenceById = new Map(result.evidence_collected.map((item) => [item.evidence_id, item]));
  const evalById = new Map(result.hypothesis_evaluations.map((item) => [item.hypothesis_id, item]));

  const ordered = result.hypotheses
    .map((hypothesis, originalIndex) => ({
      hypothesis,
      evaluation: evalById.get(hypothesis.hypothesis_id),
      originalIndex,
    }))
    .sort((a, b) => {
      const rankA = a.evaluation?.rank ?? Number.POSITIVE_INFINITY;
      const rankB = b.evaluation?.rank ?? Number.POSITIVE_INFINITY;
      if (rankA !== rankB) return rankA - rankB;
      return a.originalIndex - b.originalIndex;
    });

  if (ordered.length === 0) {
    return (
      <div data-testid="tab-hypotheses">
        <EmptyState
          title="No hypotheses generated"
          description={hypothesesEmptyDescription(result)}
        />
        {result.hypothesis_evaluations.length > 0 && (
          <p className="mt-3 flex items-center justify-center gap-2 text-[11.5px] text-[#64748B]">
            <FlaskConical className="h-3.5 w-3.5" />
            {result.hypothesis_evaluations.length} evaluation record(s) were returned without matching hypothesis
            details.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="tab-hypotheses">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
        <p className="text-[11.5px] leading-relaxed text-[#475569]">
          Ordered by Team B’s deterministic evaluation rank. Evidence strength is qualitative and shown per hypothesis
          — it is not a probability.
        </p>
        <span className="font-mono-tabular inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[10px] font-semibold text-[#475569]">
          {result.hypotheses.length} hypotheses · {result.hypothesis_evaluations.length} evaluated
        </span>
      </div>

      {ordered.length === 0 ? (
        <EmptyState title="No hypotheses generated" description={hypothesesEmptyDescription(result)} />
      ) : (
        ordered.map(({ hypothesis, evaluation }) => (
          <HypothesisCard
            key={hypothesis.hypothesis_id}
            hypothesis={hypothesis}
            evaluation={evaluation}
            result={result}
            evidenceById={evidenceById}
          />
        ))
      )}

      {ordered.length > 0 && result.hypotheses.length > result.hypothesis_evaluations.length && (
        <p className="flex items-center gap-2 text-[11px] text-[#64748B]">
          <CircleSlash className="h-3.5 w-3.5" />
          {result.hypotheses.length - result.hypothesis_evaluations.length} hypothesis(es) have no evaluation record
          and are shown unranked.
        </p>
      )}
    </div>
  );
}
