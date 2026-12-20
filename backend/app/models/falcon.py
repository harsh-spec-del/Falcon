from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class SignalRecord(Base):
    """Normalized incoming telemetry signal (mirrors Team B's NormalizedSignal)."""

    __tablename__ = "signals"

    signal_id = Column(String(128), primary_key=True)
    signal_type = Column(String(128), nullable=False, index=True)
    affected_service = Column(String(128), nullable=False, index=True)
    severity = Column(String(32), nullable=False, default="UNKNOWN", index=True)
    timestamp = Column(DateTime(timezone=True), nullable=False, index=True)
    summary = Column(String(2000), nullable=False, default="")
    source_system = Column(String(128), nullable=False, default="unknown")
    environment = Column(String(64), nullable=False, default="unknown")
    attributes = Column(JSONB, nullable=False, default=dict)
    duplicate_of_signal_id = Column(String(128), ForeignKey("signals.signal_id"), nullable=True)
    related_signal_ids = Column(JSONB, nullable=False, default=list)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    investigations = relationship("InvestigationRecord", back_populates="signal")


class InvestigationRecord(Base):
    """Persists Team B's full InvestigationPackage, version metadata, and safety posture."""

    __tablename__ = "investigations"

    investigation_id = Column(String(128), primary_key=True)
    signal_id = Column(String(128), ForeignKey("signals.signal_id"), nullable=False, index=True)
    correlation_id = Column(String(128), nullable=True, index=True)

    # Contract & version tracking (Team B v1.0.0)
    schema_version = Column(String(32), nullable=False)
    workflow_version = Column(String(32), nullable=False)
    prompt_version = Column(String(64), nullable=False)

    # Execution & classification
    status = Column(String(32), nullable=False, index=True)  # COMPLETED/EARLY_EXIT/PARTIAL/FAILED/CANCELLED
    incident_classification = Column(String(64), nullable=False)
    incident_classification_confidence = Column(String(32), nullable=False)
    diagnosis_evidence_strength = Column(String(32), nullable=False)
    incident_summary = Column(Text, nullable=False)
    affected_services = Column(JSONB, nullable=False, default=list)

    started_at = Column(DateTime(timezone=True), nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=False)
    total_latency_ms = Column(Float, nullable=False, default=0.0)

    # Full structured payloads (lossless mirror of InvestigationRequest & InvestigationPackage)
    request_payload = Column(JSONB, nullable=False)
    triage_payload = Column(JSONB, nullable=False)
    plan_payload = Column(JSONB, nullable=True)
    investigation_timeline = Column(JSONB, nullable=False, default=list)
    evidence_validation = Column(JSONB, nullable=True)
    root_cause_analysis = Column(JSONB, nullable=False)
    recommendations = Column(JSONB, nullable=False, default=list)
    risks_and_limitations = Column(JSONB, nullable=False, default=list)
    stage_traces = Column(JSONB, nullable=False, default=list)
    model_usage = Column(JSONB, nullable=False, default=dict)
    safety = Column(JSONB, nullable=False, default=dict)
    partial_errors = Column(JSONB, nullable=False, default=list)
    metadata_json = Column("metadata", JSONB, nullable=False, default=dict)
    report_markdown = Column(Text, nullable=False)

    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    signal = relationship("SignalRecord", back_populates="investigations")
    evidence_items = relationship("EvidenceRecord", back_populates="investigation", cascade="all, delete-orphan")
    evidence_gaps = relationship("EvidenceGapRecord", back_populates="investigation", cascade="all, delete-orphan")
    hypotheses = relationship("HypothesisRecord", back_populates="investigation", cascade="all, delete-orphan")
    tool_calls = relationship("ToolCallLog", back_populates="investigation", cascade="all, delete-orphan")
    human_decisions = relationship("HumanDecisionRecord", back_populates="investigation", cascade="all, delete-orphan")


class EvidenceRecord(Base):
    """Mirrors EvidenceItem with provenance, redaction, and injection flags."""

    __tablename__ = "evidence_items"

    evidence_id = Column(String(128), primary_key=True)
    investigation_id = Column(String(128), ForeignKey("investigations.investigation_id"), nullable=False, index=True)
    operation_id = Column(String(64), nullable=False, index=True)
    source_name = Column(String(128), nullable=False)
    source_type = Column(String(64), nullable=False)
    service = Column(String(128), nullable=True)
    timestamp_start = Column(DateTime(timezone=True), nullable=True)
    timestamp_end = Column(DateTime(timezone=True), nullable=True)
    retrieved_at = Column(DateTime(timezone=True), nullable=False)
    query_metadata = Column(JSONB, nullable=False, default=dict)
    redacted_content = Column(Text, nullable=False, default="")
    structured_observation = Column(JSONB, nullable=False, default=dict)
    content_hash = Column(String(128), nullable=False)
    freshness = Column(String(32), nullable=False, default="UNKNOWN")
    completeness = Column(String(32), nullable=False, default="UNKNOWN")
    collection_errors = Column(JSONB, nullable=False, default=list)
    redaction_applied = Column(Boolean, nullable=False, default=False)
    redaction_counts = Column(JSONB, nullable=False, default=dict)
    injection_risk_detected = Column(Boolean, nullable=False, default=False)
    injection_flags = Column(JSONB, nullable=False, default=list)
    is_duplicate = Column(Boolean, nullable=False, default=False)
    duplicate_of_evidence_id = Column(String(128), nullable=True)
    validation_issues = Column(JSONB, nullable=False, default=list)
    is_valid = Column(Boolean, nullable=False, default=True)

    investigation = relationship("InvestigationRecord", back_populates="evidence_items")


class EvidenceGapRecord(Base):
    """Mirrors EvidenceGap."""

    __tablename__ = "evidence_gaps"

    gap_id = Column(String(128), primary_key=True)
    investigation_id = Column(String(128), ForeignKey("investigations.investigation_id"), nullable=False, index=True)
    operation_id = Column(String(64), nullable=True)
    source_type = Column(String(64), nullable=True)
    source_name = Column(String(128), nullable=False)
    reason = Column(String(64), nullable=False)
    detail = Column(String(1000), nullable=False)
    is_critical = Column(Boolean, nullable=False, default=False)
    recorded_at = Column(DateTime(timezone=True), nullable=False)

    investigation = relationship("InvestigationRecord", back_populates="evidence_gaps")


class HypothesisRecord(Base):
    """Mirrors Hypothesis + its Stage 6 HypothesisEvaluation."""

    __tablename__ = "hypotheses"

    id = Column(Integer, primary_key=True, autoincrement=True)
    investigation_id = Column(String(128), ForeignKey("investigations.investigation_id"), nullable=False, index=True)
    hypothesis_id = Column(String(64), nullable=False, index=True)
    description = Column(String(1000), nullable=False)
    proposed_technical_mechanism = Column(String(1500), nullable=False)
    affected_component = Column(String(256), nullable=False)
    supporting_evidence_ids = Column(JSONB, nullable=False, default=list)
    contradicting_evidence_ids = Column(JSONB, nullable=False, default=list)
    expected_observations = Column(JSONB, nullable=False, default=list)
    missing_evidence = Column(JSONB, nullable=False, default=list)
    alternative_explanations = Column(JSONB, nullable=False, default=list)
    mechanism_plausibility = Column(String(32), nullable=False, default="MEDIUM")
    temporal_correlation_only_risk = Column(Boolean, nullable=False, default=False)
    evaluation = Column(JSONB, nullable=True)  # Matched HypothesisEvaluation

    investigation = relationship("InvestigationRecord", back_populates="hypotheses")


class ToolCallLog(Base):
    """Mirrors ToolCallRecord."""

    __tablename__ = "tool_calls"

    id = Column(Integer, primary_key=True, autoincrement=True)
    investigation_id = Column(String(128), ForeignKey("investigations.investigation_id"), nullable=False, index=True)
    operation_id = Column(String(64), nullable=False, index=True)
    source_type = Column(String(64), nullable=False)
    source_name = Column(String(128), nullable=False)
    started_at = Column(DateTime(timezone=True), nullable=False)
    latency_ms = Column(Float, nullable=False)
    attempts = Column(Integer, nullable=False)
    succeeded = Column(Boolean, nullable=False)
    items_returned = Column(Integer, nullable=False, default=0)
    error_type = Column(String(128), nullable=True)
    error_message = Column(Text, nullable=True)

    investigation = relationship("InvestigationRecord", back_populates="tool_calls")


class HumanDecisionRecord(Base):
    """Records human approval/rejection/deferral (NEVER triggers remediation execution)."""

    __tablename__ = "human_decisions"

    decision_id = Column(String(128), primary_key=True)
    investigation_id = Column(String(128), ForeignKey("investigations.investigation_id"), nullable=False, index=True)
    recommendation_id = Column(String(64), nullable=True)
    decision = Column(String(32), nullable=False)  # approve | reject | defer
    decided_by = Column(String(128), nullable=False)
    notes = Column(Text, nullable=True)
    decided_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    investigation = relationship("InvestigationRecord", back_populates="human_decisions")