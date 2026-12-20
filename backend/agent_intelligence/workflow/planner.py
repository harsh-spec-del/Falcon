"""Stage 2: Bounded investigation planning restricted to approved read-only operations."""

from __future__ import annotations

from datetime import timedelta

from pydantic import BaseModel, ConfigDict, Field

from agent_intelligence.config import InvestigationConfig
from agent_intelligence.contracts.enums import SourceType, StageName
from agent_intelligence.contracts.evidence import InvestigationPlan, PlannedOperation, TimeWindow
from agent_intelligence.contracts.input import InvestigationRequest
from agent_intelligence.contracts.reasoning import TriageResult
from agent_intelligence.providers.base import BudgetExceededError, LLMRequest, ProviderError
from agent_intelligence.providers.budget import ManagedLLMClient
from agent_intelligence.tools.registry import APPROVED_OPERATIONS, SOURCE_TYPE_TO_OPERATION, is_approved_operation
from agent_intelligence.version import PROMPT_VERSION
from agent_intelligence.workflow.prompts import PLAN_SYSTEM_PROMPT


class _LLMPlanSelection(BaseModel):
    model_config = ConfigDict(extra="ignore")
    selected_operation_ids: list[str] = Field(default_factory=list)
    notes: list[str] = Field(default_factory=list)


def _priority_boost_for_signal(signal_type: str, source_type: SourceType) -> int:
    """Generic category-based priority hints (no hardcoded incident names or root causes)."""
    st = signal_type.lower()
    if any(k in st for k in ("latency", "slow", "timeout")):
        if source_type in (SourceType.DISTRIBUTED_TRACES, SourceType.METRICS, SourceType.DEPENDENCY_GRAPH):
            return -1
    if any(k in st for k in ("error", "exception", "5xx", "failure", "crash")):
        if source_type in (SourceType.APPLICATION_LOGS, SourceType.DEPLOYMENT_HISTORY, SourceType.DISTRIBUTED_TRACES):
            return -1
    if any(k in st for k in ("cpu", "memory", "oom", "disk", "saturation", "queue")):
        if source_type in (SourceType.METRICS, SourceType.DEPLOYMENT_HISTORY, SourceType.SERVICE_METADATA):
            return -1
    if any(k in st for k in ("deploy", "release", "regression", "config")):
        if source_type in (SourceType.DEPLOYMENT_HISTORY, SourceType.GIT_METADATA):
            return -1
    return 0


def build_investigation_plan(
    request: InvestigationRequest,
    triage: TriageResult,
    config: InvestigationConfig,
    llm_client: ManagedLLMClient | None = None,
) -> tuple[InvestigationPlan, list[str]]:
    """Create a bounded read-only plan over Team C's declared available sources."""
    errors: list[str] = []
    lookback = request.lookback_minutes or config.default_lookback_minutes
    lookahead = request.lookahead_minutes if request.lookahead_minutes is not None else config.default_lookahead_minutes

    window = TimeWindow(
        start=request.signal.timestamp - timedelta(minutes=lookback),
        end=request.signal.timestamp + timedelta(minutes=lookahead),
    )

    skipped_sources: list[str] = []
    candidate_ops: list[PlannedOperation] = []

    for src in request.available_sources:
        approved = SOURCE_TYPE_TO_OPERATION.get(src.source_type)
        if approved is None or not approved.read_only:
            skipped_sources.append(f"{src.source_name} (unapproved source type {src.source_type.value})")
            continue
        if not src.available:
            skipped_sources.append(f"{src.source_name} (marked unavailable by gateway)")
            continue
        adj_priority = max(1, min(5, approved.default_priority + _priority_boost_for_signal(triage.signal_type, src.source_type)))
        candidate_ops.append(
            PlannedOperation(
                operation_id=approved.operation_id,
                source_type=src.source_type,
                source_name=src.source_name,
                service=request.signal.affected_service,
                time_window=window,
                filters={"signal_type": request.signal.signal_type, "environment": request.signal.environment},
                rationale=approved.description,
                priority=adj_priority,
                is_critical=approved.critical_for_diagnosis,
            )
        )

    # Deduplicate by (operation_id, source_name) and sort deterministically by priority then id.
    seen: set[tuple[str, str]] = set()
    unique_ops: list[PlannedOperation] = []
    for op in sorted(candidate_ops, key=lambda o: (o.priority, o.operation_id, o.source_name)):
        key = (op.operation_id, op.source_name)
        if key not in seen:
            seen.add(key)
            unique_ops.append(op)

    planning_mode = "deterministic"
    notes: list[str] = []
    rejected_llm_ops: list[str] = []

    if config.allow_llm_plan_refinement and llm_client is not None and unique_ops:
        available_ids = [op.operation_id for op in unique_ops]
        user_prompt = (
            f"signal_type={triage.signal_type}\n"
            f"affected_service={triage.affected_service}\n"
            f"severity={triage.severity.value}\n"
            f"available_approved_operations={available_ids}\n"
            f"max_operations={config.max_tool_calls}\n"
            f"descriptions={ {oid: APPROVED_OPERATIONS[oid].description for oid in available_ids} }"
        )
        try:
            selection = llm_client.generate_structured(
                LLMRequest(
                    stage=StageName.PLANNING,
                    system_prompt=PLAN_SYSTEM_PROMPT,
                    user_prompt=user_prompt,
                    prompt_version=PROMPT_VERSION,
                    max_completion_tokens=400,
                ),
                _LLMPlanSelection,
            )
            allowed_set = set(available_ids)
            accepted: list[str] = []
            for oid in selection.selected_operation_ids:
                if is_approved_operation(oid) and oid in allowed_set:
                    accepted.append(oid)
                else:
                    rejected_llm_ops.append(oid)
            if accepted:
                accepted_set = set(accepted)
                # Always keep critical operations if available.
                unique_ops = [op for op in unique_ops if op.operation_id in accepted_set or op.is_critical]
                planning_mode = "llm_refined"
                notes.extend(selection.notes)
        except (ProviderError, BudgetExceededError) as exc:
            errors.append(f"planning_llm_failed: {exc}")
            notes.append("Reverted to deterministic planning after LLM failure.")

    if not request.available_sources:
        notes.append("No evidence sources were declared available in the investigation request.")

    bounded_ops = unique_ops[: config.max_tool_calls]
    if len(unique_ops) > config.max_tool_calls:
        for extra in unique_ops[config.max_tool_calls :]:
            skipped_sources.append(f"{extra.source_name} (exceeds max_tool_calls={config.max_tool_calls})")

    return (
        InvestigationPlan(
            investigation_id=request.investigation_id,
            time_window=window,
            operations=bounded_ops,
            skipped_sources=skipped_sources,
            rejected_llm_operations=rejected_llm_ops,
            planning_mode=planning_mode,
            notes=notes,
        ),
        errors,
    )
