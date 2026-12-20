"""Stage 1: Signal triage (deterministic-first, optional bounded LLM on ambiguity)."""

from __future__ import annotations

import json

from pydantic import BaseModel, ConfigDict

from agent_intelligence.config import InvestigationConfig
from agent_intelligence.contracts.enums import (
    ConfidenceLevel,
    SignalClassification,
    SignalSeverity,
    StageName,
)
from agent_intelligence.contracts.input import InvestigationRequest
from agent_intelligence.contracts.reasoning import TriageResult
from agent_intelligence.providers.base import BudgetExceededError, LLMRequest, ProviderError
from agent_intelligence.providers.budget import ManagedLLMClient
from agent_intelligence.safety.injection import wrap_untrusted_text
from agent_intelligence.safety.redaction import redact_structure, redact_text
from agent_intelligence.version import PROMPT_VERSION
from agent_intelligence.workflow.prompts import TRIAGE_SYSTEM_PROMPT

_BENIGN_FALSE_POSITIVE_TYPES = {
    "synthetic_probe",
    "healthcheck_drill",
    "canary_test",
    "scheduled_test_alert",
    "smoke_test",
}
_EXPLICIT_NON_PROD_ENVS = {"dev", "test", "staging", "sandbox", "qa"}
_PROD_ENVS = {"prod", "production", "prd", "live"}


class _LLMTriageOutput(BaseModel):
    model_config = ConfigDict(extra="ignore")
    classification: SignalClassification
    confidence: ConfidenceLevel = ConfidenceLevel.LOW
    rationale: str


def _strict_true(attributes: dict[str, object], key: str) -> bool:
    return attributes.get(key) is True


def run_triage(
    request: InvestigationRequest,
    config: InvestigationConfig,
    llm_client: ManagedLLMClient | None = None,
) -> tuple[TriageResult, list[str]]:
    """
    Classify the normalized signal as INCIDENT, LIKELY_FALSE_POSITIVE, or INDETERMINATE.
    - Never treats missing metadata as proof that no incident exists.
    - Never suppresses active customer_impact, slo_breach, or CRITICAL signals as false positives.
    - Redacts and untrusted-wraps signal summary and attributes before storing or sending to LLM.
    """
    signal = request.signal
    raw_attrs = signal.attributes or {}
    safe_attrs, _ = redact_structure(raw_attrs)
    safe_summary, _, _ = redact_text(signal.summary, max_chars=2000)
    errors: list[str] = []

    missing_fields: list[str] = []
    if not safe_summary.strip() and not raw_attrs:
        missing_fields.append("summary_or_attributes")
    if signal.severity == SignalSeverity.UNKNOWN:
        missing_fields.append("severity")
    if signal.environment.strip().lower() in ("", "unknown"):
        missing_fields.append("environment")
    if not request.available_sources:
        missing_fields.append("available_sources")

    sufficient_info = (
        bool(signal.signal_type and signal.affected_service)
        and signal.severity != SignalSeverity.UNKNOWN
        and bool(request.available_sources)
        and (bool(safe_summary.strip()) or bool(raw_attrs))
    )
    is_duplicate = bool(signal.duplicate_of_signal_id)

    env_lower = signal.environment.strip().lower()
    is_explicit_non_prod = env_lower in _EXPLICIT_NON_PROD_ENVS
    is_prod_like = env_lower in _PROD_ENVS
    has_active_impact = (
        _strict_true(raw_attrs, "customer_impact")
        or _strict_true(raw_attrs, "slo_breach")
        or signal.severity == SignalSeverity.CRITICAL
    )

    # Clear deterministic false positive checks based ONLY on strict boolean metadata,
    # NEVER suppressing CRITICAL severity, customer impact, SLO breach, or unknown/prod env.
    in_verified_maintenance = (
        (_strict_true(raw_attrs, "maintenance_window_active") or _strict_true(raw_attrs, "planned_maintenance"))
        and _strict_true(raw_attrs, "maintenance_window_verified")
    )
    is_strict_test_flag = any(
        _strict_true(raw_attrs, k) for k in ("is_test", "synthetic", "is_drill", "dry_run")
    )
    approved_fp_override = _strict_true(raw_attrs, "verified_false_positive")
    test_type_match = signal.signal_type.strip().lower() in _BENIGN_FALSE_POSITIVE_TYPES and is_explicit_non_prod

    can_early_exit_fp = (not has_active_impact) and (
        approved_fp_override
        or in_verified_maintenance
        or (is_strict_test_flag and is_explicit_non_prod)
        or test_type_match
    )

    if can_early_exit_fp:
        reasons: list[str] = []
        if approved_fp_override:
            reasons.append("metadata strictly marks verified_false_positive=True (no active impact)")
        if in_verified_maintenance:
            reasons.append("verified active planned maintenance window (no active impact)")
        if is_strict_test_flag and is_explicit_non_prod:
            reasons.append(f"explicit synthetic/test flag in non-production environment '{signal.environment}'")
        if test_type_match:
            reasons.append(f"signal type '{signal.signal_type}' in non-production environment '{signal.environment}'")

        reason_text = "; ".join(reasons)
        return (
            TriageResult(
                signal_type=signal.signal_type,
                affected_service=signal.affected_service,
                severity=signal.severity,
                timestamp=signal.timestamp.isoformat(),
                relevant_attributes=safe_attrs if isinstance(safe_attrs, dict) else {},
                sufficient_information=sufficient_info,
                classification=SignalClassification.LIKELY_FALSE_POSITIVE,
                classification_confidence=ConfidenceLevel.HIGH,
                classification_rationale=f"Early exit warranted: {reason_text}.",
                early_exit=True,
                early_exit_reason=reason_text,
                is_duplicate_signal=is_duplicate,
                missing_signal_fields=missing_fields,
                triage_mode="deterministic",
            ),
            errors,
        )

    # Clear deterministic genuine incident criteria.
    if signal.severity in (SignalSeverity.HIGH, SignalSeverity.CRITICAL) and (
        is_prod_like or _strict_true(raw_attrs, "slo_breach") or _strict_true(raw_attrs, "customer_impact")
    ):
        dup_note = (
            f" Note: marked as duplicate of '{signal.duplicate_of_signal_id}'." if is_duplicate else ""
        )
        return (
            TriageResult(
                signal_type=signal.signal_type,
                affected_service=signal.affected_service,
                severity=signal.severity,
                timestamp=signal.timestamp.isoformat(),
                relevant_attributes=safe_attrs if isinstance(safe_attrs, dict) else {},
                sufficient_information=sufficient_info,
                classification=SignalClassification.INCIDENT,
                classification_confidence=ConfidenceLevel.HIGH,
                classification_rationale=(
                    f"Severity is {signal.severity.value} in environment '{signal.environment}' "
                    f"with active impact indicators.{dup_note}"
                ),
                early_exit=False,
                is_duplicate_signal=is_duplicate,
                missing_signal_fields=missing_fields,
                triage_mode="deterministic",
            ),
            errors,
        )

    # Missing evidence / sparse metadata -> INDETERMINATE (never treated as benign).
    if not sufficient_info:
        return (
            TriageResult(
                signal_type=signal.signal_type,
                affected_service=signal.affected_service,
                severity=signal.severity,
                timestamp=signal.timestamp.isoformat(),
                relevant_attributes=safe_attrs if isinstance(safe_attrs, dict) else {},
                sufficient_information=False,
                classification=SignalClassification.INDETERMINATE,
                classification_confidence=ConfidenceLevel.LOW,
                classification_rationale=(
                    f"Missing key signal fields ({', '.join(missing_fields)}). "
                    "Missing information is not treated as proof that no incident exists."
                ),
                early_exit=False,
                is_duplicate_signal=is_duplicate,
                missing_signal_fields=missing_fields,
                triage_mode="deterministic",
            ),
            errors,
        )

    # Ambiguous MEDIUM/LOW or unknown-env signal: optionally consult LLM.
    if config.allow_llm_triage_on_ambiguity and llm_client is not None:
        safe_attrs_json = json.dumps(safe_attrs, sort_keys=True, default=str)[:1500]
        user_prompt = (
            f"signal_type={signal.signal_type}\n"
            f"affected_service={signal.affected_service}\n"
            f"severity={signal.severity.value}\n"
            f"environment={signal.environment}\n"
            f"timestamp={signal.timestamp.isoformat()}\n"
            f"duplicate_of={signal.duplicate_of_signal_id}\n"
            f"{wrap_untrusted_text('signal_attributes', safe_attrs_json)}\n"
            f"{wrap_untrusted_text('signal_summary', safe_summary)}"
        )
        try:
            llm_out = llm_client.generate_structured(
                LLMRequest(
                    stage=StageName.TRIAGE,
                    system_prompt=TRIAGE_SYSTEM_PROMPT,
                    user_prompt=user_prompt,
                    prompt_version=PROMPT_VERSION,
                    max_completion_tokens=300,
                ),
                _LLMTriageOutput,
            )
            # Safety rule: never allow LLM alone to early-exit as false positive without deterministic metadata.
            return (
                TriageResult(
                    signal_type=signal.signal_type,
                    affected_service=signal.affected_service,
                    severity=signal.severity,
                    timestamp=signal.timestamp.isoformat(),
                    relevant_attributes=safe_attrs if isinstance(safe_attrs, dict) else {},
                    sufficient_information=sufficient_info,
                    classification=llm_out.classification,
                    classification_confidence=llm_out.confidence,
                    classification_rationale=llm_out.rationale,
                    early_exit=False,
                    is_duplicate_signal=is_duplicate,
                    missing_signal_fields=missing_fields,
                    triage_mode="llm_assisted",
                ),
                errors,
            )
        except (ProviderError, BudgetExceededError) as exc:
            errors.append(f"triage_llm_failed: {exc}")

    classification = (
        SignalClassification.INCIDENT
        if signal.severity in (SignalSeverity.HIGH, SignalSeverity.CRITICAL)
        else SignalClassification.INDETERMINATE
    )
    confidence = (
        ConfidenceLevel.MEDIUM
        if signal.severity in (SignalSeverity.HIGH, SignalSeverity.CRITICAL, SignalSeverity.MEDIUM)
        else ConfidenceLevel.LOW
    )
    return (
        TriageResult(
            signal_type=signal.signal_type,
            affected_service=signal.affected_service,
            severity=signal.severity,
            timestamp=signal.timestamp.isoformat(),
            relevant_attributes=safe_attrs if isinstance(safe_attrs, dict) else {},
            sufficient_information=sufficient_info,
            classification=classification,
            classification_confidence=confidence,
            classification_rationale=(
                f"Ambiguous signal (severity={signal.severity.value}, env={signal.environment}); "
                "proceeding with bounded read-only investigation."
            ),
            early_exit=False,
            is_duplicate_signal=is_duplicate,
            missing_signal_fields=missing_fields,
            triage_mode="deterministic",
        ),
        errors,
    )
