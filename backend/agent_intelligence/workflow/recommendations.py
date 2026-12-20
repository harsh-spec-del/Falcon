"""Stage 8: Strictly advisory-only remediation recommendations with command blocking."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field

from agent_intelligence.config import InvestigationConfig
from agent_intelligence.contracts.enums import AdvisoryActionType, RiskLevel, StageName
from agent_intelligence.contracts.evidence import EvidenceItem
from agent_intelligence.contracts.reasoning import RemediationRecommendation, RootCauseAnalysis
from agent_intelligence.providers.base import BudgetExceededError, LLMRequest, ProviderError
from agent_intelligence.providers.budget import ManagedLLMClient
from agent_intelligence.safety.commands import sanitize_advisory_text
from agent_intelligence.safety.injection import wrap_untrusted_text
from agent_intelligence.version import PROMPT_VERSION
from agent_intelligence.workflow.prompts import RECOMMENDATIONS_SYSTEM_PROMPT


class _RawRecommendation(BaseModel):
    """Permissive LLM input shape so we can force required_human_approval=True & scrub commands."""

    model_config = ConfigDict(extra="ignore")
    recommendation_id: str = "R1"
    action_type: AdvisoryActionType = AdvisoryActionType.INVESTIGATE_FURTHER
    target_component: str
    reason: str
    expected_impact: str
    risk_level: RiskLevel = RiskLevel.MEDIUM
    blast_radius: str = "Limited to component under human review"
    preconditions: list[str] = Field(default_factory=list)
    validation_plan: list[str] = Field(default_factory=list)
    rollback_considerations: list[str] = Field(default_factory=list)
    required_human_approval: bool = True
    grounding_evidence_ids: list[str] = Field(default_factory=list)


class _LLMRecommendationsOutput(BaseModel):
    model_config = ConfigDict(extra="ignore")
    recommendations: list[_RawRecommendation] = Field(default_factory=list)


def _harden_recommendation(
    raw: _RawRecommendation,
    *,
    idx: int,
    valid_ev_ids: set[str],
) -> tuple[RemediationRecommendation, int]:
    blocked_total = 0
    safety_notes: list[str] = []

    def _scrub(text: str) -> str:
        nonlocal blocked_total
        clean, blocked = sanitize_advisory_text(text)
        if blocked:
            blocked_total += len(blocked)
            safety_notes.append(f"Removed executable command pattern(s): {', '.join(blocked)}")
        return clean

    if not raw.required_human_approval:
        safety_notes.append("Overrode LLM required_human_approval=false to true (human review is mandatory).")

    clean_target = _scrub(raw.target_component)
    clean_reason = _scrub(raw.reason)
    clean_impact = _scrub(raw.expected_impact)
    clean_blast = _scrub(raw.blast_radius)
    clean_pre = [_scrub(p) for p in raw.preconditions]
    clean_val = [_scrub(v) for v in raw.validation_plan]
    clean_rb = [_scrub(r) for r in raw.rollback_considerations]

    grounded = [eid for eid in dict.fromkeys(raw.grounding_evidence_ids) if eid in valid_ev_ids]
    dropped = [eid for eid in dict.fromkeys(raw.grounding_evidence_ids) if eid not in valid_ev_ids]
    if dropped:
        safety_notes.append(f"Dropped unverified/duplicate grounding evidence IDs: {dropped}")

    rec = RemediationRecommendation(
        recommendation_id=raw.recommendation_id or f"R{idx}",
        action_type=raw.action_type,
        target_component=clean_target if clean_target.strip() else "unspecified-component",
        reason=clean_reason if len(clean_reason) >= 5 else "Advisory review required.",
        expected_impact=clean_impact if len(clean_impact) >= 5 else "Reduces uncertainty or risk after human review.",
        risk_level=raw.risk_level,
        blast_radius=clean_blast if len(clean_blast) >= 3 else "Advisory only; no automatic change.",
        preconditions=clean_pre,
        validation_plan=clean_val,
        rollback_considerations=clean_rb,
        required_human_approval=True,
        grounding_evidence_ids=grounded,
        safety_notes=list(dict.fromkeys(safety_notes)),
    )
    return rec, blocked_total


def generate_recommendations(
    *,
    affected_service: str,
    rca: RootCauseAnalysis,
    evidence: list[EvidenceItem],
    config: InvestigationConfig,
    llm_client: ManagedLLMClient,
) -> tuple[list[RemediationRecommendation], int, list[str]]:
    """
    Generate advisory-only recommendations grounded in validated evidence.
    Returns (recommendations, blocked_commands_count, errors).
    """
    if not config.enable_recommendations or config.max_recommendations == 0:
        return [], 0, []

    valid_ev_ids = {e.evidence_id for e in evidence if e.is_valid and not e.is_duplicate}

    user_prompt = (
        f"AFFECTED SERVICE: {affected_service}\n"
        f"DIAGNOSIS STATUS: {rca.diagnosis_status.value}\n"
        f"SELECTED HYPOTHESIS: {rca.selected_hypothesis_id}\n"
        f"EVIDENCE STRENGTH: {rca.diagnosis_evidence_strength.value}\n"
        f"{wrap_untrusted_text('rca_explanation', rca.root_cause_explanation)}\n"
        f"SUPPORTING EVIDENCE IDS: {rca.supporting_evidence_ids}\n"
        f"CONTRADICTING EVIDENCE IDS: {rca.contradicting_evidence_ids}\n"
        f"{wrap_untrusted_text('missing_info', '; '.join(rca.missing_information[:8]))}\n"
        f"AVAILABLE VALID EVIDENCE IDS: {sorted(valid_ev_ids)}\n"
        f"MAX RECOMMENDATIONS: {config.max_recommendations}"
    )

    try:
        output = llm_client.generate_structured(
            LLMRequest(
                stage=StageName.RECOMMENDATIONS,
                system_prompt=RECOMMENDATIONS_SYSTEM_PROMPT,
                user_prompt=user_prompt,
                prompt_version=PROMPT_VERSION,
                max_completion_tokens=config.max_completion_tokens_per_call,
            ),
            _LLMRecommendationsOutput,
        )
    except (ProviderError, BudgetExceededError) as exc:
        return [], 0, [f"recommendations_failed: {exc}"]

    recommendations: list[RemediationRecommendation] = []
    blocked_count = 0
    for idx, raw_rec in enumerate(output.recommendations[: config.max_recommendations], start=1):
        hardened, blocked = _harden_recommendation(raw_rec, idx=idx, valid_ev_ids=valid_ev_ids)
        recommendations.append(hardened)
        blocked_count += blocked

    return recommendations, blocked_count, []
