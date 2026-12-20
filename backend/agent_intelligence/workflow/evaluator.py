"""Stage 6: Deterministic, explainable hypothesis evaluation & evidence-strength assessment."""

from __future__ import annotations

from agent_intelligence.contracts.enums import EvidenceFreshness, EvidenceStrength, SourceType
from agent_intelligence.contracts.evidence import EvidenceGap, EvidenceItem
from agent_intelligence.contracts.reasoning import CitationCheck, Hypothesis, HypothesisEvaluation
from agent_intelligence.workflow.validator import check_claim_citation

# Capped so LLM self-reported plausibility alone can never push weak evidence to HIGH.
_PLAUSIBILITY_POINTS = {
    EvidenceStrength.LOW: 0.0,
    EvidenceStrength.MEDIUM: 6.0,
    EvidenceStrength.HIGH: 10.0,
}


def evaluate_hypotheses(
    *,
    hypotheses: list[Hypothesis],
    evidence: list[EvidenceItem],
    gaps: list[EvidenceGap],
    affected_service: str | None = None,
) -> list[HypothesisEvaluation]:
    """
    Compare hypotheses deterministically using:
    - evidence validity, deduplication, polarity conflicts & content-body alignment
    - evidence freshness (STALE and UNKNOWN timestamps cannot yield HIGH)
    - independent source corroboration (distinct fresh/aging source types)
    - contradicting evidence & self-contradictory overlap citations
    - missing critical observations / gaps
    - temporal-correlation-only warnings

    Produces qualitative LOW / MEDIUM / HIGH evidence strength (NOT calibrated probabilities).
    """
    evidence_by_id = {item.evidence_id: item for item in evidence}
    critical_gap_count = sum(1 for g in gaps if g.is_critical)

    raw_evaluations: list[HypothesisEvaluation] = []

    for hyp in hypotheses:
        claim_text = f"{hyp.affected_component} {hyp.description} {hyp.proposed_technical_mechanism}"
        citation_checks: list[CitationCheck] = []
        valid_supporting: list[str] = []
        valid_contradicting: list[str] = []
        invalid_cited: list[str] = []
        unsupported_cited: list[str] = []
        stale_ids: list[str] = []
        unknown_freshness_ids: list[str] = []
        support_sources: set[SourceType] = set()
        fresh_or_aging_sources: set[SourceType] = set()
        seen_support_hashes: set[str] = set()
        fresh_support_count = 0
        aging_support_count = 0
        polarity_conflicts = 0

        sup_list = list(dict.fromkeys(hyp.supporting_evidence_ids))
        con_list = list(dict.fromkeys(hyp.contradicting_evidence_ids))
        overlap_both = set(sup_list) & set(con_list)

        for eid in sup_list:
            if eid in overlap_both:
                invalid_cited.append(eid)
                continue
            chk = check_claim_citation(
                claim_text=claim_text,
                evidence_id=eid,
                stance="supporting",
                evidence_by_id=evidence_by_id,
                affected_service=affected_service,
            )
            citation_checks.append(chk)
            if not chk.exists_in_store or not chk.is_valid_evidence:
                invalid_cited.append(eid)
            elif not chk.alignment_passed:
                unsupported_cited.append(eid)
                if chk.polarity_conflict:
                    polarity_conflicts += 1
            else:
                item = evidence_by_id[eid]
                # Deduplicate independent support by content_hash.
                if item.content_hash in seen_support_hashes:
                    unsupported_cited.append(eid)
                    continue
                seen_support_hashes.add(item.content_hash)
                valid_supporting.append(eid)
                support_sources.add(item.source_type)
                if item.freshness == EvidenceFreshness.FRESH:
                    fresh_support_count += 1
                    fresh_or_aging_sources.add(item.source_type)
                elif item.freshness == EvidenceFreshness.AGING:
                    aging_support_count += 1
                    fresh_or_aging_sources.add(item.source_type)
                elif item.freshness == EvidenceFreshness.STALE:
                    stale_ids.append(eid)
                else:
                    unknown_freshness_ids.append(eid)

        for eid in con_list:
            if eid in overlap_both:
                # Treat self-conflicting citations conservatively as invalid/limiting.
                invalid_cited.append(eid)
                continue
            chk = check_claim_citation(
                claim_text=claim_text,
                evidence_id=eid,
                stance="contradicting",
                evidence_by_id=evidence_by_id,
                affected_service=affected_service,
            )
            citation_checks.append(chk)
            if not chk.exists_in_store or not chk.is_valid_evidence:
                invalid_cited.append(eid)
            elif chk.alignment_passed:
                valid_contradicting.append(eid)
                if evidence_by_id[eid].freshness == EvidenceFreshness.STALE:
                    stale_ids.append(eid)
            else:
                unsupported_cited.append(eid)

        positive_factors: list[str] = []
        limiting_factors: list[str] = []
        score = 0.0

        # 1. Valid unique supporting evidence quality (up to 40)
        sup_pts = min(40.0, len(valid_supporting) * 14.0)
        score += sup_pts
        if valid_supporting:
            positive_factors.append(f"{len(valid_supporting)} validated, aligned unique supporting evidence item(s)")
        else:
            limiting_factors.append("no validated supporting evidence aligned with the claim")

        # 2. Independent source corroboration (up to 30)
        n_sources = len(support_sources)
        n_recent_sources = len(fresh_or_aging_sources)
        corrob_pts = min(30.0, n_recent_sources * 12.0 + max(0, n_sources - n_recent_sources) * 4.0)
        score += corrob_pts
        if n_sources >= 2:
            positive_factors.append(
                f"corroborated across {n_sources} independent source types "
                f"({', '.join(s.value for s in sorted(support_sources, key=lambda x: x.value))})"
            )
        elif n_sources == 1:
            limiting_factors.append("supported by only a single source type (weak corroboration)")

        # 3. Freshness (up to 20)
        if valid_supporting:
            fresh_ratio = (fresh_support_count + 0.5 * aging_support_count) / len(valid_supporting)
            score += round(20.0 * fresh_ratio, 2)
            if stale_ids:
                limiting_factors.append(f"{len(set(stale_ids))} cited evidence item(s) are stale")
            if unknown_freshness_ids:
                limiting_factors.append(f"{len(set(unknown_freshness_ids))} cited evidence item(s) have unknown timestamps/freshness")
            if not stale_ids and not unknown_freshness_ids and fresh_support_count == len(valid_supporting):
                positive_factors.append("all supporting evidence is fresh")
            elif not stale_ids and not unknown_freshness_ids and aging_support_count > 0:
                positive_factors.append("supporting evidence is within acceptable aging window")

        # 4. Capped LLM mechanism plausibility (up to 10)
        score += _PLAUSIBILITY_POINTS[hyp.mechanism_plausibility]
        if hyp.mechanism_plausibility == EvidenceStrength.HIGH:
            positive_factors.append("LLM-proposed technical mechanism rated plausible (capped weight)")
        elif hyp.mechanism_plausibility == EvidenceStrength.LOW:
            limiting_factors.append("proposed technical mechanism plausibility is low")

        # Penalties
        if overlap_both:
            score -= 20.0
            limiting_factors.append(f"evidence ID(s) cited as both supporting and contradicting: {sorted(overlap_both)}")
        if polarity_conflicts:
            score -= min(30.0, polarity_conflicts * 15.0)
            limiting_factors.append(f"{polarity_conflicts} supporting citation(s) had healthy/zero-error polarity conflicts")
        if valid_contradicting:
            score -= min(40.0, len(valid_contradicting) * 18.0)
            limiting_factors.append(f"{len(valid_contradicting)} validated contradicting evidence item(s)")
        if invalid_cited:
            score -= min(25.0, len(set(invalid_cited)) * 10.0)
            limiting_factors.append(f"{len(set(invalid_cited))} invalid/non-existent cited evidence ID(s)")
        if unsupported_cited:
            score -= min(20.0, len(set(unsupported_cited)) * 8.0)
            limiting_factors.append(f"{len(set(unsupported_cited))} cited item(s) lacked alignment with the claim")

        missing_count = len(hyp.missing_evidence) + critical_gap_count
        if hyp.missing_evidence:
            score -= min(18.0, len(hyp.missing_evidence) * 5.0)
            limiting_factors.append(f"{len(hyp.missing_evidence)} hypothesis-specific missing observation(s)")
        if critical_gap_count:
            score -= min(20.0, critical_gap_count * 10.0)
            limiting_factors.append(f"{critical_gap_count} critical source gap(s) during evidence collection")
        if hyp.temporal_correlation_only_risk:
            score -= 20.0
            limiting_factors.append("possible temporal correlation without confirmed causal mechanism")

        score = round(max(0.0, min(100.0, score)), 2)

        # Strict qualitative Evidence Strength rules.
        high_ok = (
            score >= 65.0
            and n_recent_sources >= 2
            and len(stale_ids) == 0
            and len(unknown_freshness_ids) == 0
            and len(valid_contradicting) == 0
            and len(invalid_cited) == 0
            and len(unsupported_cited) == 0
            and len(hyp.missing_evidence) == 0
            and critical_gap_count == 0
            and not hyp.temporal_correlation_only_risk
        )
        if high_ok:
            strength = EvidenceStrength.HIGH
        elif score >= 40.0 and len(valid_supporting) >= 1 and len(valid_contradicting) <= 1 and not hyp.temporal_correlation_only_risk:
            strength = EvidenceStrength.MEDIUM
        else:
            strength = EvidenceStrength.LOW

        if len(valid_contradicting) >= len(valid_supporting) and valid_supporting:
            strength = EvidenceStrength.LOW
            limiting_factors.append("downgraded to LOW because contradicting evidence equals or exceeds support")
        if not valid_supporting:
            strength = EvidenceStrength.LOW

        eligible = (
            strength in (EvidenceStrength.HIGH, EvidenceStrength.MEDIUM)
            and len(valid_supporting) >= 1
            and len(valid_contradicting) < len(valid_supporting)
            and not hyp.temporal_correlation_only_risk
        )
        if not eligible:
            limiting_factors.append("below threshold for confident root-cause selection")

        pos_str = "; ".join(positive_factors) if positive_factors else "none"
        lim_str = "; ".join(limiting_factors) if limiting_factors else "none"
        explanation = f"Evidence strength={strength.value}. Positive: {pos_str}. Limitations: {lim_str}."

        raw_evaluations.append(
            HypothesisEvaluation(
                hypothesis_id=hyp.hypothesis_id,
                evidence_strength=strength,
                rank=1,
                internal_score=score,
                valid_supporting_ids=valid_supporting,
                valid_contradicting_ids=valid_contradicting,
                invalid_cited_ids=sorted(set(invalid_cited)),
                unsupported_citation_ids=sorted(set(unsupported_cited)),
                citation_checks=citation_checks,
                independent_source_types=sorted(support_sources, key=lambda s: s.value),
                stale_evidence_ids=sorted(set(stale_ids)),
                contradiction_count=len(valid_contradicting),
                missing_critical_observation_count=missing_count,
                positive_factors=positive_factors,
                limiting_factors=limiting_factors,
                strength_explanation=explanation,
                eligible_for_selection=eligible,
            )
        )

    strength_order = {EvidenceStrength.HIGH: 3, EvidenceStrength.MEDIUM: 2, EvidenceStrength.LOW: 1}
    sorted_evals = sorted(
        raw_evaluations,
        key=lambda ev: (
            ev.eligible_for_selection,
            strength_order[ev.evidence_strength],
            ev.internal_score,
            ev.hypothesis_id,
        ),
        reverse=True,
    )
    return [ev.model_copy(update={"rank": idx}) for idx, ev in enumerate(sorted_evals, start=1)]
