from __future__ import annotations

from typing import Any
from sqlalchemy.orm import Session

from app.models.falcon import (
    EvidenceGapRecord,
    EvidenceRecord,
    HypothesisRecord,
    InvestigationRecord,
    ToolCallLog,
)


def _dump(value: Any) -> Any:
    """Convert Pydantic models (or lists/dicts of them) to plain JSON-serializable dicts."""
    if hasattr(value, "model_dump"):
        return value.model_dump(mode="json")
    if isinstance(value, list):
        return [_dump(item) for item in value]
    if isinstance(value, dict):
        return {k: _dump(v) for k, v in value.items()}
    return value


def save_investigation_package(
    db: Session,
    *,
    request: Any,
    package: Any,
) -> InvestigationRecord:
    """
    Atomically persist Team B's full InvestigationPackage into PostgreSQL.

    Accepts either Pydantic contract instances (InvestigationRequest / InvestigationPackage)
    or equivalent plain dicts.
    """
    req_data = _dump(request)
    pkg_data = _dump(package)
    res = pkg_data["result"]

    investigation_id = res["investigation_id"]

    # Map Stage 6 HypothesisEvaluation records by hypothesis_id for quick lookup
    eval_by_hyp_id = {
        ev["hypothesis_id"]: ev for ev in res.get("hypothesis_evaluations", [])
    }

    inv = InvestigationRecord(
        investigation_id=investigation_id,
        signal_id=res["signal_id"],
        correlation_id=res.get("correlation_id"),
        schema_version=res["schema_version"],
        workflow_version=res["workflow_version"],
        prompt_version=res["prompt_version"],
        status=res["status"],
        incident_classification=res["incident_classification"],
        incident_classification_confidence=res["incident_classification_confidence"],
        diagnosis_evidence_strength=res["diagnosis_evidence_strength"],
        incident_summary=res["incident_summary"],
        affected_services=res.get("affected_services", []),
        started_at=res["started_at"],
        completed_at=res["completed_at"],
        total_latency_ms=res["total_latency_ms"],
        request_payload=req_data,
        triage_payload=res["triage"],
        plan_payload=res.get("plan"),
        investigation_timeline=res.get("investigation_timeline", []),
        evidence_validation=res.get("evidence_validation"),
        root_cause_analysis=res["root_cause_analysis"],
        recommendations=res.get("recommendations", []),
        risks_and_limitations=res.get("risks_and_limitations", []),
        stage_traces=res.get("stage_traces", []),
        model_usage=res.get("model_usage", {}),
        safety=res.get("safety", {}),
        partial_errors=res.get("partial_errors", []),
        metadata_json=res.get("metadata", {}),
        report_markdown=pkg_data["report_markdown"],
    )
    db.add(inv)

    for ev in res.get("evidence_collected", []):
        db.add(
            EvidenceRecord(
                evidence_id=f"{investigation_id}_{ev['evidence_id']}",
                investigation_id=investigation_id,
                operation_id=ev["operation_id"],
                source_name=ev["source_name"],
                source_type=ev["source_type"],
                service=ev.get("service"),
                timestamp_start=ev.get("timestamp_start"),
                timestamp_end=ev.get("timestamp_end"),
                retrieved_at=ev["retrieved_at"],
                query_metadata=ev.get("query_metadata", {}),
                redacted_content=ev.get("redacted_content", ""),
                structured_observation=ev.get("structured_observation", {}),
                content_hash=ev["content_hash"],
                freshness=ev.get("freshness", "UNKNOWN"),
                completeness=ev.get("completeness", "UNKNOWN"),
                collection_errors=ev.get("collection_errors", []),
                redaction_applied=ev.get("redaction_applied", False),
                redaction_counts=ev.get("redaction_counts", {}),
                injection_risk_detected=ev.get("injection_risk_detected", False),
                injection_flags=ev.get("injection_flags", []),
                is_duplicate=ev.get("is_duplicate", False),
                duplicate_of_evidence_id=ev.get("duplicate_of_evidence_id"),
                validation_issues=ev.get("validation_issues", []),
                is_valid=ev.get("is_valid", True),
            )
        )

    for gap in res.get("evidence_gaps", []):
        db.add(
            EvidenceGapRecord(
                gap_id=gap["gap_id"],
                investigation_id=investigation_id,
                operation_id=gap.get("operation_id"),
                source_type=gap.get("source_type"),
                source_name=gap["source_name"],
                reason=gap["reason"],
                detail=gap["detail"],
                is_critical=gap.get("is_critical", False),
                recorded_at=gap["recorded_at"],
            )
        )

    for hyp in res.get("hypotheses", []):
        db.add(
            HypothesisRecord(
                investigation_id=investigation_id,
                hypothesis_id=hyp["hypothesis_id"],
                description=hyp["description"],
                proposed_technical_mechanism=hyp["proposed_technical_mechanism"],
                affected_component=hyp["affected_component"],
                supporting_evidence_ids=hyp.get("supporting_evidence_ids", []),
                contradicting_evidence_ids=hyp.get("contradicting_evidence_ids", []),
                expected_observations=hyp.get("expected_observations", []),
                missing_evidence=hyp.get("missing_evidence", []),
                alternative_explanations=hyp.get("alternative_explanations", []),
                mechanism_plausibility=hyp.get("mechanism_plausibility", "MEDIUM"),
                temporal_correlation_only_risk=hyp.get("temporal_correlation_only_risk", False),
                evaluation=eval_by_hyp_id.get(hyp["hypothesis_id"]),
            )
        )

    for tc in res.get("tool_calls", []):
        db.add(
            ToolCallLog(
                investigation_id=investigation_id,
                operation_id=tc["operation_id"],
                source_type=tc["source_type"],
                source_name=tc["source_name"],
                started_at=tc["started_at"],
                latency_ms=tc["latency_ms"],
                attempts=tc["attempts"],
                succeeded=tc["succeeded"],
                items_returned=tc.get("items_returned", 0),
                error_type=tc.get("error_type"),
                error_message=tc.get("error_message"),
            )
        )

    db.commit()
    db.refresh(inv)
    return inv