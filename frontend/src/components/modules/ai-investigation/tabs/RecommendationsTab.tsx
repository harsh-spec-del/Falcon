import { Lock, ShieldAlert } from 'lucide-react';
import type {
  EvidenceItem,
  InvestigationResult,
  LowMedHigh,
  RemediationRecommendation,
} from '../../../../types/agent';
import { EmptyState } from '../../../ui/Primitives';
import {
  BulletList,
  IdChip,
  QualitativeBadge,
  snippet,
  sourceTypeLabel,
} from '../ui';

const RISK_ORDER: Record<LowMedHigh, number> = { LOW: 0, MEDIUM: 1, HIGH: 2 };

function highestRisk(recommendations: RemediationRecommendation[]): LowMedHigh | null {
  if (recommendations.length === 0) return null;
  return recommendations.reduce<LowMedHigh>((highest, rec) => {
    return RISK_ORDER[rec.risk_level] > RISK_ORDER[highest] ? rec.risk_level : highest;
  }, 'LOW');
}

function riskAccent(level: LowMedHigh): string {
  return level === 'HIGH' ? '#DC2626' : level === 'MEDIUM' ? '#D97706' : '#059669';
}

function recommendationsEmptyDescription(result: InvestigationResult): string {
  if (result.status === 'EARLY_EXIT') {
    return 'Triage exited early, so Team B did not generate advisory remediation recommendations.';
  }
  if (result.status === 'FAILED') {
    return 'The investigation failed before recommendations could be generated.';
  }
  if (result.status === 'CANCELLED') {
    return 'The investigation was cancelled before recommendations were generated.';
  }
  if (result.root_cause_analysis.diagnosis_status !== 'ROOT_CAUSE_IDENTIFIED') {
    return `No advisory recommendations were generated because Team B did not establish a confirmed root cause (diagnosis: ${result.root_cause_analysis.diagnosis_status}).`;
  }
  return 'Team B returned no advisory recommendations for this investigation.';
}

function RecommendationCard({
  recommendation,
  evidenceById,
}: {
  recommendation: RemediationRecommendation;
  evidenceById: Map<string, EvidenceItem>;
}) {
  const accent = riskAccent(recommendation.risk_level);
  return (
    <article
      className="card-surface overflow-hidden"
      data-testid={`recommendation-card-${recommendation.recommendation_id}`}
    >
      <div className="h-1.5 w-full" style={{ backgroundColor: accent }} aria-hidden="true" />
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <IdChip tone="blue">{recommendation.recommendation_id}</IdChip>
              <span className="font-mono-tabular rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[10.5px] font-bold tracking-wide text-[#0D121F]">
                {recommendation.action_type}
              </span>
            </div>
            <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
              Advisory action · target component
            </p>
            <p className="font-mono-tabular mt-1 text-[13px] font-bold text-[#0D121F]">
              {recommendation.target_component}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1">
              <span className="text-[9px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                Recommendation risk
              </span>
              <QualitativeBadge level={recommendation.risk_level} tone="risk" size="sm" />
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-[10.5px] font-bold text-[#92400E]">
              <Lock className="h-3 w-3" />
              Requires human approval
            </span>
          </div>
        </div>

        {!recommendation.required_human_approval && (
          <p className="mt-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[11px] leading-relaxed text-[#78350F]">
            Team B recorded <span className="font-mono-tabular font-semibold">required_human_approval=false</span> for
            this recommendation. FALCON’s read-only policy still requires human review and approval before any action.
          </p>
        )}

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-3.5 py-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">Reason</p>
            <p className="mt-1 break-words text-[12.5px] leading-relaxed text-[#334155]">
              {recommendation.reason || 'No reason recorded.'}
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-3.5 py-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
              Expected impact (if approved and performed by humans)
            </p>
            <p className="mt-1 break-words text-[12.5px] leading-relaxed text-[#334155]">
              {recommendation.expected_impact || 'No expected impact recorded.'}
            </p>
          </div>
        </div>

        <div className="mt-3 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">Blast radius</p>
          <p className="mt-1 break-words text-[12px] leading-relaxed text-[#334155]">
            {recommendation.blast_radius || 'No blast radius recorded.'}
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#EEF2F7] pt-4 md:grid-cols-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Preconditions</p>
            <div className="mt-2">
              <BulletList items={recommendation.preconditions} markerColor="#0038FF" />
            </div>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Validation plan</p>
            <div className="mt-2">
              <BulletList items={recommendation.validation_plan} markerColor="#059669" />
            </div>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
              Rollback considerations
            </p>
            <div className="mt-2">
              <BulletList items={recommendation.rollback_considerations} markerColor="#D97706" />
            </div>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Safety notes</p>
            <div className="mt-2">
              <BulletList items={recommendation.safety_notes} markerColor="#64748B" />
            </div>
          </div>
        </div>

        <div className="mt-4 border-t border-[#EEF2F7] pt-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
            Grounding evidence ({recommendation.grounding_evidence_ids.length})
          </p>
          {recommendation.grounding_evidence_ids.length === 0 ? (
            <p className="mt-2 text-[11.5px] italic text-[#64748B]">No grounding evidence IDs were cited.</p>
          ) : (
            <div className="mt-2 space-y-2">
              {recommendation.grounding_evidence_ids.map((id) => {
                const evidence = evidenceById.get(id);
                return (
                  <div key={id} className="flex flex-wrap items-start gap-2 rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] px-3 py-2">
                    <IdChip tone="blue">{id}</IdChip>
                    {evidence ? (
                      <p className="min-w-[200px] flex-1 break-words text-[11px] leading-relaxed text-[#475569]">
                        <span className="font-semibold text-[#334155]">{sourceTypeLabel(evidence.source_type)}:</span>{' '}
                        {snippet(evidence.redacted_content, 190)}
                      </p>
                    ) : (
                      <p className="min-w-[200px] flex-1 text-[11px] italic leading-relaxed text-[#64748B]">
                        Not present in <span className="font-mono-tabular">evidence_collected</span>.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#475569]">
          <Lock className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
          <span>
            Advisory record only. This UI provides no execute, approve, reject, or defer controls, and Team B does not
            perform remediation.
          </span>
        </div>
      </div>
    </article>
  );
}

export function RecommendationsTab({ result }: { result: InvestigationResult }) {
  const evidenceById = new Map(result.evidence_collected.map((item) => [item.evidence_id, item]));
  const topRisk = highestRisk(result.recommendations);

  return (
    <div className="space-y-5" data-testid="tab-recommendations">
      <div className="flex items-start gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#FDE68A] bg-white text-[#B45309]">
          <ShieldAlert className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-[12.5px] font-bold text-[#78350F]">
            Advisory only — recommendations require human approval
          </p>
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#78350F]">
            These are suggestions for a human reviewer, not approved changes. FALCON cannot execute, approve, reject,
            or defer them. Recommendation risk is shown separately from classification confidence and diagnosis
            evidence strength.
          </p>
        </div>
      </div>

      {result.recommendations.length === 0 ? (
        <EmptyState title="No recommendations generated" description={recommendationsEmptyDescription(result)} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11.5px] text-[#475569]">
              {result.recommendations.length} advisory recommendation(s). Highest recommendation risk in this run:
            </p>
            {topRisk && (
              <span className="inline-flex items-center gap-1.5">
                <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                  Recommendation risk
                </span>
                <QualitativeBadge level={topRisk} tone="risk" size="sm" />
              </span>
            )}
          </div>
          {result.recommendations.map((recommendation) => (
            <RecommendationCard
              key={recommendation.recommendation_id}
              recommendation={recommendation}
              evidenceById={evidenceById}
            />
          ))}
        </>
      )}
    </div>
  );
}
