"""Stage 7: Root-cause analysis synthesis & causal-chain validation."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field

from agent_intelligence.config import InvestigationConfig
from agent_intelligence.contracts.enums import CausalLinkType, DiagnosisStatus, EvidenceStrength, StageName
from agent_intelligence.contracts.evidence import EvidenceGap, EvidenceItem
from agent_intelligence.contracts.reasoning import (
    CausalStep,
    Hypothesis,
    HypothesisEvaluation,
    RootCauseAnalysis,
)
from agent_intelligence.providers.base import BudgetExceededError, LLMRequest, ProviderError
from agent_intelligence.providers.budget import ManagedLLMClient
from agent_intelligence.version import PROMPT_VERSION
from agent_intelligence.workflow.prompts import RCA_SYSTEM_PROMPT, format_evidence_catalog


class _LLMRCAOutput(BaseModel):
    model_config = ConfigDict(extra="ignore")
    diagnosis_status: DiagnosisStatus = DiagnosisStatus.INCONCLUSIVE
    selected_hypothesis_id: str | None = None
    root_cause_explanation: str
    causal_chain: list[CausalStep] = Field(default_factory=list)
    supporting_evidence_ids: list[str] = Field(default_factory=list)
    contradicting_evidence_ids: list[str] = Field(default_factory=list)
    missing_information: list[str] = Field(default_factory=list)
    investigation_limitations: list[str] = Field(default_factory=list)


def _deterministic_inconclusive_rca(
    *,
    hypotheses: list[Hypothesis],
    evaluations: list[HypothesisEvaluation],
    gaps: list[EvidenceGap],
    reason: str,
    status: DiagnosisStatus = DiagnosisStatus.INCONCLUSIVE,
) -> RootCauseAnalysis:
    missing: list[str] = [f"Missing source {g.source_name} ({g.reason.value})" for g in gaps]
    for hyp in hypotheses:
        missing.extend(hyp.missing_evidence)
    missing = list(dict.fromkeys(missing))

    top_eval = evaluations[0] if evaluations else None
    limitations = [reason]
    if top_eval and top_eval.limiting_factors:
        limitations.extend(top_eval.limiting_factors)

    return RootCauseAnalysis(
        diagnosis_status=status,
        selected_hypothesis_id=None,
        diagnosis_evidence_strength=top_eval.evidence_strength if top_eval else EvidenceStrength.LOW,
        root_cause_explanation=reason,
        evidence_strength_explanation=top_eval.strength_explanation if top_eval else "No evaluated hypotheses available.",
        causal_chain=[],
        supporting_evidence_ids=top_eval.valid_supporting_ids if top_eval else [],
        contradicting_evidence_ids=top_eval.valid_contradicting_ids if top_eval else [],
        alternative_hypothesis_ids=[h.hypothesis_id for h in hypotheses],
        missing_information=missing,
        investigation_limitations=list(dict.fromkeys(limitations)),
        synthesis_mode="deterministic",
    )


def run_root_cause_analysis(
    *,
    hypotheses: list[Hypothesis],
    evaluations: list[HypothesisEvaluation],
    evidence: list[EvidenceItem],
    gaps: list[EvidenceGap],
    config: InvestigationConfig,
    llm_client: ManagedLLMClient,
) -> tuple[RootCauseAnalysis, list[str], bool]:
    """
    Synthesize final RCA & causal chain.
    Enforces honesty guardrails:
    - Never selects a hypothesis that failed Stage 6 eligibility.
    - Never cites non-existent or invalid evidence IDs.
    - Returns explicit INCONCLUSIVE diagnosis when evidence is insufficient.
    """
    if not hypotheses or not evaluations:
        return (
            _deterministic_inconclusive_rca(
                hypotheses=hypotheses,
                evaluations=evaluations,
                gaps=gaps,
                reason="Inconclusive: no validated hypotheses could be produced from available evidence.",
            ),
            [],
            False,
        )

    eligible_evals = [ev for ev in evaluations if ev.eligible_for_selection]
    eval_by_id = {ev.hypothesis_id: ev for ev in evaluations}
    # Only valid, non-duplicate evidence items may be cited as independent RCA evidence.
    valid_ev_ids = {e.evidence_id for e in evidence if e.is_valid and not e.is_duplicate}

    # Short-circuit deterministically when no hypothesis meets the evidence threshold.
    if not eligible_evals:
        return (
            _deterministic_inconclusive_rca(
                hypotheses=hypotheses,
                evaluations=evaluations,
                gaps=gaps,
                reason=(
                    "Inconclusive: available evidence is insufficient, stale, contradictory, or single-source; "
                    "no hypothesis met the threshold for root-cause selection."
                ),
            ),
            [],
            False,
        )

    hyp_summaries = []
    for ev in evaluations:
        hyp = next((h for h in hypotheses if h.hypothesis_id == ev.hypothesis_id), None)
        if hyp is None:
            continue
        hyp_summaries.append(
            f"- {hyp.hypothesis_id} (rank={ev.rank}, strength={ev.evidence_strength.value}, "
            f"eligible={ev.eligible_for_selection}): {hyp.description} | "
            f"mechanism={hyp.proposed_technical_mechanism} | "
            f"valid_support={ev.valid_supporting_ids} | valid_contradict={ev.valid_contradicting_ids} | "
            f"limitations={ev.limiting_factors}"
        )

    catalog = format_evidence_catalog(evidence, gaps, max_total_chars=6000)
    user_prompt = (
        "EVALUATED HYPOTHESES:\n"
        + "\n".join(hyp_summaries)
        + "\n\n"
        + catalog
    )

    try:
        llm_out = llm_client.generate_structured(
            LLMRequest(
                stage=StageName.ROOT_CAUSE_ANALYSIS,
                system_prompt=RCA_SYSTEM_PROMPT,
                user_prompt=user_prompt,
                prompt_version=PROMPT_VERSION,
                max_completion_tokens=config.max_completion_tokens_per_call,
            ),
            _LLMRCAOutput,
        )
    except (ProviderError, BudgetExceededError) as exc:
        top = eligible_evals[0]
        return (
            _deterministic_inconclusive_rca(
                hypotheses=hypotheses,
                evaluations=evaluations,
                gaps=gaps,
                reason=(
                    f"Partial failure during RCA synthesis LLM call ({exc}). "
                    f"Top deterministically ranked candidate remains {top.hypothesis_id} "
                    f"(strength={top.evidence_strength.value}), pending human review."
                ),
                status=DiagnosisStatus.PARTIAL_FAILURE,
            ),
            [f"rca_synthesis_failed: {exc}"],
            True,
        )

    unsupported_notes: list[str] = []
    selected_id = llm_out.selected_hypothesis_id
    diagnosis_status = llm_out.diagnosis_status

    # Enforce Stage 6 eligibility strictly regardless of what LLM requested.
    if selected_id is not None:
        chosen_eval = eval_by_id.get(selected_id)
        if chosen_eval is None or not chosen_eval.eligible_for_selection:
            unsupported_notes.append(
                f"LLM selected '{selected_id}', which is not eligible per Stage 6 rules; downgraded to INCONCLUSIVE."
            )
            selected_id = None
            diagnosis_status = DiagnosisStatus.INCONCLUSIVE
    elif diagnosis_status == DiagnosisStatus.ROOT_CAUSE_IDENTIFIED:
        diagnosis_status = DiagnosisStatus.INCONCLUSIVE
        unsupported_notes.append("LLM returned ROOT_CAUSE_IDENTIFIED without a hypothesis ID; downgraded to INCONCLUSIVE.")

    # Filter all citations strictly to valid collected evidence IDs.
    clean_supporting = [eid for eid in dict.fromkeys(llm_out.supporting_evidence_ids) if eid in valid_ev_ids]
    dropped_sup = [eid for eid in dict.fromkeys(llm_out.supporting_evidence_ids) if eid not in valid_ev_ids]
    if dropped_sup:
        unsupported_notes.append(f"Dropped invalid/fabricated supporting citation IDs: {dropped_sup}")

    clean_contradicting = [eid for eid in dict.fromkeys(llm_out.contradicting_evidence_ids) if eid in valid_ev_ids]
    dropped_con = [eid for eid in dict.fromkeys(llm_out.contradicting_evidence_ids) if eid not in valid_ev_ids]
    if dropped_con:
        unsupported_notes.append(f"Dropped invalid/fabricated contradicting citation IDs: {dropped_con}")

    clean_chain: list[CausalStep] = []
    for idx, step in enumerate(llm_out.causal_chain, start=1):
        valid_step_eids = [eid for eid in dict.fromkeys(step.evidence_ids) if eid in valid_ev_ids]
        dropped_step = [eid for eid in dict.fromkeys(step.evidence_ids) if eid not in valid_ev_ids]
        if dropped_step:
            unsupported_notes.append(f"Dropped invalid/duplicate causal step {idx} evidence IDs: {dropped_step}")
        link_type = step.link_type
        if not valid_step_eids and link_type == CausalLinkType.CAUSAL:
            link_type = CausalLinkType.CORRELATED_ONLY
            unsupported_notes.append(
                f"Downgraded causal step {idx} from CAUSAL to CORRELATED_ONLY because no valid evidence IDs remained."
            )
        clean_chain.append(
            step.model_copy(update={"step_order": idx, "evidence_ids": valid_step_eids, "link_type": link_type})
        )

    chosen_eval = eval_by_id.get(selected_id) if selected_id else evaluations[0]
    alternatives = [h.hypothesis_id for h in hypotheses if h.hypothesis_id != selected_id]

    missing_info = list(dict.fromkeys(
        list(llm_out.missing_information)
        + [f"Missing source {g.source_name} ({g.reason.value})" for g in gaps]
    ))

    # Surface any valid contradicting evidence from the selected evaluation so it's never hidden.
    if chosen_eval:
        for cid in chosen_eval.valid_contradicting_ids:
            if cid not in clean_contradicting:
                clean_contradicting.append(cid)

    return (
        RootCauseAnalysis(
            diagnosis_status=diagnosis_status,
            selected_hypothesis_id=selected_id,
            diagnosis_evidence_strength=chosen_eval.evidence_strength if chosen_eval else EvidenceStrength.LOW,
            root_cause_explanation=llm_out.root_cause_explanation,
            evidence_strength_explanation=chosen_eval.strength_explanation if chosen_eval else "",
            causal_chain=clean_chain,
            supporting_evidence_ids=clean_supporting,
            contradicting_evidence_ids=clean_contradicting,
            alternative_hypothesis_ids=alternatives,
            missing_information=missing_info,
            investigation_limitations=list(dict.fromkeys(llm_out.investigation_limitations)),
            unsupported_claim_notes=unsupported_notes,
            synthesis_mode="llm_validated",
        ),
        [],
        False,
    )
