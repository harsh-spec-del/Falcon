"""Approved read-only operation registry (allowlist). Never permits state-changing tools."""

from __future__ import annotations

from dataclasses import dataclass

from agent_intelligence.contracts.enums import SourceType


@dataclass(frozen=True)
class ApprovedOperation:
    """Metadata describing one approved read-only investigation operation."""

    operation_id: str
    source_type: SourceType
    description: str
    default_priority: int
    critical_for_diagnosis: bool = False
    read_only: bool = True


APPROVED_OPERATIONS: dict[str, ApprovedOperation] = {
    "read_app_logs": ApprovedOperation(
        operation_id="read_app_logs",
        source_type=SourceType.APPLICATION_LOGS,
        description="Read application logs for the affected service within the investigation window.",
        default_priority=1,
        critical_for_diagnosis=True,
    ),
    "read_metrics": ApprovedOperation(
        operation_id="read_metrics",
        source_type=SourceType.METRICS,
        description="Read time-series metrics (latency, error rate, saturation, throughput).",
        default_priority=1,
        critical_for_diagnosis=True,
    ),
    "read_traces": ApprovedOperation(
        operation_id="read_traces",
        source_type=SourceType.DISTRIBUTED_TRACES,
        description="Read distributed trace spans for failing or slow requests.",
        default_priority=2,
        critical_for_diagnosis=False,
    ),
    "read_deployments": ApprovedOperation(
        operation_id="read_deployments",
        source_type=SourceType.DEPLOYMENT_HISTORY,
        description="Read recent deployments and release events for the service.",
        default_priority=2,
        critical_for_diagnosis=False,
    ),
    "read_git_metadata": ApprovedOperation(
        operation_id="read_git_metadata",
        source_type=SourceType.GIT_METADATA,
        description="Read commit/PR metadata correlated with recent deployments.",
        default_priority=3,
        critical_for_diagnosis=False,
    ),
    "read_incident_tickets": ApprovedOperation(
        operation_id="read_incident_tickets",
        source_type=SourceType.INCIDENT_TICKETS,
        description="Read related incident tickets, maintenance windows, or known issues.",
        default_priority=3,
        critical_for_diagnosis=False,
    ),
    "read_service_metadata": ApprovedOperation(
        operation_id="read_service_metadata",
        source_type=SourceType.SERVICE_METADATA,
        description="Read service ownership, tier, SLO, and runtime metadata.",
        default_priority=3,
        critical_for_diagnosis=False,
    ),
    "read_dependencies": ApprovedOperation(
        operation_id="read_dependencies",
        source_type=SourceType.DEPENDENCY_GRAPH,
        description="Read upstream and downstream service dependency topology.",
        default_priority=2,
        critical_for_diagnosis=False,
    ),
    "read_related_alerts": ApprovedOperation(
        operation_id="read_related_alerts",
        source_type=SourceType.RELATED_ALERTS,
        description="Read concurrent or related alerts across adjacent services.",
        default_priority=2,
        critical_for_diagnosis=False,
    ),
}

SOURCE_TYPE_TO_OPERATION: dict[SourceType, ApprovedOperation] = {
    op.source_type: op for op in APPROVED_OPERATIONS.values()
}


def is_approved_operation(operation_id: str) -> bool:
    """Strict allowlist check — rejects any invented, unknown, or non-read-only operation."""
    op = APPROVED_OPERATIONS.get(operation_id)
    return op is not None and op.read_only
