from datetime import datetime, timezone
from typing import Any
import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.falcon import SignalRecord

router = APIRouter(prefix="/api/v1", tags=["ingestion"])


class SignalIngestPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    signal_id: str | None = Field(default=None, max_length=128)
    signal_type: str = Field(..., min_length=1, max_length=128)
    affected_service: str = Field(..., min_length=1, max_length=128)
    severity: str = Field(default="UNKNOWN", max_length=32)
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    summary: str = Field(default="", max_length=2000)
    source_system: str = Field(default="simulator", max_length=128)
    environment: str = Field(default="simulation", max_length=64)
    attributes: dict[str, Any] = Field(default_factory=dict)
    duplicate_of_signal_id: str | None = Field(default=None, max_length=128)
    related_signal_ids: list[str] = Field(default_factory=list, max_length=50)


@router.post("/signals", status_code=201)
def ingest_signal(payload: SignalIngestPayload, db: Session = Depends(get_db)):
    signal_id = payload.signal_id or f"sig-{uuid.uuid4().hex[:12]}"

    existing = db.query(SignalRecord).filter_by(signal_id=signal_id).first()
    if existing:
        raise HTTPException(status_code=409, detail=f"Signal '{signal_id}' already exists")

    record = SignalRecord(
        signal_id=signal_id,
        signal_type=payload.signal_type.strip(),
        affected_service=payload.affected_service.strip(),
        severity=payload.severity.upper(),
        timestamp=payload.timestamp if payload.timestamp.tzinfo else payload.timestamp.replace(tzinfo=timezone.utc),
        summary=payload.summary,
        source_system=payload.source_system,
        environment=payload.environment,
        attributes=payload.attributes,
        duplicate_of_signal_id=payload.duplicate_of_signal_id,
        related_signal_ids=payload.related_signal_ids,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return {
        "signal_id": record.signal_id,
        "status": "ingested",
        "timestamp": record.timestamp.isoformat(),
    }


@router.get("/signals")
def list_signals(limit: int = 50, db: Session = Depends(get_db)):
    rows = (
        db.query(SignalRecord)
        .order_by(SignalRecord.timestamp.desc())
        .limit(min(limit, 200))
        .all()
    )
    return [
        {
            "signal_id": r.signal_id,
            "signal_type": r.signal_type,
            "affected_service": r.affected_service,
            "severity": r.severity,
            "timestamp": r.timestamp.isoformat(),
            "summary": r.summary,
            "source_system": r.source_system,
            "environment": r.environment,
            "attributes": r.attributes,
        }
        for r in rows
    ]