from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models.falcon import SignalRecord

# Import Team B's contracts (make sure agent_intelligence/ is copied into D:\FALCON\backend\)
from agent_intelligence.contracts.enums import EvidenceCompleteness
from agent_intelligence.contracts.evidence import PlannedOperation, RawEvidenceRecord
from agent_intelligence.contracts.gateway import GatewayError


class PostgresReadOnlyEvidenceGateway:
    """
    Team C implementation of ReadOnlyEvidenceGateway backed by ingested PostgreSQL signals.

    - Strictly read-only (never writes, never exposes DB credentials to Team B).
    - Enforces statement_timeout internally on PostgreSQL for timeout_seconds.
    """

    def execute_read_only(
        self,
        investigation_id: str,
        operation: PlannedOperation,
        timeout_seconds: float,
    ) -> list[RawEvidenceRecord]:
        timeout_ms = max(100, int(timeout_seconds * 1000))
        db: Session = SessionLocal()
        try:
            # Enforce query timeout directly inside PostgreSQL
            db.execute(text(f"SET LOCAL statement_timeout = {timeout_ms}"))

            rows = (
                db.query(SignalRecord)
                .filter(
                    SignalRecord.affected_service == operation.service,
                    SignalRecord.timestamp >= operation.time_window.start,
                    SignalRecord.timestamp <= operation.time_window.end,
                )
                .order_by(SignalRecord.timestamp.desc())
                .limit(50)
                .all()
            )

            records: list[RawEvidenceRecord] = []
            for r in rows:
                records.append(
                    RawEvidenceRecord(
                        evidence_id=f"ev-{r.signal_id}",
                        investigation_id=investigation_id,
                        source_name=operation.source_name,
                        source_type=operation.source_type,  # Must match operation.source_type
                        service=r.affected_service,
                        timestamp_start=r.timestamp,
                        timestamp_end=r.timestamp,
                        content=f"[{r.severity}] {r.signal_type}: {r.summary}",
                        structured_observation={
                            "signal_id": r.signal_id,
                            "signal_type": r.signal_type,
                            "severity": r.severity,
                            "source_system": r.source_system,
                            "environment": r.environment,
                            "attributes": r.attributes,
                        },
                        query_metadata={
                            "operation_id": operation.operation_id,
                            "service": operation.service,
                        },
                        completeness=EvidenceCompleteness.COMPLETE,
                    )
                )
            return records

        except Exception as exc:
            err_msg = str(exc)
            if "statement timeout" in err_msg.lower():
                raise GatewayError(
                    f"Evidence query timed out after {timeout_seconds}s",
                    transient=True,
                    reason="TIMEOUT",
                ) from exc
            raise GatewayError(
                f"Evidence query failed: {err_msg}",
                transient=True,
                reason="GATEWAY_ERROR",
            ) from exc
        finally:
            db.close()