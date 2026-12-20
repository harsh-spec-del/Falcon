"""Normalized input contracts received from Team C."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator

from agent_intelligence.contracts.enums import SignalSeverity, SourceType


class NormalizedSignal(BaseModel):
    """Normalized abnormal signal delivered by Team C's ingestion layer."""

    model_config = ConfigDict(extra="forbid")

    signal_id: str = Field(..., min_length=1, max_length=128)
    signal_type: str = Field(..., min_length=1, max_length=128)
    affected_service: str = Field(..., min_length=1, max_length=128)
    severity: SignalSeverity = SignalSeverity.UNKNOWN
    timestamp: datetime
    summary: str = Field(default="", max_length=2000)
    source_system: str = Field(default="unknown", max_length=128)
    environment: str = Field(default="unknown", max_length=64)
    attributes: dict[str, Any] = Field(default_factory=dict)
    duplicate_of_signal_id: str | None = Field(default=None, max_length=128)
    related_signal_ids: list[str] = Field(default_factory=list, max_length=50)

    @field_validator("timestamp")
    @classmethod
    def ensure_timezone_aware(cls, value: datetime) -> datetime:
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)

    @field_validator("signal_type", "affected_service")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("must not be empty or whitespace")
        return cleaned


class SourceAvailability(BaseModel):
    """Declares which approved read-only sources Team C exposes for this investigation."""

    model_config = ConfigDict(extra="forbid")

    source_type: SourceType
    source_name: str = Field(..., min_length=1, max_length=128)
    available: bool = True
    notes: str | None = Field(default=None, max_length=500)


class InvestigationRequest(BaseModel):
    """Top-level input passed from Team C into Team B's investigation orchestrator."""

    model_config = ConfigDict(extra="forbid")

    investigation_id: str = Field(..., min_length=1, max_length=128)
    signal: NormalizedSignal
    available_sources: list[SourceAvailability] = Field(default_factory=list)
    requested_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    correlation_id: str | None = Field(default=None, max_length=128)
    lookback_minutes: int | None = Field(default=None, ge=5, le=1440)
    lookahead_minutes: int | None = Field(default=None, ge=0, le=240)
    metadata: dict[str, Any] = Field(default_factory=dict)

    @field_validator("requested_at")
    @classmethod
    def ensure_requested_at_tz(cls, value: datetime) -> datetime:
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)
