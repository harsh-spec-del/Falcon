"""Triage, hypothesis, evaluation, RCA, causal-chain, and advisory recommendation contracts."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from agent_intelligence.contracts.enums import (
    AdvisoryActionType,
    CausalLinkType,
    ConfidenceLevel,
    DiagnosisStatus,
    EvidenceStrength,
    RiskLevel,
    SignalClassification,
    SignalSeverity,
    SourceType,
)


class TriageResult(BaseModel):
    """Output of Stage 1: signal triage."""

    model_config = ConfigDict(extra="forbid")

    signal_type: str
    affected_service: str
    severity: SignalSeverity
    timestamp: str
    relevant_attributes: dict[str, Any] = Field(default_factory=dict)
    sufficient_information: bool
    classification: SignalClassification
    classification_confidence: ConfidenceLevel
    classification_rationale: str
    early_exit: bool = False
    early_exit_reason: str | None = None
    is_duplicate_signal: bool = False
    missing_signal_fields: list[str] = Field(default_factory=list)
    triage_mode: Literal["deterministic", "llm_assisted"] = "deterministic"


class CitationCheck(BaseModel):
    """Result of checking both citation existence and actual claim-support alignment."""

    model_config = ConfigDict(extra="forbid")

    evidence_id: str
    stance: Literal["supporting", "contradicting"]
    exists_in_store: bool
    is_valid_evidence: bool
    alignment_passed: bool
    polarity_conflict: bool = False
    overlap_score: float = Field(..., ge=0.0, le=1.0)
    note: str = ""


class Hypothesis(BaseModel):
    """Single root-cause hypothesis produced in Stage 5."""

    model_config = ConfigDict(extra="forbid")

    hypothesis_id: str = Field(..., min_length=1, max_length=64)
    description: str = Field(..., min_length=5, max_length=1000)
    proposed_technical_mechanism: str = Field(..., min_length=5, max_length=1500)
    affected_component: str = Field(..., min_length=1, max_length=256)
    supporting_evidence_ids: list[str] = Field(default_factory=list)
    contradicting_evidence_ids: list[str] = Field(default_factory=list)
    expected_observations: list[str] = Field(default_factory=list)
    missing_evidence: list[str] = Field(default_factory=list)
    alternative_explanations: list[str] = Field(default_factory=list)
    mechanism_plausibility: EvidenceStrength = EvidenceStrength.MEDIUM
    temporal_correlation_only_risk: bool = False


class HypothesisEvaluation(BaseModel):
    """Deterministic Stage 6 evaluation for a hypothesis (no calibrated probability claims)."""

    model_config = ConfigDict(extra="forbid")

    hypothesis_id: str
    evidence_strength: EvidenceStrength
    rank: int = Field(..., ge=1)
    internal_score: float = Field(..., ge=0.0, le=100.0)
    valid_supporting_ids: list[str] = Field(default_factory=list)
    valid_contradicting_ids: list[str] = Field(default_factory=list)
    invalid_cited_ids: list[str] = Field(default_factory=list)
    unsupported_citation_ids: list[str] = Field(default_factory=list)
    citation_checks: list[CitationCheck] = Field(default_factory=list)
    independent_source_types: list[SourceType] = Field(default_factory=list)
    stale_evidence_ids: list[str] = Field(default_factory=list)
    contradiction_count: int = 0
    missing_critical_observation_count: int = 0
    positive_factors: list[str] = Field(default_factory=list)
    limiting_factors: list[str] = Field(default_factory=list)
    strength_explanation: str = ""
    eligible_for_selection: bool = False


class CausalStep(BaseModel):
    """Ordered link in a traceable causal chain."""

    model_config = ConfigDict(extra="forbid")

    step_order: int = Field(..., ge=1)
    component: str = Field(..., min_length=1, max_length=256)
    event_description: str = Field(..., min_length=5, max_length=600)
    link_type: CausalLinkType = CausalLinkType.CAUSAL
    evidence_ids: list[str] = Field(default_factory=list)
    timestamp_hint: str | None = None


class RootCauseAnalysis(BaseModel):
    """Output of Stage 7: root-cause explanation or explicit inconclusive result."""

    model_config = ConfigDict(extra="forbid")

    diagnosis_status: DiagnosisStatus
    selected_hypothesis_id: str | None = None
    diagnosis_evidence_strength: EvidenceStrength = EvidenceStrength.LOW
    root_cause_explanation: str
    evidence_strength_explanation: str = ""
    causal_chain: list[CausalStep] = Field(default_factory=list)
    supporting_evidence_ids: list[str] = Field(default_factory=list)
    contradicting_evidence_ids: list[str] = Field(default_factory=list)
    alternative_hypothesis_ids: list[str] = Field(default_factory=list)
    missing_information: list[str] = Field(default_factory=list)
    investigation_limitations: list[str] = Field(default_factory=list)
    unsupported_claim_notes: list[str] = Field(default_factory=list)
    synthesis_mode: Literal["deterministic", "llm_validated"] = "deterministic"


class RemediationRecommendation(BaseModel):
    """Advisory-only recommendation — never executable and always requires human approval."""

    model_config = ConfigDict(extra="forbid")

    recommendation_id: str = Field(..., min_length=1, max_length=64)
    action_type: AdvisoryActionType
    target_component: str = Field(..., min_length=1, max_length=256)
    reason: str = Field(..., min_length=5, max_length=1000)
    expected_impact: str = Field(..., min_length=5, max_length=600)
    risk_level: RiskLevel
    blast_radius: str = Field(..., min_length=3, max_length=600)
    preconditions: list[str] = Field(default_factory=list)
    validation_plan: list[str] = Field(default_factory=list)
    rollback_considerations: list[str] = Field(default_factory=list)
    required_human_approval: bool = True
    grounding_evidence_ids: list[str] = Field(default_factory=list)
    safety_notes: list[str] = Field(default_factory=list)

    @field_validator("required_human_approval")
    @classmethod
    def enforce_human_approval(cls, value: bool) -> bool:
        if not value:
            raise ValueError("required_human_approval must always be True for advisory recommendations")
        return True
