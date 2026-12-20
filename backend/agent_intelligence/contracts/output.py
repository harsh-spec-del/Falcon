"""Final Stage 9 structured output contracts returned to Team C (and rendered for Team A)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from agent_intelligence.contracts.enums import (
    ConfidenceLevel,
    EvidenceStrength,
    InvestigationStatus,
    SignalClassification,
    StageName,
)
from agent_intelligence.contracts.evidence import (
    EvidenceGap,
    EvidenceItem,
    EvidenceValidationReport,
    InvestigationPlan,
    ToolCallRecord,
)
from agent_intelligence.contracts.reasoning import (
    Hypothesis,
    HypothesisEvaluation,
    RemediationRecommendation,
    RootCauseAnalysis,
    TriageResult,
)
from agent_intelligence.version import PROMPT_VERSION, SCHEMA_VERSION, WORKFLOW_VERSION


class TimelineEntry(BaseModel):
    """Single chronological event inside the investigation timeline."""

    model_config = ConfigDict(extra="forbid")

    timestamp: datetime
    category: Literal["signal", "evidence", "workflow", "gap"]
    summary: str
    reference_id: str | None = None


class StageTrace(BaseModel):
    """Execution trace for one bounded stage of the orchestrator."""

    model_config = ConfigDict(extra="forbid")

    stage: StageName
    started_at: datetime
    ended_at: datetime
    latency_ms: float = Field(..., ge=0.0)
    status: Literal["ok", "skipped", "partial", "failed", "cancelled"]
    summary: str = ""
    errors: list[str] = Field(default_factory=list)


class LLMCallRecord(BaseModel):
    """Audit record for a single bounded LLM call."""

    model_config = ConfigDict(extra="forbid")

    call_id: str
    stage: StageName
    provider: str
    model: str
    prompt_version: str
    prompt_tokens: int = Field(default=0, ge=0)
    completion_tokens: int = Field(default=0, ge=0)
    total_tokens: int = Field(default=0, ge=0)
    latency_ms: float = Field(..., ge=0.0)
    succeeded: bool
    used_fallback: bool = False
    fallback_reason: str | None = None
    error_message: str | None = None


class ModelUsageSummary(BaseModel):
    """Aggregated model usage & provider fallback transparency."""

    model_config = ConfigDict(extra="forbid")

    total_calls: int = 0
    successful_calls: int = 0
    failed_calls: int = 0
    total_prompt_tokens: int = 0
    total_completion_tokens: int = 0
    total_tokens: int = 0
    total_llm_latency_ms: float = 0.0
    fallback_used: bool = False
    calls: list[LLMCallRecord] = Field(default_factory=list)


class SafetyAttestation(BaseModel):
    """Explicit safety posture recorded with every investigation result."""

    model_config = ConfigDict(extra="forbid")

    read_only_tools_only: bool = True
    autonomous_remediation_executed: bool = False
    auto_approved_recommendations: bool = False
    human_review_required: bool = True
    external_content_treated_as_untrusted: bool = True
    injection_attempts_flagged: int = 0
    redacted_evidence_items: int = 0
    blocked_recommendation_commands: int = 0


class InvestigationResult(BaseModel):
    """Final validated structured package (Stage 9) returned by Team B."""

    model_config = ConfigDict(extra="forbid")

    schema_version: str = SCHEMA_VERSION
    workflow_version: str = WORKFLOW_VERSION
    prompt_version: str = PROMPT_VERSION

    investigation_id: str
    signal_id: str
    correlation_id: str | None = None
    status: InvestigationStatus
    started_at: datetime
    completed_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    total_latency_ms: float = Field(..., ge=0.0)

    # Core classification (kept strictly distinct from diagnosis strength & recommendation risk)
    incident_classification: SignalClassification
    incident_classification_confidence: ConfidenceLevel
    diagnosis_evidence_strength: EvidenceStrength

    incident_summary: str
    affected_services: list[str] = Field(default_factory=list)

    triage: TriageResult
    plan: InvestigationPlan | None = None
    investigation_timeline: list[TimelineEntry] = Field(default_factory=list)

    evidence_collected: list[EvidenceItem] = Field(default_factory=list)
    evidence_gaps: list[EvidenceGap] = Field(default_factory=list)
    evidence_validation: EvidenceValidationReport | None = None

    hypotheses: list[Hypothesis] = Field(default_factory=list)
    hypothesis_evaluations: list[HypothesisEvaluation] = Field(default_factory=list)

    root_cause_analysis: RootCauseAnalysis
    recommendations: list[RemediationRecommendation] = Field(default_factory=list)
    risks_and_limitations: list[str] = Field(default_factory=list)

    stage_traces: list[StageTrace] = Field(default_factory=list)
    tool_calls: list[ToolCallRecord] = Field(default_factory=list)
    model_usage: ModelUsageSummary = Field(default_factory=ModelUsageSummary)
    safety: SafetyAttestation = Field(default_factory=SafetyAttestation)

    partial_errors: list[str] = Field(default_factory=list)
    metadata: dict[str, Any] = Field(default_factory=dict)


class InvestigationPackage(BaseModel):
    """Dual Stage 9 deliverable: validated structured JSON + deterministically rendered Markdown."""

    model_config = ConfigDict(extra="forbid")

    result: InvestigationResult
    report_markdown: str
