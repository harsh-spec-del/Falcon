"""Evidence, query, gap, tool-call, and validation contracts."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from agent_intelligence.contracts.enums import (
    EvidenceCompleteness,
    EvidenceFreshness,
    EvidenceGapReason,
    SourceType,
)


class TimeWindow(BaseModel):
    """UTC time window bounding read-only evidence collection."""

    model_config = ConfigDict(extra="forbid")

    start: datetime
    end: datetime

    @field_validator("start", "end")
    @classmethod
    def ensure_utc(cls, value: datetime) -> datetime:
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)

    @model_validator(mode="after")
    def ensure_ordered_window(self) -> "TimeWindow":
        if self.start > self.end:
            raise ValueError("TimeWindow start must be <= end")
        return self


class PlannedOperation(BaseModel):
    """Single bounded read-only operation selected during Stage 2 planning."""

    model_config = ConfigDict(extra="forbid")

    operation_id: str = Field(..., min_length=1, max_length=64)
    source_type: SourceType
    source_name: str = Field(..., min_length=1, max_length=128)
    service: str = Field(..., min_length=1, max_length=128)
    time_window: TimeWindow
    filters: dict[str, Any] = Field(default_factory=dict)
    rationale: str = Field(default="", max_length=500)
    priority: int = Field(default=1, ge=1, le=5)
    is_critical: bool = False


class InvestigationPlan(BaseModel):
    """Output of Stage 2: bounded plan restricted to approved read-only operations."""

    model_config = ConfigDict(extra="forbid")

    investigation_id: str
    time_window: TimeWindow
    operations: list[PlannedOperation] = Field(default_factory=list)
    skipped_sources: list[str] = Field(default_factory=list)
    rejected_llm_operations: list[str] = Field(default_factory=list)
    planning_mode: Literal["deterministic", "llm_refined"] = "deterministic"
    notes: list[str] = Field(default_factory=list)


class RawEvidenceRecord(BaseModel):
    """Shape returned by Team C's read-only EvidenceGateway before Team B hardening."""

    model_config = ConfigDict(extra="forbid")

    evidence_id: str | None = None
    investigation_id: str | None = None
    source_name: str = Field(..., min_length=1, max_length=128)
    source_type: SourceType
    service: str | None = Field(default=None, max_length=128)
    timestamp_start: datetime | None = None
    timestamp_end: datetime | None = None
    content: str = Field(default="", max_length=20000)
    structured_observation: dict[str, Any] = Field(default_factory=dict)
    query_metadata: dict[str, Any] = Field(default_factory=dict)
    completeness: EvidenceCompleteness = EvidenceCompleteness.UNKNOWN
    collection_errors: list[str] = Field(default_factory=list)

    @field_validator("timestamp_start", "timestamp_end")
    @classmethod
    def ensure_opt_utc(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)


class EvidenceItem(BaseModel):
    """Provenance-preserving, redacted evidence record stored for an investigation."""

    model_config = ConfigDict(extra="forbid")

    evidence_id: str = Field(..., min_length=1, max_length=128)
    investigation_id: str = Field(..., min_length=1, max_length=128)
    operation_id: str = Field(..., min_length=1, max_length=64)
    source_name: str = Field(..., min_length=1, max_length=128)
    source_type: SourceType
    service: str | None = Field(default=None, max_length=128)
    timestamp_start: datetime | None = None
    timestamp_end: datetime | None = None
    retrieved_at: datetime
    query_metadata: dict[str, Any] = Field(default_factory=dict)
    redacted_content: str = Field(default="", max_length=20000)
    structured_observation: dict[str, Any] = Field(default_factory=dict)
    content_hash: str = Field(..., min_length=16, max_length=128)
    freshness: EvidenceFreshness = EvidenceFreshness.UNKNOWN
    completeness: EvidenceCompleteness = EvidenceCompleteness.UNKNOWN
    collection_errors: list[str] = Field(default_factory=list)
    redaction_applied: bool = False
    redaction_counts: dict[str, int] = Field(default_factory=dict)
    injection_risk_detected: bool = False
    injection_flags: list[str] = Field(default_factory=list)
    is_duplicate: bool = False
    duplicate_of_evidence_id: str | None = None
    validation_issues: list[str] = Field(default_factory=list)
    is_valid: bool = True


class EvidenceGap(BaseModel):
    """Explicitly recorded missing, unavailable, timed-out, or invalid source result."""

    model_config = ConfigDict(extra="forbid")

    gap_id: str
    operation_id: str | None = None
    source_type: SourceType | None = None
    source_name: str
    reason: EvidenceGapReason
    detail: str = Field(..., max_length=1000)
    is_critical: bool = False
    recorded_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ToolCallRecord(BaseModel):
    """Audit record for every read-only gateway operation executed."""

    model_config = ConfigDict(extra="forbid")

    operation_id: str
    source_type: SourceType
    source_name: str
    started_at: datetime
    latency_ms: float = Field(..., ge=0.0)
    attempts: int = Field(..., ge=1)
    succeeded: bool
    items_returned: int = Field(default=0, ge=0)
    error_type: str | None = None
    error_message: str | None = None


class EvidenceValidationReport(BaseModel):
    """Summary produced by Stage 4 deterministic evidence validation."""

    model_config = ConfigDict(extra="forbid")

    total_received: int = 0
    valid_unique_count: int = 0
    duplicate_count: int = 0
    invalid_count: int = 0
    stale_count: int = 0
    injection_flagged_count: int = 0
    redacted_item_count: int = 0
    distinct_valid_source_types: list[SourceType] = Field(default_factory=list)
    issues: list[str] = Field(default_factory=list)
