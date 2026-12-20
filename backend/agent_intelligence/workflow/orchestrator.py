"""Bounded, deterministic 9-stage investigation orchestrator (Team B core entrypoint)."""

from __future__ import annotations

import time
from datetime import datetime, timezone

from agent_intelligence.config import InvestigationConfig
from agent_intelligence.contracts.enums import (
    DiagnosisStatus,
    EvidenceStrength,
    InvestigationStatus,
    StageName,
)
from agent_intelligence.contracts.evidence import EvidenceGap, EvidenceItem, EvidenceValidationReport, InvestigationPlan, ToolCallRecord
from agent_intelligence.contracts.gateway import CancellationToken, ReadOnlyEvidenceGateway
from agent_intelligence.contracts.input import InvestigationRequest
from agent_intelligence.contracts.output import (
    InvestigationPackage,
    InvestigationResult,
    SafetyAttestation,
    StageTrace,
    TimelineEntry,
)
from agent_intelligence.contracts.reasoning import (
    Hypothesis,
    HypothesisEvaluation,
    RemediationRecommendation,
    RootCauseAnalysis,
)
from agent_intelligence.logging_utils import get_logger, log_event
from agent_intelligence.providers.base import LLMProvider
from agent_intelligence.providers.budget import ManagedLLMClient
from agent_intelligence.tools.executor import collect_evidence
from agent_intelligence.tools.registry import is_approved_operation
from agent_intelligence.workflow.evaluator import evaluate_hypotheses
from agent_intelligence.workflow.hypotheses import generate_hypotheses
from agent_intelligence.workflow.planner import build_investigation_plan
from agent_intelligence.workflow.rca import run_root_cause_analysis
from agent_intelligence.workflow.recommendations import generate_recommendations
from agent_intelligence.workflow.reporter import render_markdown_report
from agent_intelligence.workflow.triage import run_triage
from agent_intelligence.workflow.validator import validate_evidence

logger = get_logger("agent_intelligence.orchestrator")


def _build_timeline(
    request: InvestigationRequest,
    evidence: list[EvidenceItem],
    gaps: list[EvidenceGap],
    stage_traces: list[StageTrace],
) -> list[TimelineEntry]:
    entries: list[TimelineEntry] = [
        TimelineEntry(
            timestamp=request.signal.timestamp,
            category="signal",
            summary=f"Abnormal signal '{request.signal.signal_type}' on '{request.signal.affected_service}' "
            f"(severity={request.signal.severity.value})",
            reference_id=request.signal.signal_id,
        )
    ]
    for item in evidence:
        if item.is_duplicate:
            continue
        ts = item.timestamp_end or item.timestamp_start or item.retrieved_at
        entries.append(
            TimelineEntry(
                timestamp=ts,
                category="evidence",
                summary=f"Evidence from {item.source_name} ({item.source_type.value}, freshness={item.freshness.value})",
                reference_id=item.evidence_id,
            )
        )
    for gap in gaps:
        entries.append(
            TimelineEntry(
                timestamp=gap.recorded_at,
                category="gap",
                summary=f"Gap on {gap.source_name}: {gap.reason.value}",
                reference_id=gap.gap_id,
            )
        )
    for trace in stage_traces:
        entries.append(
            TimelineEntry(
                timestamp=trace.started_at,
                category="workflow",
                summary=f"{trace.stage.value} completed with status={trace.status} ({trace.latency_ms:.1f}ms)",
            )
        )
    return sorted(entries, key=lambda e: e.timestamp)


class InvestigationOrchestrator:
    """
    Deterministic Python orchestrator coordinating all 9 bounded investigation stages.

    No uncontrolled multi-agent loops, no direct DB access, no shell/state-changing tools.
    """

    def __init__(
        self,
        *,
        gateway: ReadOnlyEvidenceGateway,
        llm_provider: LLMProvider,
        config: InvestigationConfig | None = None,
        fallback_llm_provider: LLMProvider | None = None,
    ) -> None:
        self._gateway = gateway
        self._llm_provider = llm_provider
        self._fallback_provider = fallback_llm_provider
        self._config = config or InvestigationConfig()

    def investigate(
        self,
        request: InvestigationRequest,
        *,
        cancellation: CancellationToken | None = None,
    ) -> InvestigationPackage:
        """Run the bounded 9-stage workflow and return validated JSON + Markdown package."""
        started_at = datetime.now(timezone.utc)
        overall_start = time.perf_counter()

        # Re-validate input strictly even if caller constructed via dict/model_construct.
        req = InvestigationRequest.model_validate(request.model_dump())
        llm_client = ManagedLLMClient(
            self._llm_provider,
            self._config,
            fallback=self._fallback_provider,
        )

        stage_traces: list[StageTrace] = []
        partial_errors: list[str] = []
        plan: InvestigationPlan | None = None
        evidence: list[EvidenceItem] = []
        gaps: list[EvidenceGap] = []
        tool_calls: list[ToolCallRecord] = []
        validation_report: EvidenceValidationReport | None = None
        hypotheses: list[Hypothesis] = []
        evaluations: list[HypothesisEvaluation] = []
        recommendations: list[RemediationRecommendation] = []
        blocked_commands = 0
        final_status = InvestigationStatus.COMPLETED
        rca: RootCauseAnalysis

        log_event(
            logger,
            "investigation_started",
            investigation_id=req.investigation_id,
            signal_id=req.signal.signal_id,
            signal_type=req.signal.signal_type,
            affected_service=req.signal.affected_service,
        )

        def _record_stage(stage: StageName, s_at: datetime, p_start: float, status: str, summary: str, errs: list[str]) -> None:
            e_at = datetime.now(timezone.utc)
            stage_traces.append(
                StageTrace(
                    stage=stage,
                    started_at=s_at,
                    ended_at=e_at,
                    latency_ms=round((time.perf_counter() - p_start) * 1000.0, 2),
                    status=status,
                    summary=summary,
                    errors=list(errs),
                )
            )
            partial_errors.extend(errs)

        # ---- Stage 1: Signal Triage ----
        s_at, p_start = datetime.now(timezone.utc), time.perf_counter()
        triage, triage_errs = run_triage(req, self._config, llm_client=llm_client)
        _record_stage(
            StageName.TRIAGE,
            s_at,
            p_start,
            "partial" if triage_errs else "ok",
            f"Classified as {triage.classification.value} (early_exit={triage.early_exit})",
            triage_errs,
        )

        # Early exit for clear, metadata-verified false positive.
        if triage.early_exit:
            final_status = InvestigationStatus.EARLY_EXIT
            rca = RootCauseAnalysis(
                diagnosis_status=DiagnosisStatus.NO_INCIDENT_EARLY_EXIT,
                selected_hypothesis_id=None,
                diagnosis_evidence_strength=EvidenceStrength.LOW,
                root_cause_explanation=f"Terminated early after Stage 1 triage: {triage.early_exit_reason}",
                evidence_strength_explanation="Full evidence collection skipped due to deterministic false-positive metadata.",
                synthesis_mode="deterministic",
            )
            return self._finalize_package(
                req=req,
                started_at=started_at,
                overall_start=overall_start,
                status=final_status,
                triage=triage,
                plan=None,
                evidence=[],
                gaps=[],
                validation_report=None,
                hypotheses=[],
                evaluations=[],
                rca=rca,
                recommendations=[],
                stage_traces=stage_traces,
                tool_calls=[],
                llm_client=llm_client,
                blocked_commands=0,
                partial_errors=partial_errors,
            )

        # Check cancellation helper
        def _is_cancelled() -> bool:
            return cancellation is not None and cancellation.is_cancelled

        if _is_cancelled():
            final_status = InvestigationStatus.CANCELLED
            rca = RootCauseAnalysis(
                diagnosis_status=DiagnosisStatus.CANCELLED,
                root_cause_explanation=f"Investigation cancelled: {cancellation.reason if cancellation else 'cancelled'}",
                synthesis_mode="deterministic",
            )
            return self._finalize_package(
                req=req,
                started_at=started_at,
                overall_start=overall_start,
                status=final_status,
                triage=triage,
                plan=plan,
                evidence=evidence,
                gaps=gaps,
                validation_report=validation_report,
                hypotheses=hypotheses,
                evaluations=evaluations,
                rca=rca,
                recommendations=recommendations,
                stage_traces=stage_traces,
                tool_calls=tool_calls,
                llm_client=llm_client,
                blocked_commands=blocked_commands,
                partial_errors=partial_errors,
            )

        # ---- Stage 2: Investigation Planning ----
        s_at, p_start = datetime.now(timezone.utc), time.perf_counter()
        plan, plan_errs = build_investigation_plan(req, triage, self._config, llm_client=llm_client)
        _record_stage(
            StageName.PLANNING,
            s_at,
            p_start,
            "partial" if plan_errs else "ok",
            f"Planned {len(plan.operations)} approved read-only operation(s); skipped {len(plan.skipped_sources)}",
            plan_errs,
        )

        # ---- Stage 3: Evidence Collection ----
        s_at, p_start = datetime.now(timezone.utc), time.perf_counter()
        raw_items, gaps, tool_calls = collect_evidence(
            plan=plan,
            gateway=self._gateway,
            reference_time=req.requested_at,
            config=self._config,
            cancellation=cancellation,
        )
        failed_calls = sum(1 for tc in tool_calls if not tc.succeeded)
        _record_stage(
            StageName.COLLECTION,
            s_at,
            p_start,
            "partial" if failed_calls else "ok",
            f"Collected {len(raw_items)} record(s), {len(gaps)} gap(s) across {len(tool_calls)} call(s)",
            [],
        )

        # ---- Stage 4: Evidence Validation ----
        s_at, p_start = datetime.now(timezone.utc), time.perf_counter()
        evidence, validation_report = validate_evidence(
            investigation_id=req.investigation_id,
            window=plan.time_window,
            items=raw_items,
            reference_time=req.requested_at,
        )
        _record_stage(
            StageName.VALIDATION,
            s_at,
            p_start,
            "ok",
            f"Valid unique={validation_report.valid_unique_count}, dup={validation_report.duplicate_count}, "
            f"invalid={validation_report.invalid_count}, injection_flagged={validation_report.injection_flagged_count}",
            [],
        )

        if _is_cancelled():
            final_status = InvestigationStatus.CANCELLED
            rca = RootCauseAnalysis(
                diagnosis_status=DiagnosisStatus.CANCELLED,
                root_cause_explanation=f"Investigation cancelled after evidence validation: {cancellation.reason if cancellation else 'cancelled'}",
                synthesis_mode="deterministic",
            )
            return self._finalize_package(
                req=req,
                started_at=started_at,
                overall_start=overall_start,
                status=final_status,
                triage=triage,
                plan=plan,
                evidence=evidence,
                gaps=gaps,
                validation_report=validation_report,
                hypotheses=hypotheses,
                evaluations=evaluations,
                rca=rca,
                recommendations=recommendations,
                stage_traces=stage_traces,
                tool_calls=tool_calls,
                llm_client=llm_client,
                blocked_commands=blocked_commands,
                partial_errors=partial_errors,
            )

        # ---- Stage 5: Hypothesis Generation ----
        s_at, p_start = datetime.now(timezone.utc), time.perf_counter()
        hypotheses, hyp_errs, hyp_llm_failed = generate_hypotheses(
            triage=triage,
            evidence=evidence,
            gaps=gaps,
            config=self._config,
            llm_client=llm_client,
        )
        if hyp_llm_failed:
            final_status = InvestigationStatus.PARTIAL
        _record_stage(
            StageName.HYPOTHESIS_GENERATION,
            s_at,
            p_start,
            "failed" if hyp_llm_failed else ("skipped" if not hypotheses and not hyp_errs else "ok"),
            f"Generated {len(hypotheses)} deduplicated hypothesis(es)",
            hyp_errs,
        )

        # ---- Stage 6: Hypothesis Evaluation ----
        s_at, p_start = datetime.now(timezone.utc), time.perf_counter()
        evaluations = evaluate_hypotheses(
            hypotheses=hypotheses,
            evidence=evidence,
            gaps=gaps,
            affected_service=req.signal.affected_service,
        )
        _record_stage(
            StageName.HYPOTHESIS_EVALUATION,
            s_at,
            p_start,
            "ok" if evaluations else "skipped",
            f"Evaluated {len(evaluations)} hypothesis(es) deterministically",
            [],
        )

        if _is_cancelled():
            final_status = InvestigationStatus.CANCELLED
            rca = RootCauseAnalysis(
                diagnosis_status=DiagnosisStatus.CANCELLED,
                root_cause_explanation=(
                    f"Investigation cancelled before RCA synthesis: "
                    f"{cancellation.reason if cancellation else 'cancelled'}"
                ),
                synthesis_mode="deterministic",
            )
            return self._finalize_package(
                req=req,
                started_at=started_at,
                overall_start=overall_start,
                status=final_status,
                triage=triage,
                plan=plan,
                evidence=evidence,
                gaps=gaps,
                validation_report=validation_report,
                hypotheses=hypotheses,
                evaluations=evaluations,
                rca=rca,
                recommendations=recommendations,
                stage_traces=stage_traces,
                tool_calls=tool_calls,
                llm_client=llm_client,
                blocked_commands=blocked_commands,
                partial_errors=partial_errors,
            )

        # ---- Stage 7: Root-Cause Analysis ----
        s_at, p_start = datetime.now(timezone.utc), time.perf_counter()
        if hyp_llm_failed:
            rca = RootCauseAnalysis(
                diagnosis_status=DiagnosisStatus.PARTIAL_FAILURE,
                selected_hypothesis_id=None,
                diagnosis_evidence_strength=EvidenceStrength.LOW,
                root_cause_explanation=(
                    "Partial failure: hypothesis generation LLM call failed; "
                    "cannot produce a root-cause claim without fabricating an answer."
                ),
                evidence_strength_explanation="Evidence was collected and validated, but reasoning stage did not complete.",
                missing_information=[f"Missing source {g.source_name} ({g.reason.value})" for g in gaps],
                investigation_limitations=list(hyp_errs),
                synthesis_mode="deterministic",
            )
            _record_stage(
                StageName.ROOT_CAUSE_ANALYSIS,
                s_at,
                p_start,
                "skipped",
                "Skipped RCA synthesis because hypothesis generation failed",
                [],
            )
        else:
            rca, rca_errs, rca_llm_failed = run_root_cause_analysis(
                hypotheses=hypotheses,
                evaluations=evaluations,
                evidence=evidence,
                gaps=gaps,
                config=self._config,
                llm_client=llm_client,
            )
            if rca_llm_failed:
                final_status = InvestigationStatus.PARTIAL
            _record_stage(
                StageName.ROOT_CAUSE_ANALYSIS,
                s_at,
                p_start,
                "partial" if rca_llm_failed else "ok",
                f"Diagnosis status={rca.diagnosis_status.value}, strength={rca.diagnosis_evidence_strength.value}",
                rca_errs,
            )

        # ---- Stage 8: Advisory Remediation Recommendations ----
        s_at, p_start = datetime.now(timezone.utc), time.perf_counter()
        if hyp_llm_failed or _is_cancelled():
            _record_stage(
                StageName.RECOMMENDATIONS,
                s_at,
                p_start,
                "skipped",
                "Skipped recommendations due to prior stage failure or cancellation",
                [],
            )
        else:
            recommendations, blocked_commands, rec_errs = generate_recommendations(
                affected_service=req.signal.affected_service,
                rca=rca,
                evidence=evidence,
                config=self._config,
                llm_client=llm_client,
            )
            if rec_errs:
                final_status = InvestigationStatus.PARTIAL
            _record_stage(
                StageName.RECOMMENDATIONS,
                s_at,
                p_start,
                "partial" if rec_errs else "ok",
                f"Produced {len(recommendations)} advisory recommendation(s); blocked_commands={blocked_commands}",
                rec_errs,
            )

        has_critical_gap = any(g.is_critical for g in gaps)
        if (failed_calls or has_critical_gap) and final_status == InvestigationStatus.COMPLETED:
            # A source failed or a critical source returned an empty/invalid/budget gap.
            final_status = InvestigationStatus.PARTIAL

        return self._finalize_package(
            req=req,
            started_at=started_at,
            overall_start=overall_start,
            status=final_status,
            triage=triage,
            plan=plan,
            evidence=evidence,
            gaps=gaps,
            validation_report=validation_report,
            hypotheses=hypotheses,
            evaluations=evaluations,
            rca=rca,
            recommendations=recommendations,
            stage_traces=stage_traces,
            tool_calls=tool_calls,
            llm_client=llm_client,
            blocked_commands=blocked_commands,
            partial_errors=partial_errors,
        )

    def _finalize_package(
        self,
        *,
        req: InvestigationRequest,
        started_at: datetime,
        overall_start: float,
        status: InvestigationStatus,
        triage,
        plan: InvestigationPlan | None,
        evidence: list[EvidenceItem],
        gaps: list[EvidenceGap],
        validation_report: EvidenceValidationReport | None,
        hypotheses: list[Hypothesis],
        evaluations: list[HypothesisEvaluation],
        rca: RootCauseAnalysis,
        recommendations: list[RemediationRecommendation],
        stage_traces: list[StageTrace],
        tool_calls: list[ToolCallRecord],
        llm_client: ManagedLLMClient,
        blocked_commands: int,
        partial_errors: list[str],
    ) -> InvestigationPackage:
        # ---- Stage 9: Final Investigation Package (100% deterministic) ----
        s_at, p_start = datetime.now(timezone.utc), time.perf_counter()

        affected_services = sorted(
            {req.signal.affected_service}
            | {e.service for e in evidence if e.is_valid and e.service}
        )
        risks_and_limitations = list(dict.fromkeys(
            list(rca.investigation_limitations)
            + ([f"Source gap: {g.source_name} ({g.reason.value})" for g in gaps])
            + (["Partial errors occurred during workflow execution."] if partial_errors else [])
            + (["Evidence contained potential prompt-injection text; treated strictly as untrusted data."]
               if any(e.injection_risk_detected for e in evidence) else [])
            + ([f"Signal marked as duplicate of '{req.signal.duplicate_of_signal_id}'."]
               if triage.is_duplicate_signal else [])
        ))

        incident_summary = (
            f"Signal '{req.signal.signal_type}' on '{req.signal.affected_service}' "
            f"(severity={req.signal.severity.value}, env={req.signal.environment}) was classified as "
            f"{triage.classification.value}. Diagnosis status: {rca.diagnosis_status.value} "
            f"(evidence strength: {rca.diagnosis_evidence_strength.value})."
        )

        # Record Stage 9 trace before constructing final model.
        stage_traces.append(
            StageTrace(
                stage=StageName.FINAL_PACKAGE,
                started_at=s_at,
                ended_at=datetime.now(timezone.utc),
                latency_ms=round((time.perf_counter() - p_start) * 1000.0, 2),
                status="ok",
                summary="Assembled validated InvestigationResult JSON and deterministic Markdown report",
            )
        )

        timeline = _build_timeline(req, evidence, gaps, stage_traces)
        total_latency_ms = round((time.perf_counter() - overall_start) * 1000.0, 2)

        safety = SafetyAttestation(
            read_only_tools_only=all(is_approved_operation(tc.operation_id) for tc in tool_calls),
            autonomous_remediation_executed=False,
            auto_approved_recommendations=False,
            human_review_required=True,
            external_content_treated_as_untrusted=True,
            injection_attempts_flagged=sum(1 for e in evidence if e.injection_risk_detected),
            redacted_evidence_items=sum(1 for e in evidence if e.redaction_applied),
            blocked_recommendation_commands=blocked_commands,
        )

        result = InvestigationResult(
            investigation_id=req.investigation_id,
            signal_id=req.signal.signal_id,
            correlation_id=req.correlation_id,
            status=status,
            started_at=started_at,
            total_latency_ms=total_latency_ms,
            incident_classification=triage.classification,
            incident_classification_confidence=triage.classification_confidence,
            diagnosis_evidence_strength=rca.diagnosis_evidence_strength,
            incident_summary=incident_summary,
            affected_services=affected_services,
            triage=triage,
            plan=plan,
            investigation_timeline=timeline,
            evidence_collected=evidence,
            evidence_gaps=gaps,
            evidence_validation=validation_report,
            hypotheses=hypotheses,
            hypothesis_evaluations=evaluations,
            root_cause_analysis=rca,
            recommendations=recommendations,
            risks_and_limitations=risks_and_limitations,
            stage_traces=stage_traces,
            tool_calls=tool_calls,
            model_usage=llm_client.summary(),
            safety=safety,
            partial_errors=partial_errors,
            metadata=dict(req.metadata),
        )

        report_markdown = render_markdown_report(result)

        log_event(
            logger,
            "investigation_completed",
            investigation_id=result.investigation_id,
            status=result.status.value,
            classification=result.incident_classification.value,
            diagnosis_status=result.root_cause_analysis.diagnosis_status.value,
            evidence_strength=result.diagnosis_evidence_strength.value,
            tool_calls=len(result.tool_calls),
            llm_calls=result.model_usage.total_calls,
            total_tokens=result.model_usage.total_tokens,
            total_latency_ms=result.total_latency_ms,
        )
        return InvestigationPackage(result=result, report_markdown=report_markdown)
