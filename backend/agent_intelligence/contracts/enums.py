"""Enumerations shared across Team B's investigation contracts."""

from __future__ import annotations

from enum import Enum


class SignalSeverity(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"
    UNKNOWN = "UNKNOWN"


class SignalClassification(str, Enum):
    INCIDENT = "INCIDENT"
    LIKELY_FALSE_POSITIVE = "LIKELY_FALSE_POSITIVE"
    INDETERMINATE = "INDETERMINATE"


class ConfidenceLevel(str, Enum):
    """Qualitative confidence for signal classification (distinct from RCA evidence strength)."""

    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


class EvidenceStrength(str, Enum):
    """Qualitative evidence strength for hypotheses & diagnosis (not a calibrated probability)."""

    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


class RiskLevel(str, Enum):
    """Qualitative risk level for advisory remediation recommendations."""

    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


class SourceType(str, Enum):
    """Approved read-only evidence source categories."""

    APPLICATION_LOGS = "application_logs"
    METRICS = "metrics"
    DISTRIBUTED_TRACES = "distributed_traces"
    DEPLOYMENT_HISTORY = "deployment_history"
    GIT_METADATA = "git_metadata"
    INCIDENT_TICKETS = "incident_tickets"
    SERVICE_METADATA = "service_metadata"
    DEPENDENCY_GRAPH = "dependency_graph"
    RELATED_ALERTS = "related_alerts"


class EvidenceFreshness(str, Enum):
    FRESH = "FRESH"
    AGING = "AGING"
    STALE = "STALE"
    UNKNOWN = "UNKNOWN"


class EvidenceCompleteness(str, Enum):
    COMPLETE = "COMPLETE"
    PARTIAL = "PARTIAL"
    TRUNCATED = "TRUNCATED"
    EMPTY = "EMPTY"
    UNKNOWN = "UNKNOWN"


class EvidenceGapReason(str, Enum):
    SOURCE_UNAVAILABLE = "SOURCE_UNAVAILABLE"
    TIMEOUT = "TIMEOUT"
    PERMISSION_DENIED = "PERMISSION_DENIED"
    EMPTY_RESULT = "EMPTY_RESULT"
    INVALID_RESPONSE = "INVALID_RESPONSE"
    BUDGET_EXHAUSTED = "BUDGET_EXHAUSTED"
    CANCELLED = "CANCELLED"
    GATEWAY_ERROR = "GATEWAY_ERROR"


class DiagnosisStatus(str, Enum):
    ROOT_CAUSE_IDENTIFIED = "ROOT_CAUSE_IDENTIFIED"
    INCONCLUSIVE = "INCONCLUSIVE"
    NO_INCIDENT_EARLY_EXIT = "NO_INCIDENT_EARLY_EXIT"
    PARTIAL_FAILURE = "PARTIAL_FAILURE"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"


class InvestigationStatus(str, Enum):
    COMPLETED = "COMPLETED"
    EARLY_EXIT = "EARLY_EXIT"
    PARTIAL = "PARTIAL"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"


class CausalLinkType(str, Enum):
    CAUSAL = "CAUSAL"
    CONTRIBUTING = "CONTRIBUTING"
    SYMPTOM = "SYMPTOM"
    CORRELATED_ONLY = "CORRELATED_ONLY"


class AdvisoryActionType(str, Enum):
    """Strictly advisory action categories — never executable commands."""

    INVESTIGATE_FURTHER = "INVESTIGATE_FURTHER"
    ROLLBACK_REVIEW = "ROLLBACK_REVIEW"
    CONFIG_AUDIT = "CONFIG_AUDIT"
    DEPENDENCY_CHECK = "DEPENDENCY_CHECK"
    CAPACITY_REVIEW = "CAPACITY_REVIEW"
    TRAFFIC_MITIGATION_REVIEW = "TRAFFIC_MITIGATION_REVIEW"
    HOTFIX_REVIEW = "HOTFIX_REVIEW"
    DATA_INTEGRITY_CHECK = "DATA_INTEGRITY_CHECK"
    ALERT_TUNING_REVIEW = "ALERT_TUNING_REVIEW"
    MONITOR_AND_ESCALATE = "MONITOR_AND_ESCALATE"
    OTHER_ADVISORY = "OTHER_ADVISORY"


class StageName(str, Enum):
    TRIAGE = "stage_1_triage"
    PLANNING = "stage_2_planning"
    COLLECTION = "stage_3_collection"
    VALIDATION = "stage_4_validation"
    HYPOTHESIS_GENERATION = "stage_5_hypothesis_generation"
    HYPOTHESIS_EVALUATION = "stage_6_hypothesis_evaluation"
    ROOT_CAUSE_ANALYSIS = "stage_7_root_cause_analysis"
    RECOMMENDATIONS = "stage_8_recommendations"
    FINAL_PACKAGE = "stage_9_final_package"
