"""Stage 4: Deterministic evidence validation, deduplication, and claim-citation heuristic check."""

from __future__ import annotations

import json
import re
from datetime import datetime, timedelta

from agent_intelligence.contracts.enums import EvidenceFreshness, SourceType
from agent_intelligence.contracts.evidence import EvidenceItem, EvidenceValidationReport, TimeWindow
from agent_intelligence.contracts.reasoning import CitationCheck
from agent_intelligence.safety.redaction import contains_unredacted_secret
from agent_intelligence.tools.registry import SOURCE_TYPE_TO_OPERATION

_STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "from", "were", "was", "are", "has",
    "have", "had", "not", "but", "into", "after", "before", "during", "over", "under",
    "about", "which", "when", "where", "while", "because", "due", "may", "might", "could",
    "would", "should", "been", "being", "than", "then", "also", "only", "more", "most",
    "some", "such", "there", "their", "them", "they", "its", "service", "system", "issue",
    "error", "errors", "logs", "log", "metric", "metrics", "evidence", "source", "component",
    "caused", "causing", "cause", "showing", "showed", "observed", "related", "possible",
    "using", "used", "across", "within", "without", "value", "level", "state", "status",
}

_NEGATIVE_CLAIM_RE = re.compile(
    r"(?i)\b(?:outage|failure|failed|failing|timeout|timed\s+out|exhaust(?:ed|ion)|"
    r"collapse(?:d)?|spike|surge|crash(?:ed)?|drop(?:ped)?|saturated|saturation|"
    r"overload(?:ed)?|degrad(?:ed|ation)|unavailable|5xx|exception|error\s+rate)\b"
)
_HEALTHY_EVIDENCE_RE = re.compile(
    r"(?i)\b(?:healthy|normal|nominal|unaffected|no\s+(?:errors?|timeouts?|issues?|failures?)|"
    r"zero\s+(?:errors?|timeouts?|failures?)|0\.0+%\s*(?:error)?|all\s+checks?\s+pass(?:ed|ing)?|"
    r"not\s+exhausted|no\s+saturation)\b"
)


def tokenize_meaningful(text: str) -> set[str]:
    """Extract normalized alphanumeric content tokens for deterministic alignment checking."""
    tokens = re.findall(r"[a-z0-9_./:-]{3,}", (text or "").lower())
    result: set[str] = set()
    for tok in tokens:
        tok = tok.strip(".:/-")
        if len(tok) >= 3 and tok not in _STOPWORDS:
            result.add(tok)
    return result


def validate_evidence(
    *,
    investigation_id: str,
    window: TimeWindow,
    items: list[EvidenceItem],
    reference_time: datetime,
) -> tuple[list[EvidenceItem], EvidenceValidationReport]:
    """
    Validate provenance, investigation ownership, timestamps, redaction, and deduplication.
    Returns updated EvidenceItem list (non-destructive; invalid/duplicate items are flagged).
    """
    seen_hashes: dict[str, str] = {}
    seen_logical: dict[tuple[str, str, str, str], str] = {}
    validated: list[EvidenceItem] = []

    issues: list[str] = []
    valid_source_types: set[SourceType] = set()
    duplicate_count = 0
    invalid_count = 0
    stale_count = 0
    injection_count = 0
    redacted_count = 0

    max_future = reference_time + timedelta(minutes=5)
    window_lower_tol = window.start - timedelta(hours=24)

    for item in items:
        item_issues = list(item.validation_issues)
        is_valid = True

        # 0. Propagate upstream mismatch issues recorded in Stage 3 as invalid.
        if any("does not match" in msg for msg in item_issues):
            is_valid = False

        # 1. Valid approved source
        if item.source_type not in SOURCE_TYPE_TO_OPERATION or not item.source_name.strip():
            is_valid = False
            item_issues.append("Invalid or unapproved evidence source.")

        # 2. Belongs to this investigation
        if item.investigation_id != investigation_id:
            is_valid = False
            item_issues.append(f"Evidence belongs to '{item.investigation_id}', not '{investigation_id}'.")

        # 3. Meaningful timestamps
        if item.timestamp_start and item.timestamp_end and item.timestamp_start > item.timestamp_end:
            is_valid = False
            item_issues.append("Invalid timestamp range: timestamp_start > timestamp_end.")
        if item.timestamp_start and item.timestamp_start > max_future:
            is_valid = False
            item_issues.append("Evidence timestamp_start is unexpectedly in the future.")
        if item.timestamp_end and item.timestamp_end > max_future:
            is_valid = False
            item_issues.append("Evidence timestamp_end is unexpectedly in the future.")
        if item.timestamp_end and item.timestamp_end < window_lower_tol:
            item_issues.append("Evidence predates investigation window by more than 24h.")

        # 4. Redaction sanity verification on both content and structured observations
        struct_blob = json.dumps(item.structured_observation, default=str) if item.structured_observation else ""
        if contains_unredacted_secret(item.redacted_content) or (
            struct_blob and contains_unredacted_secret(struct_blob)
        ):
            is_valid = False
            item_issues.append("Unredacted secret pattern detected after redaction pass.")

        # 5. Deduplication (content hash & logical key)
        is_dup = False
        dup_of: str | None = None
        if is_valid:
            ts_key = (
                (item.timestamp_end or item.timestamp_start).isoformat()
                if (item.timestamp_end or item.timestamp_start)
                else ""
            )
            logical_key = (item.source_name, item.source_type.value, ts_key, item.content_hash[:24])
            if item.content_hash in seen_hashes:
                is_dup = True
                dup_of = seen_hashes[item.content_hash]
            elif logical_key in seen_logical:
                is_dup = True
                dup_of = seen_logical[logical_key]
            else:
                seen_hashes[item.content_hash] = item.evidence_id
                seen_logical[logical_key] = item.evidence_id

        if item_issues and not is_valid:
            invalid_count += 1
            issues.append(f"{item.evidence_id}: {'; '.join(item_issues)}")
        if is_dup:
            duplicate_count += 1
        if item.freshness == EvidenceFreshness.STALE:
            stale_count += 1
        if item.injection_risk_detected:
            injection_count += 1
            issues.append(
                f"{item.evidence_id}: prompt-injection pattern flagged ({', '.join(item.injection_flags)}) — treated as untrusted data."
            )
        if item.redaction_applied:
            redacted_count += 1
        if is_valid and not is_dup:
            valid_source_types.add(item.source_type)

        validated.append(
            item.model_copy(
                update={
                    "is_valid": is_valid,
                    "is_duplicate": is_dup,
                    "duplicate_of_evidence_id": dup_of,
                    "validation_issues": item_issues,
                }
            )
        )

    valid_unique = sum(1 for e in validated if e.is_valid and not e.is_duplicate)
    report = EvidenceValidationReport(
        total_received=len(items),
        valid_unique_count=valid_unique,
        duplicate_count=duplicate_count,
        invalid_count=invalid_count,
        stale_count=stale_count,
        injection_flagged_count=injection_count,
        redacted_item_count=redacted_count,
        distinct_valid_source_types=sorted(valid_source_types, key=lambda s: s.value),
        issues=issues,
    )
    return validated, report


def check_claim_citation(
    *,
    claim_text: str,
    evidence_id: str,
    stance: str,
    evidence_by_id: dict[str, EvidenceItem],
    affected_service: str | None = None,
    min_overlap_tokens: int = 2,
) -> CitationCheck:
    """
    Heuristic verification evaluating:
    1) citation existence and Stage 4 validity (rejects duplicates as independent support),
    2) content-body token alignment EXCLUDING source_name/source_type/service metadata
       so sharing a service name alone cannot pass as support, and
    3) basic polarity conflict detection (e.g., "healthy / zero errors" cited as supporting an outage).

    LIMITATION: Deterministic lexical/polarity checking is NOT full semantic entailment.
    Human review (or an approved NLI/verifier stage) is required for nuanced claims.
    """
    item = evidence_by_id.get(evidence_id)
    stance_lit = "contradicting" if stance == "contradicting" else "supporting"

    if item is None:
        return CitationCheck(
            evidence_id=evidence_id,
            stance=stance_lit,
            exists_in_store=False,
            is_valid_evidence=False,
            alignment_passed=False,
            overlap_score=0.0,
            note="Citation ID does not exist in collected evidence store (possible hallucination).",
        )
    if not item.is_valid:
        return CitationCheck(
            evidence_id=evidence_id,
            stance=stance_lit,
            exists_in_store=True,
            is_valid_evidence=False,
            alignment_passed=False,
            overlap_score=0.0,
            note=f"Evidence exists but failed Stage 4 validation: {'; '.join(item.validation_issues)}",
        )
    if item.is_duplicate:
        return CitationCheck(
            evidence_id=evidence_id,
            stance=stance_lit,
            exists_in_store=True,
            is_valid_evidence=True,
            alignment_passed=False,
            overlap_score=0.0,
            note=f"Duplicate of '{item.duplicate_of_evidence_id}'; excluded from independent citation count.",
        )

    # Match strictly on content/observation — NOT source_name/source_type/service metadata.
    body_text = f"{item.redacted_content} {json.dumps(item.structured_observation, default=str) if item.structured_observation else ''}"
    claim_tokens = tokenize_meaningful(claim_text)
    ev_tokens = tokenize_meaningful(body_text)

    # Exclude the bare affected_service token from driving overlap by itself.
    svc_tokens = tokenize_meaningful(affected_service or item.service or "")
    claim_non_svc = claim_tokens - svc_tokens or claim_tokens
    ev_non_svc = ev_tokens - svc_tokens or ev_tokens

    if not claim_non_svc:
        return CitationCheck(
            evidence_id=evidence_id,
            stance=stance_lit,
            exists_in_store=True,
            is_valid_evidence=True,
            alignment_passed=False,
            overlap_score=0.0,
            note="Claim contains no discriminating content tokens to verify alignment.",
        )

    shared = claim_non_svc & ev_non_svc
    # Allow prefix stem matches (e.g., timeout/timeouts, collapse/collapsed) on tokens >= 5 chars.
    for ct in claim_non_svc - shared:
        if len(ct) >= 5 and any(
            et.startswith(ct[:5]) or ct.startswith(et[:5])
            for et in ev_non_svc
            if len(et) >= 5
        ):
            shared.add(ct)

    required_hits = min(min_overlap_tokens, max(1, len(claim_non_svc)))
    overlap_score = round(min(1.0, len(shared) / max(1, min(len(claim_non_svc), 6))), 3)

    # Basic polarity conflict check for "supporting" claims asserting failures against "healthy" evidence.
    polarity_conflict = False
    if stance_lit == "supporting":
        if _NEGATIVE_CLAIM_RE.search(claim_text) and _HEALTHY_EVIDENCE_RE.search(body_text):
            polarity_conflict = True

    passed = (len(shared) >= required_hits) and not polarity_conflict

    if polarity_conflict:
        note = (
            "Polarity conflict: evidence contains healthy/zero-error indicators while cited as "
            "supporting a failure/degradation claim; cannot treat as support."
        )
    elif passed:
        sample = ", ".join(sorted(shared)[:5])
        note = f"Heuristic content alignment passed via shared terms: {sample} (not full NLI entailment)."
    else:
        note = (
            f"Citation exists in store, but content overlap ({len(shared)}/{required_hits} non-service terms) "
            "is insufficient to support the claim."
        )

    return CitationCheck(
        evidence_id=evidence_id,
        stance=stance_lit,
        exists_in_store=True,
        is_valid_evidence=True,
        alignment_passed=passed,
        polarity_conflict=polarity_conflict,
        overlap_score=overlap_score,
        note=note,
    )
