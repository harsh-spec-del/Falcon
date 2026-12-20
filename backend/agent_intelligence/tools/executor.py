"""Stage 3: Bounded, parallel, read-only evidence collector with provenance & safety hardening."""

from __future__ import annotations

import hashlib
import time
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError, as_completed
from datetime import datetime, timezone
from uuid import uuid4

from agent_intelligence.config import InvestigationConfig
from agent_intelligence.contracts.enums import (
    EvidenceFreshness,
    EvidenceGapReason,
)
from agent_intelligence.contracts.evidence import (
    EvidenceGap,
    EvidenceItem,
    InvestigationPlan,
    PlannedOperation,
    RawEvidenceRecord,
    ToolCallRecord,
)
from agent_intelligence.contracts.gateway import CancellationToken, GatewayError, ReadOnlyEvidenceGateway
from agent_intelligence.safety.injection import detect_prompt_injection
from agent_intelligence.safety.redaction import compute_content_hash, redact_structure, redact_text
from agent_intelligence.tools.registry import is_approved_operation


def _compute_freshness(
    record: RawEvidenceRecord,
    reference_time: datetime,
    config: InvestigationConfig,
) -> EvidenceFreshness:
    ts = record.timestamp_end or record.timestamp_start
    if ts is None:
        return EvidenceFreshness.UNKNOWN
    age_minutes = (reference_time - ts).total_seconds() / 60.0
    if age_minutes < -5.0:
        return EvidenceFreshness.UNKNOWN
    if age_minutes <= config.evidence_aging_after_minutes:
        return EvidenceFreshness.FRESH
    if age_minutes <= config.evidence_stale_after_minutes:
        return EvidenceFreshness.AGING
    return EvidenceFreshness.STALE


def _sleep_with_cancel(duration: float, cancellation: CancellationToken | None) -> bool:
    """Sleep in small slices; return True if cancelled during sleep."""
    deadline = time.monotonic() + max(0.0, duration)
    while time.monotonic() < deadline:
        if cancellation is not None and cancellation.is_cancelled:
            return True
        remaining = deadline - time.monotonic()
        time.sleep(min(0.02, max(0.0, remaining)))
    return cancellation is not None and cancellation.is_cancelled


def _harden_record(
    *,
    raw: RawEvidenceRecord,
    investigation_id: str,
    operation: PlannedOperation,
    retrieved_at: datetime,
    reference_time: datetime,
    config: InvestigationConfig,
    seq: int,
) -> EvidenceItem:
    redacted_content, content_redacted, text_counts = redact_text(
        raw.content, max_chars=config.evidence_max_content_chars
    )
    redacted_struct, struct_counts = redact_structure(raw.structured_observation)
    merged_counts = dict(text_counts)
    for k, v in struct_counts.items():
        merged_counts[k] = merged_counts.get(k, 0) + v

    inj_flags = detect_prompt_injection(redacted_content)
    if redacted_struct:
        inj_flags.extend(detect_prompt_injection(str(redacted_struct)))
    inj_flags = sorted(set(inj_flags))

    src_slug = hashlib.sha1(operation.source_name.encode("utf-8")).hexdigest()[:6]
    evidence_id = raw.evidence_id or f"ev-{operation.operation_id}-{src_slug}-{seq}"
    content_hash = compute_content_hash(redacted_content, redacted_struct)
    freshness = _compute_freshness(raw, reference_time, config)

    issues: list[str] = []
    if raw.investigation_id and raw.investigation_id != investigation_id:
        issues.append(
            f"Record investigation_id '{raw.investigation_id}' does not match '{investigation_id}'"
        )
    if raw.source_type != operation.source_type:
        issues.append(
            f"Record source_type '{raw.source_type.value}' does not match planned '{operation.source_type.value}'"
        )

    return EvidenceItem(
        evidence_id=evidence_id,
        investigation_id=investigation_id,
        operation_id=operation.operation_id,
        source_name=raw.source_name or operation.source_name,
        source_type=raw.source_type,
        service=raw.service or operation.service,
        timestamp_start=raw.timestamp_start,
        timestamp_end=raw.timestamp_end,
        retrieved_at=retrieved_at,
        query_metadata={
            "operation_id": operation.operation_id,
            "service": operation.service,
            "window_start": operation.time_window.start.isoformat(),
            "window_end": operation.time_window.end.isoformat(),
            "filters": operation.filters,
            **(raw.query_metadata or {}),
        },
        redacted_content=redacted_content,
        structured_observation=redacted_struct if isinstance(redacted_struct, dict) else {},
        content_hash=content_hash,
        freshness=freshness,
        completeness=raw.completeness,
        collection_errors=list(raw.collection_errors),
        redaction_applied=content_redacted or any(k not in ("truncated", "truncated_list") for k in struct_counts),
        redaction_counts=merged_counts,
        injection_risk_detected=bool(inj_flags),
        injection_flags=inj_flags,
        validation_issues=issues,
    )


def _execute_single_operation(
    *,
    gateway: ReadOnlyEvidenceGateway,
    investigation_id: str,
    operation: PlannedOperation,
    reference_time: datetime,
    config: InvestigationConfig,
    cancellation: CancellationToken | None,
) -> tuple[list[EvidenceItem], list[EvidenceGap], ToolCallRecord]:
    started_at = datetime.now(timezone.utc)
    start_perf = time.perf_counter()

    if not is_approved_operation(operation.operation_id):
        latency_ms = round((time.perf_counter() - start_perf) * 1000.0, 2)
        gap = EvidenceGap(
            gap_id=f"gap-{uuid4().hex[:8]}",
            operation_id=operation.operation_id,
            source_type=operation.source_type,
            source_name=operation.source_name,
            reason=EvidenceGapReason.PERMISSION_DENIED,
            detail=f"Rejected unapproved operation '{operation.operation_id}'.",
            is_critical=operation.is_critical,
        )
        call = ToolCallRecord(
            operation_id=operation.operation_id,
            source_type=operation.source_type,
            source_name=operation.source_name,
            started_at=started_at,
            latency_ms=latency_ms,
            attempts=1,
            succeeded=False,
            error_type="PermissionDenied",
            error_message=gap.detail,
        )
        return [], [gap], call

    max_attempts = 1 + config.tool_max_retries
    last_error: str | None = None
    last_error_type: str | None = None
    last_gap_reason = EvidenceGapReason.GATEWAY_ERROR
    attempts_made = 0

    for attempt in range(1, max_attempts + 1):
        if cancellation is not None and cancellation.is_cancelled:
            last_error = cancellation.reason or "Cancelled before tool call."
            last_error_type = "Cancelled"
            last_gap_reason = EvidenceGapReason.CANCELLED
            attempts_made = max(attempts_made, attempt)
            break

        attempts_made = attempt
        inner = ThreadPoolExecutor(max_workers=1)
        timed_out = False
        try:
            future = inner.submit(
                gateway.execute_read_only,
                investigation_id,
                operation,
                config.tool_timeout_seconds,
            )
            raw_records = future.result(timeout=config.tool_timeout_seconds)

            latency_ms = round((time.perf_counter() - start_perf) * 1000.0, 2)
            retrieved_at = datetime.now(timezone.utc)

            if not raw_records:
                gap = EvidenceGap(
                    gap_id=f"gap-{uuid4().hex[:8]}",
                    operation_id=operation.operation_id,
                    source_type=operation.source_type,
                    source_name=operation.source_name,
                    reason=EvidenceGapReason.EMPTY_RESULT,
                    detail="Read-only query succeeded but returned no records for the time window.",
                    is_critical=operation.is_critical,
                )
                call = ToolCallRecord(
                    operation_id=operation.operation_id,
                    source_type=operation.source_type,
                    source_name=operation.source_name,
                    started_at=started_at,
                    latency_ms=latency_ms,
                    attempts=attempts_made,
                    succeeded=True,
                    items_returned=0,
                )
                return [], [gap], call

            items: list[EvidenceItem] = []
            gaps: list[EvidenceGap] = []
            for idx, rec in enumerate(raw_records, start=1):
                try:
                    validated = RawEvidenceRecord.model_validate(rec)
                except Exception as exc:
                    err_text, _, _ = redact_text(str(exc), max_chars=400)
                    gaps.append(
                        EvidenceGap(
                            gap_id=f"gap-{uuid4().hex[:8]}",
                            operation_id=operation.operation_id,
                            source_type=operation.source_type,
                            source_name=operation.source_name,
                            reason=EvidenceGapReason.INVALID_RESPONSE,
                            detail=f"Malformed record dropped from source: {err_text}",
                            is_critical=operation.is_critical,
                        )
                    )
                    continue
                items.append(
                    _harden_record(
                        raw=validated,
                        investigation_id=investigation_id,
                        operation=operation,
                        retrieved_at=retrieved_at,
                        reference_time=reference_time,
                        config=config,
                        seq=idx,
                    )
                )

            call = ToolCallRecord(
                operation_id=operation.operation_id,
                source_type=operation.source_type,
                source_name=operation.source_name,
                started_at=started_at,
                latency_ms=latency_ms,
                attempts=attempts_made,
                succeeded=True,
                items_returned=len(items),
            )
            return items, gaps, call

        except (FuturesTimeoutError, TimeoutError):
            timed_out = True
            # Non-blocking shutdown so timed-out threads do NOT stall the orchestrator.
            # NOTE: Python threads cannot be forcibly killed; the gateway implementation
            # must also respect `timeout_seconds` internally for true socket cancellation.
            inner.shutdown(wait=False, cancel_futures=True)
            last_error = f"Timed out after {config.tool_timeout_seconds}s"
            last_error_type = "TimeoutError"
            last_gap_reason = EvidenceGapReason.TIMEOUT
            if attempt < max_attempts:
                if _sleep_with_cancel(config.tool_retry_backoff_seconds * attempt, cancellation):
                    last_error = cancellation.reason if cancellation else "Cancelled during retry backoff."
                    last_error_type = "Cancelled"
                    last_gap_reason = EvidenceGapReason.CANCELLED
                    break
                continue
        except GatewayError as exc:
            err_text, _, _ = redact_text(str(exc), max_chars=500)
            last_error = err_text
            last_error_type = "GatewayError"
            last_gap_reason = (
                EvidenceGapReason[exc.reason]
                if exc.reason in EvidenceGapReason.__members__
                else EvidenceGapReason.GATEWAY_ERROR
            )
            if exc.transient and attempt < max_attempts:
                if _sleep_with_cancel(config.tool_retry_backoff_seconds * attempt, cancellation):
                    last_error = cancellation.reason if cancellation else "Cancelled during retry backoff."
                    last_error_type = "Cancelled"
                    last_gap_reason = EvidenceGapReason.CANCELLED
                    break
                continue
            break
        except Exception as exc:
            err_text, _, _ = redact_text(str(exc), max_chars=500)
            last_error = err_text
            last_error_type = type(exc).__name__
            last_gap_reason = EvidenceGapReason.GATEWAY_ERROR
            break
        finally:
            if not timed_out:
                inner.shutdown(wait=False, cancel_futures=True)

    latency_ms = round((time.perf_counter() - start_perf) * 1000.0, 2)
    gap = EvidenceGap(
        gap_id=f"gap-{uuid4().hex[:8]}",
        operation_id=operation.operation_id,
        source_type=operation.source_type,
        source_name=operation.source_name,
        reason=last_gap_reason,
        detail=last_error or "Unknown gateway failure",
        is_critical=operation.is_critical,
    )
    call = ToolCallRecord(
        operation_id=operation.operation_id,
        source_type=operation.source_type,
        source_name=operation.source_name,
        started_at=started_at,
        latency_ms=latency_ms,
        attempts=max(1, attempts_made),
        succeeded=False,
        error_type=last_error_type,
        error_message=last_error,
    )
    return [], [gap], call


def collect_evidence(
    *,
    plan: InvestigationPlan,
    gateway: ReadOnlyEvidenceGateway,
    reference_time: datetime,
    config: InvestigationConfig,
    cancellation: CancellationToken | None = None,
) -> tuple[list[EvidenceItem], list[EvidenceGap], list[ToolCallRecord]]:
    """
    Execute planned read-only operations in bounded parallel batches.
    Keyed by operation index so multiple sources of the same SourceType never overwrite each other.
    """
    items: list[EvidenceItem] = []
    gaps: list[EvidenceGap] = []
    calls: list[ToolCallRecord] = []

    ops = plan.operations[: config.max_tool_calls]
    if len(plan.operations) > config.max_tool_calls:
        for skipped in plan.operations[config.max_tool_calls :]:
            gaps.append(
                EvidenceGap(
                    gap_id=f"gap-{uuid4().hex[:8]}",
                    operation_id=skipped.operation_id,
                    source_type=skipped.source_type,
                    source_name=skipped.source_name,
                    reason=EvidenceGapReason.BUDGET_EXHAUSTED,
                    detail=f"Skipped because max_tool_calls ({config.max_tool_calls}) was reached.",
                    is_critical=skipped.is_critical,
                )
            )

    if not ops:
        return items, gaps, calls

    workers = min(config.max_parallel_tool_calls, len(ops))
    results_by_idx: dict[int, tuple[list[EvidenceItem], list[EvidenceGap], ToolCallRecord]] = {}

    pool = ThreadPoolExecutor(max_workers=workers)
    try:
        future_map = {
            pool.submit(
                _execute_single_operation,
                gateway=gateway,
                investigation_id=plan.investigation_id,
                operation=op,
                reference_time=reference_time,
                config=config,
                cancellation=cancellation,
            ): idx
            for idx, op in enumerate(ops)
        }
        for future in as_completed(future_map):
            idx = future_map[future]
            results_by_idx[idx] = future.result()
    finally:
        # Don't hang on any detached timed-out worker thread.
        pool.shutdown(wait=False, cancel_futures=True)

    for idx in range(len(ops)):
        op_items, op_gaps, op_call = results_by_idx[idx]
        items.extend(op_items)
        gaps.extend(op_gaps)
        calls.append(op_call)

    return items, gaps, calls
