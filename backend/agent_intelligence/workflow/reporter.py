"""Stage 9: Deterministic Markdown report rendering directly from validated InvestigationResult."""

from __future__ import annotations

from agent_intelligence.contracts.output import InvestigationResult


def render_markdown_report(result: InvestigationResult) -> str:
    """
    Render a human-readable investigation report strictly from the validated structured JSON.
    Zero LLM calls — guarantees the report never invents claims absent from InvestigationResult.
    """
    lines: list[str] = [
        f"# Incident Investigation Report: `{result.investigation_id}`",
        "",
        f"- **Signal ID:** `{result.signal_id}`",
        f"- **Status:** `{result.status.value}`",
        f"- **Incident Classification:** `{result.incident_classification.value}` "
        f"(classification confidence: `{result.incident_classification_confidence.value}`)",
        f"- **Diagnosis Status:** `{result.root_cause_analysis.diagnosis_status.value}`",
        f"- **Diagnosis Evidence Strength:** `{result.diagnosis_evidence_strength.value}` "
        "*(qualitative — not a calibrated probability)*",
        f"- **Affected Services:** {', '.join(f'`{s}`' for s in result.affected_services) or 'none'}",
        f"- **Total Latency:** {result.total_latency_ms:.1f} ms",
        f"- **Versions:** workflow=`{result.workflow_version}`, prompt=`{result.prompt_version}`, schema=`{result.schema_version}`",
        "",
        "## Incident Summary",
        result.incident_summary,
        "",
        "## Root-Cause Analysis",
        f"- **Selected Hypothesis:** `{result.root_cause_analysis.selected_hypothesis_id or 'None (Inconclusive)'}`",
        f"- **Explanation:** {result.root_cause_analysis.root_cause_explanation}",
    ]

    if result.root_cause_analysis.evidence_strength_explanation:
        lines.append(
            f"- **Evidence-Strength Rationale:** {result.root_cause_analysis.evidence_strength_explanation}"
        )
    if result.root_cause_analysis.supporting_evidence_ids:
        lines.append(
            "- **Supporting Evidence IDs:** "
            + ", ".join(f"`{eid}`" for eid in result.root_cause_analysis.supporting_evidence_ids)
        )
    if result.root_cause_analysis.contradicting_evidence_ids:
        lines.append(
            "- **Contradicting Evidence IDs:** "
            + ", ".join(f"`{eid}`" for eid in result.root_cause_analysis.contradicting_evidence_ids)
        )
    if result.root_cause_analysis.unsupported_claim_notes:
        lines.append("- **Citation/Claim Guardrail Notes:**")
        for note in result.root_cause_analysis.unsupported_claim_notes:
            lines.append(f"  - {note}")

    lines.extend(["", "### Causal Chain"])
    if result.root_cause_analysis.causal_chain:
        for step in result.root_cause_analysis.causal_chain:
            refs = ", ".join(f"`{e}`" for e in step.evidence_ids) or "none"
            ts = f" ({step.timestamp_hint})" if step.timestamp_hint else ""
            lines.append(
                f"{step.step_order}. **[{step.link_type.value}]** `{step.component}`{ts}: "
                f"{step.event_description} *(evidence: {refs})*"
            )
    else:
        lines.append("No verified causal chain established.")

    lines.extend(["", "## Hypotheses & Evaluations"])
    eval_by_id = {ev.hypothesis_id: ev for ev in result.hypothesis_evaluations}
    if result.hypotheses:
        for hyp in result.hypotheses:
            ev = eval_by_id.get(hyp.hypothesis_id)
            strength = ev.evidence_strength.value if ev else "UNRATED"
            rank = f"Rank #{ev.rank}" if ev else "Unranked"
            lines.append(f"### `{hyp.hypothesis_id}` — {rank} | Evidence Strength: `{strength}`")
            lines.append(f"- **Description:** {hyp.description}")
            lines.append(f"- **Proposed Mechanism:** {hyp.proposed_technical_mechanism}")
            lines.append(f"- **Affected Component:** `{hyp.affected_component}`")
            if ev:
                lines.append(f"- **Validated Support:** {', '.join(f'`{e}`' for e in ev.valid_supporting_ids) or 'none'}")
                lines.append(f"- **Validated Contradictions:** {', '.join(f'`{e}`' for e in ev.valid_contradicting_ids) or 'none'}")
                if ev.invalid_cited_ids:
                    lines.append(f"- **Invalid/Rejected Citations:** {', '.join(f'`{e}`' for e in ev.invalid_cited_ids)}")
                if ev.unsupported_citation_ids:
                    lines.append(f"- **Unaligned Citations:** {', '.join(f'`{e}`' for e in ev.unsupported_citation_ids)}")
                lines.append(f"- **Evaluation Rationale:** {ev.strength_explanation}")
            lines.append("")
    else:
        lines.append("No root-cause hypotheses generated.")
        lines.append("")

    lines.extend(["## Evidence Collected"])
    if result.evidence_collected:
        for item in result.evidence_collected:
            flags: list[str] = []
            if item.is_duplicate:
                flags.append(f"duplicate_of={item.duplicate_of_evidence_id}")
            if not item.is_valid:
                flags.append("INVALID")
            if item.redaction_applied:
                flags.append("redacted")
            if item.injection_risk_detected:
                flags.append(f"injection_flagged={','.join(item.injection_flags)}")
            flag_str = f" [{'; '.join(flags)}]" if flags else ""
            lines.append(
                f"- `{item.evidence_id}` | `{item.source_type.value}` (`{item.source_name}`) "
                f"| freshness=`{item.freshness.value}` | hash=`{item.content_hash[:12]}`{flag_str}"
            )
    else:
        lines.append("No evidence items collected.")

    lines.extend(["", "## Evidence Gaps"])
    if result.evidence_gaps:
        for gap in result.evidence_gaps:
            crit = "CRITICAL" if gap.is_critical else "non-critical"
            lines.append(f"- `{gap.gap_id}` | `{gap.source_name}` ({gap.reason.value}, {crit}): {gap.detail}")
    else:
        lines.append("None recorded.")

    lines.extend(["", "## Advisory Remediation Recommendations (Human Review Required)"])
    if result.recommendations:
        for rec in result.recommendations:
            refs = ", ".join(f"`{e}`" for e in rec.grounding_evidence_ids) or "none"
            lines.extend(
                [
                    f"### `{rec.recommendation_id}` — `{rec.action_type.value}` (Risk: `{rec.risk_level.value}`)",
                    f"- **Target Component:** `{rec.target_component}`",
                    f"- **Reason:** {rec.reason}",
                    f"- **Expected Impact:** {rec.expected_impact}",
                    f"- **Blast Radius:** {rec.blast_radius}",
                    f"- **Human Approval Required:** `{rec.required_human_approval}`",
                    f"- **Grounding Evidence:** {refs}",
                ]
            )
            if rec.preconditions:
                lines.append(f"- **Preconditions:** {'; '.join(rec.preconditions)}")
            if rec.validation_plan:
                lines.append(f"- **Validation Plan:** {'; '.join(rec.validation_plan)}")
            if rec.rollback_considerations:
                lines.append(f"- **Rollback Considerations:** {'; '.join(rec.rollback_considerations)}")
            if rec.safety_notes:
                lines.append(f"- **Safety Notes:** {'; '.join(rec.safety_notes)}")
            lines.append("")
    else:
        lines.append("No remediation recommendations generated.")
        lines.append("")

    lines.extend(["## Investigation Timeline"])
    for entry in result.investigation_timeline:
        ref = f" (`{entry.reference_id}`)" if entry.reference_id else ""
        lines.append(f"- `{entry.timestamp.isoformat()}` [{entry.category}] {entry.summary}{ref}")

    lines.extend(["", "## Risks and Limitations"])
    if result.risks_and_limitations:
        for item in result.risks_and_limitations:
            lines.append(f"- {item}")
    else:
        lines.append("None recorded.")

    lines.extend(
        [
            "",
            "## Safety Attestation & Usage Telemetry",
            f"- **Read-Only Tools Only:** `{result.safety.read_only_tools_only}`",
            f"- **Autonomous Remediation Executed:** `{result.safety.autonomous_remediation_executed}`",
            f"- **Auto-Approved Recommendations:** `{result.safety.auto_approved_recommendations}`",
            f"- **Injection Attempts Flagged:** {result.safety.injection_attempts_flagged}",
            f"- **Blocked Recommendation Commands:** {result.safety.blocked_recommendation_commands}",
            f"- **Tool Calls:** {len(result.tool_calls)} "
            f"(succeeded: {sum(1 for t in result.tool_calls if t.succeeded)})",
            f"- **LLM Calls:** {result.model_usage.total_calls} "
            f"(tokens: {result.model_usage.total_tokens}, fallback_used: `{result.model_usage.fallback_used}`)",
        ]
    )
    return "\n".join(lines).strip() + "\n"
