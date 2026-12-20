import { AlertTriangle, CheckCircle2, CircleSlash } from 'lucide-react';
import type { DiagnosisStatus, InvestigationResult } from '../../../../types/agent';
import { cn } from '../../../../utils/format';
import {
  BulletList,
  DiagnosisStatusBadge,
  IdChip,
  MetaRow,
  QualitativeBadge,
  SubHeading,
} from '../ui';

function diagnosisPanelClass(status: DiagnosisStatus): string {
  switch (status) {
    case 'ROOT_CAUSE_IDENTIFIED':
      return 'border-[#A7F3D0] bg-[#F0FDF9]';
    case 'NO_INCIDENT_EARLY_EXIT':
      return 'border-[#C7D2FE] bg-[#F5F7FF]';
    case 'FAILED':
      return 'border-[#FECACA] bg-[#FEF2F2]';
    case 'CANCELLED':
      return 'border-[#CBD5E1] bg-[#F8FAFC]';
    case 'INCONCLUSIVE':
    case 'PARTIAL_FAILURE':
    default:
      return 'border-[#FDE68A] bg-[#FFFBEB]';
  }
}

function diagnosisNote(status: DiagnosisStatus): string {
  switch (status) {
    case 'ROOT_CAUSE_IDENTIFIED':
      return 'Team B selected a hypothesis and recorded ROOT_CAUSE_IDENTIFIED. Evidence strength is qualitative, not a calibrated probability.';
    case 'INCONCLUSIVE':
      return 'No hypothesis met Team B’s threshold for confident root-cause selection. The explanation below is the recorded inconclusive diagnosis, not a confirmed cause.';
    case 'PARTIAL_FAILURE':
      return 'The investigation completed partially and did not confirm a root cause. Findings are incomplete — review Evidence Gaps and partial errors.';
    case 'NO_INCIDENT_EARLY_EXIT':
      return 'Triage exited early without evidence collection or root-cause reasoning. No root cause was identified.';
    case 'FAILED':
      return 'The investigation failed. No reliable root-cause conclusion was produced.';
    case 'CANCELLED':
      return 'The investigation was cancelled before a root-cause diagnosis was completed.';
  }
}

export function RootCauseTab({ result }: { result: InvestigationResult }) {
  const rca = result.root_cause_analysis;
  const selectedHypothesis =
    result.hypotheses.find((hypothesis) => hypothesis.hypothesis_id === rca.selected_hypothesis_id) ?? null;
  const alternativeHypotheses = rca.alternative_hypothesis_ids.map((id) => ({
    id,
    hypothesis: result.hypotheses.find((hypothesis) => hypothesis.hypothesis_id === id) ?? null,
  }));
  const confirmed = rca.diagnosis_status === 'ROOT_CAUSE_IDENTIFIED';

  return (
    <div className="space-y-5" data-testid="tab-root-cause">
      <section className="card-surface overflow-hidden">
        <div
          className={cn(
            'h-1.5 w-full',
            confirmed ? 'bg-[#10B981]' : rca.diagnosis_status === 'FAILED' ? 'bg-[#DC2626]' : 'bg-[#F59E0B]',
          )}
          aria-hidden="true"
        />
        <div className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="eyebrow text-[#64748B]">Diagnosis</p>
              <h2 className="font-display mt-1 text-lg font-bold text-[#0D121F]">Root Cause Analysis</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <DiagnosisStatusBadge status={rca.diagnosis_status} />
              <span className="flex items-center gap-1.5">
                <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                  Diagnosis evidence strength
                </span>
                <QualitativeBadge level={rca.diagnosis_evidence_strength} size="sm" />
              </span>
              <span className="font-mono-tabular rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-[#475569]">
                synthesis: {rca.synthesis_mode}
              </span>
            </div>
          </div>

          <div
            className={cn(
              'mt-4 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-[12px] leading-relaxed text-[#334155]',
              diagnosisPanelClass(rca.diagnosis_status),
            )}
          >
            {confirmed ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]" />
            ) : rca.diagnosis_status === 'NO_INCIDENT_EARLY_EXIT' || rca.diagnosis_status === 'CANCELLED' ? (
              <CircleSlash className="mt-0.5 h-4 w-4 shrink-0 text-[#475569]" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
            )}
            <p className="min-w-0">{diagnosisNote(rca.diagnosis_status)}</p>
          </div>

          <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-3">
            <MetaRow label="Selected hypothesis">
              {rca.selected_hypothesis_id ? (
                <IdChip tone={confirmed ? 'blue' : 'default'}>{rca.selected_hypothesis_id}</IdChip>
              ) : (
                <span className="text-[#64748B]">None selected</span>
              )}
            </MetaRow>
            <MetaRow label="Alternative hypothesis IDs">
              {rca.alternative_hypothesis_ids.length > 0 ? (
                <span className="flex flex-wrap gap-1.5">
                  {rca.alternative_hypothesis_ids.map((id) => (
                    <IdChip key={id}>{id}</IdChip>
                  ))}
                </span>
              ) : (
                <span className="text-[#64748B]">None recorded</span>
              )}
            </MetaRow>
            <MetaRow label="Causal chain steps">
              <span className="font-mono-tabular text-[11.5px] font-semibold">
                {rca.causal_chain.length}
              </span>
            </MetaRow>
          </dl>

          <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-4 py-3.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
              {confirmed ? 'Root-cause explanation' : 'Recorded diagnosis explanation'}
            </p>
            <p className="mt-1.5 break-words text-[13px] leading-relaxed text-[#0D121F]">
              {rca.root_cause_explanation || 'No explanation was recorded by Team B.'}
            </p>
          </div>

          <div className="mt-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
              Evidence-strength rationale
            </p>
            <p className="mt-1.5 break-words text-[12px] leading-relaxed text-[#334155]">
              {rca.evidence_strength_explanation || 'No evidence-strength rationale was recorded by Team B.'}
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#A7F3D0] bg-[#F6FEFB] px-3.5 py-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#047857]">
                Supporting evidence IDs ({rca.supporting_evidence_ids.length})
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {rca.supporting_evidence_ids.length > 0 ? (
                  rca.supporting_evidence_ids.map((id) => (
                    <IdChip key={id} tone="green">{id}</IdChip>
                  ))
                ) : (
                  <span className="text-[11.5px] italic text-[#64748B]">None recorded</span>
                )}
              </div>
            </div>
            <div className="rounded-xl border border-[#FECACA] bg-[#FFF8F8] px-3.5 py-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#B91C1C]">
                Contradicting evidence IDs ({rca.contradicting_evidence_ids.length})
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {rca.contradicting_evidence_ids.length > 0 ? (
                  rca.contradicting_evidence_ids.map((id) => (
                    <IdChip key={id} tone="red">{id}</IdChip>
                  ))
                ) : (
                  <span className="text-[11.5px] italic text-[#64748B]">None recorded</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {rca.selected_hypothesis_id && (
        <section className="card-surface p-5">
          <SubHeading
            right={<IdChip tone="blue">{rca.selected_hypothesis_id}</IdChip>}
          >
            Selected Hypothesis
          </SubHeading>
          {selectedHypothesis ? (
            <div className="mt-3 space-y-3">
              <p className="font-display text-[15px] font-bold leading-snug text-[#0D121F]">
                {selectedHypothesis.description}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                  Affected component
                </span>
                <IdChip>{selectedHypothesis.affected_component}</IdChip>
                <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                  Mechanism plausibility
                </span>
                <QualitativeBadge level={selectedHypothesis.mechanism_plausibility} size="sm" />
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-3.5 py-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
                  Proposed technical mechanism
                </p>
                <p className="mt-1 break-words text-[12.5px] leading-relaxed text-[#334155]">
                  {selectedHypothesis.proposed_technical_mechanism || 'No mechanism recorded.'}
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-3 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-3 text-[11.5px] text-[#64748B]">
              Team B selected <span className="font-mono-tabular font-semibold">{rca.selected_hypothesis_id}</span>, but
              that hypothesis is not present in <span className="font-mono-tabular">hypotheses</span>. No details are
              inferred by the UI.
            </p>
          )}
        </section>
      )}

      {alternativeHypotheses.length > 0 && (
        <section className="card-surface p-5">
          <SubHeading>Alternative Hypotheses Considered</SubHeading>
          <div className="mt-3 space-y-2">
            {alternativeHypotheses.map(({ id, hypothesis }) => (
              <div key={id} className="flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-3.5 py-2.5">
                <IdChip>{id}</IdChip>
                <p className="min-w-0 break-words text-[12px] leading-relaxed text-[#334155]">
                  {hypothesis ? hypothesis.description : 'Hypothesis details were not returned for this ID.'}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section className="card-surface p-5">
          <SubHeading>Missing Information</SubHeading>
          <div className="mt-3">
            <BulletList
              items={rca.missing_information}
              emptyText="No missing information recorded."
              markerColor="#D97706"
            />
          </div>
        </section>
        <section className="card-surface p-5">
          <SubHeading>Investigation Limitations</SubHeading>
          <div className="mt-3">
            <BulletList
              items={rca.investigation_limitations}
              emptyText="No investigation limitations recorded."
              markerColor="#64748B"
            />
          </div>
        </section>
        <section className="card-surface p-5">
          <SubHeading>Claim &amp; Citation Guardrails</SubHeading>
          <p className="mt-1 text-[10.5px] leading-relaxed text-[#64748B]">
            Unsupported claims or citation issues recorded by Team B’s guardrails.
          </p>
          <div className="mt-3">
            <BulletList
              items={rca.unsupported_claim_notes}
              emptyText="No unsupported-claim notes recorded."
              markerColor="#B45309"
            />
          </div>
        </section>
      </div>
    </div>
  );
}
