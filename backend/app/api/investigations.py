from __future__ import annotations

from datetime import datetime, timezone
import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.falcon import (
    HumanDecisionRecord,
    InvestigationRecord,
    SignalRecord,
)
from app.services.gateway import PostgresReadOnlyEvidenceGateway
from app.services.persistence import save_investigation_package

from agent_intelligence.contracts.enums import SignalSeverity, SourceType
from agent_intelligence.contracts.input import (
    InvestigationRequest,
    NormalizedSignal,
    SourceAvailability,
)
from agent_intelligence.workflow.orchestrator import InvestigationOrchestrator
from agent_intelligence.providers.mock_provider import MockLLMProvider  # replace with the exact class name if different
router = APIRouter(prefix="/api/v1", tags=["investigations"])


class RunInvestigationPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    signal_id: str = Field(..., min_length=1, max_length=128)
    correlation_id: str | None = Field(default=None, max_length=128)
    lookback_minutes: int = Field(default=60, ge=5, le=1440)
    lookahead_minutes: int = Field(default=15, ge=0, le=240)


class HumanDecisionPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    recommendation_id: str | None = Field(default=None, max_length=64)
    decision: str = Field(..., pattern="^(approve|reject|defer)$")
    decided_by: str = Field(..., min_length=1, max_length=128)
    notes: str | None = None


@router.post("/investigations", status_code=201)
def run_investigation(
    payload: RunInvestigationPayload,
    db: Session = Depends(get_db),
):
    signal_row = (
        db.query(SignalRecord)
        .filter(SignalRecord.signal_id == payload.signal_id)
        .first()
    )
    if not signal_row:
        raise HTTPException(status_code=404, detail=f"Signal '{payload.signal_id}' not found")

    try:
        severity = SignalSeverity(signal_row.severity)
    except ValueError:
        severity = SignalSeverity.UNKNOWN

    investigation_id = f"inv-{uuid.uuid4().hex[:12]}"

    normalized_signal = NormalizedSignal(
        signal_id=signal_row.signal_id,
        signal_type=signal_row.signal_type,
        affected_service=signal_row.affected_service,
        severity=severity,
        timestamp=signal_row.timestamp,
        summary=signal_row.summary,
        source_system=signal_row.source_system,
        environment=signal_row.environment,
        attributes=signal_row.attributes or {},
        duplicate_of_signal_id=signal_row.duplicate_of_signal_id,
        related_signal_ids=signal_row.related_signal_ids or [],
    )

    request = InvestigationRequest(
        investigation_id=investigation_id,
        signal=normalized_signal,
        available_sources=[
         SourceAvailability(
             source_type=SourceType.METRICS,
             source_name="postgres-signals",
             available=True,
             notes="Read-only ingested telemetry signals from PostgreSQL",
         ),
       ],
        requested_at=datetime.now(timezone.utc),
        correlation_id=payload.correlation_id,
        lookback_minutes=payload.lookback_minutes,
        lookahead_minutes=payload.lookahead_minutes,
    )

    gateway = PostgresReadOnlyEvidenceGateway()
    llm_provider = MockLLMProvider()
    orchestrator = InvestigationOrchestrator(gateway=gateway, llm_provider=llm_provider)
    package = orchestrator.investigate(request)

    inv = save_investigation_package(db, request=request, package=package)

    return {
        "investigation_id": inv.investigation_id,
        "signal_id": inv.signal_id,
        "status": inv.status,
        "incident_classification": inv.incident_classification,
        "diagnosis_evidence_strength": inv.diagnosis_evidence_strength,
        "incident_summary": inv.incident_summary,
        "schema_version": inv.schema_version,
        "workflow_version": inv.workflow_version,
        "prompt_version": inv.prompt_version,
    }


@router.get("/investigations")
def list_investigations(limit: int = 20, db: Session = Depends(get_db)):
    rows = (
        db.query(InvestigationRecord)
        .order_by(InvestigationRecord.created_at.desc())
        .limit(min(limit, 100))
        .all()
    )
    return [
        {
            "investigation_id": r.investigation_id,
            "signal_id": r.signal_id,
            "status": r.status,
            "incident_classification": r.incident_classification,
            "diagnosis_evidence_strength": r.diagnosis_evidence_strength,
            "incident_summary": r.incident_summary,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


@router.get("/investigations/{investigation_id}")
def get_investigation(investigation_id: str, db: Session = Depends(get_db)):
    inv = (
        db.query(InvestigationRecord)
        .filter(InvestigationRecord.investigation_id == investigation_id)
        .first()
    )
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")

    return {
        "investigation_id": inv.investigation_id,
        "signal_id": inv.signal_id,
        "correlation_id": inv.correlation_id,
        "status": inv.status,
        "schema_version": inv.schema_version,
        "workflow_version": inv.workflow_version,
        "prompt_version": inv.prompt_version,
        "incident_classification": inv.incident_classification,
        "incident_classification_confidence": inv.incident_classification_confidence,
        "diagnosis_evidence_strength": inv.diagnosis_evidence_strength,
        "incident_summary": inv.incident_summary,
        "affected_services": inv.affected_services,
        "root_cause_analysis": inv.root_cause_analysis,
        "recommendations": inv.recommendations,
        "risks_and_limitations": inv.risks_and_limitations,
        "safety": inv.safety,
        "report_markdown": inv.report_markdown,
    }


@router.post("/investigations/{investigation_id}/decisions", status_code=201)
def record_human_decision(
    investigation_id: str,
    payload: HumanDecisionPayload,
    db: Session = Depends(get_db),
):
    inv = (
        db.query(InvestigationRecord)
        .filter(InvestigationRecord.investigation_id == investigation_id)
        .first()
    )
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found")

    record = HumanDecisionRecord(
        decision_id=f"dec-{uuid.uuid4().hex[:12]}",
        investigation_id=investigation_id,
        recommendation_id=payload.recommendation_id,
        decision=payload.decision,
        decided_by=payload.decided_by,
        notes=payload.notes,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return {
        "decision_id": record.decision_id,
        "investigation_id": record.investigation_id,
        "decision": record.decision,
        "decided_by": record.decided_by,
        "note": "Recorded only — no remediation action executed.",
    }