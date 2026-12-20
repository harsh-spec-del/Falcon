"""Stage 5: Root-cause hypothesis generation with conservative deduplication."""

from __future__ import annotations

import re

from pydantic import BaseModel, ConfigDict, Field

from agent_intelligence.config import InvestigationConfig
from agent_intelligence.contracts.enums import StageName
from agent_intelligence.contracts.evidence import EvidenceGap, EvidenceItem
from agent_intelligence.contracts.reasoning import Hypothesis, TriageResult
from agent_intelligence.providers.base import BudgetExceededError, LLMRequest, ProviderError
from agent_intelligence.providers.budget import ManagedLLMClient
from agent_intelligence.version import PROMPT_VERSION
from agent_intelligence.workflow.prompts import HYPOTHESIS_SYSTEM_PROMPT, format_evidence_catalog
from agent_intelligence.workflow.validator import tokenize_meaningful

_VERSION_OR_NUM_RE = re.compile(r"\bv?\d+(?:\.\d+)+\b|\b\d{2,}\b")
_DISCRIMINATING_TERMS = {
    "upstream", "downstream", "inbound", "outbound",
    "increase", "increased", "decrease", "decreased",
    "enable", "enabled", "disable", "disabled",
    "added", "removed", "raised", "lowered",
    "read", "write", "cpu", "memory", "oom", "disk", "network", "dns", "tls",
    "auth", "lock", "deadlock", "cache", "database", "queue", "broker", "pool",
    "config", "deploy", "release", "rollback", "traffic", "client", "server",
}


class _LLMHypothesesOutput(BaseModel):
    model_config = ConfigDict(extra="ignore")
    hypotheses: list[Hypothesis] = Field(default_factory=list)


def _jaccard_similarity(a: set[str], b: set[str]) -> float:
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def _discriminating_signature(text: str) -> tuple[set[str], set[str]]:
    lowered = (text or "").lower()
    nums = set(_VERSION_OR_NUM_RE.findall(lowered))
    words = set(re.findall(r"[a-z]+", lowered)) & _DISCRIMINATING_TERMS
    return nums, words


def deduplicate_hypotheses(hypotheses: list[Hypothesis], *, threshold: float = 0.82) -> list[Hypothesis]:
    """
    Collapse only genuinely near-identical hypotheses.
    Never merges two hypotheses that differ in affected_component, version/number tokens,
    or discriminating directional/subsystem terms (e.g., upstream vs downstream, increase vs decrease).
    """
    kept: list[Hypothesis] = []
    kept_sigs: list[tuple[str, set[str], tuple[set[str], set[str]]]] = []

    for hyp in hypotheses:
        comp = hyp.affected_component.strip().lower()
        body = f"{hyp.description} {hyp.proposed_technical_mechanism}"
        tokens = tokenize_meaningful(body)
        sig = _discriminating_signature(body)
        is_dup = False
        for existing_comp, existing_tokens, existing_sig in kept_sigs:
            if comp != existing_comp:
                continue
            if sig != existing_sig:
                continue
            if _jaccard_similarity(tokens, existing_tokens) >= threshold:
                is_dup = True
                break
        if not is_dup:
            kept.append(hyp)
            kept_sigs.append((comp, tokens, sig))

    # Guarantee unique IDs without clobbering existing later IDs.
    used_ids: set[str] = set()
    normalized: list[Hypothesis] = []
    reserved = {h.hypothesis_id.strip() for h in kept if h.hypothesis_id.strip()}
    for hyp in kept:
        hid = hyp.hypothesis_id.strip()
        if not hid or hid in used_ids:
            counter = 1
            while f"H{counter}" in used_ids or f"H{counter}" in reserved:
                counter += 1
            hid = f"H{counter}"
        used_ids.add(hid)
        reserved.add(hid)
        normalized.append(hyp.model_copy(update={"hypothesis_id": hid}))
    return normalized


def generate_hypotheses(
    *,
    triage: TriageResult,
    evidence: list[EvidenceItem],
    gaps: list[EvidenceGap],
    config: InvestigationConfig,
    llm_client: ManagedLLMClient,
) -> tuple[list[Hypothesis], list[str], bool]:
    """
    Generate multiple plausible root-cause hypotheses using one bounded LLM call.
    Returns (hypotheses, errors, llm_failed). Never fabricates hypotheses on LLM failure.
    """
    valid_unique = [e for e in evidence if e.is_valid and not e.is_duplicate]
    if not valid_unique:
        return [], ["No valid unique evidence available for hypothesis generation."], False

    catalog = format_evidence_catalog(valid_unique, gaps)
    user_prompt = (
        f"SIGNAL:\n"
        f"- type: {triage.signal_type}\n"
        f"- affected_service: {triage.affected_service}\n"
        f"- severity: {triage.severity.value}\n"
        f"- timestamp: {triage.timestamp}\n"
        f"- classification: {triage.classification.value}\n"
        f"- max_hypotheses: {config.max_hypotheses}\n\n"
        f"{catalog}"
    )

    try:
        output = llm_client.generate_structured(
            LLMRequest(
                stage=StageName.HYPOTHESIS_GENERATION,
                system_prompt=HYPOTHESIS_SYSTEM_PROMPT,
                user_prompt=user_prompt,
                prompt_version=PROMPT_VERSION,
                max_completion_tokens=config.max_completion_tokens_per_call,
            ),
            _LLMHypothesesOutput,
        )
    except (ProviderError, BudgetExceededError) as exc:
        return [], [f"hypothesis_generation_failed: {exc}"], True

    deduped = deduplicate_hypotheses(output.hypotheses)[: config.max_hypotheses]
    return deduped, [], False
