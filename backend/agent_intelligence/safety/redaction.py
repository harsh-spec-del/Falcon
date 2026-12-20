"""Deterministic secret/PII redaction and SHA-256 content hashing."""

from __future__ import annotations

import hashlib
import json
import re
from typing import Any

# Ordered from most specific to more general to prevent partial overlaps.
_REDACTION_PATTERNS: list[tuple[str, re.Pattern[str], str]] = [
    (
        "private_key",
        re.compile(r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----"),
        "[REDACTED_PRIVATE_KEY]",
    ),
    (
        "jwt",
        re.compile(r"\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b"),
        "[REDACTED_JWT]",
    ),
    (
        "bearer_token",
        re.compile(r"(?i)(bearer\s+)[A-Za-z0-9\-._~+/]+=*"),
        r"\1[REDACTED_TOKEN]",
    ),
    (
        "basic_auth",
        re.compile(r"(?i)(basic\s+)[A-Za-z0-9+/]{12,}={0,2}"),
        r"\1[REDACTED_TOKEN]",
    ),
    (
        "cookie_header",
        re.compile(r"(?i)\b((?:set-)?cookie\s*:\s*)([^\r\n;]{4,})"),
        r"\1[REDACTED_COOKIE]",
    ),
    (
        "cloud_or_saas_key",
        re.compile(
            r"\b(?:"
            r"(?:sk|gsk|pk)(?:[-_](?:live|test|proj))?[-_][A-Za-z0-9_\-]{12,}"
            r"|AKIA[0-9A-Z]{16}"
            r"|ASIA[0-9A-Z]{16}"
            r"|AIza[0-9A-Za-z\-_]{35}"
            r"|github_pat_[A-Za-z0-9_]{20,}"
            r"|(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}"
            r"|xox[a-z]-[A-Za-z0-9\-]{12,}"
            r")\b"
        ),
        "[REDACTED_API_KEY]",
    ),
    (
        "kv_secret",
        re.compile(
            r"(?i)\b(password|passwd|pwd|secret|api[_-]?key|x-api-key|access[_-]?token|"
            r"auth[_-]?token|refresh[_-]?token|session[_-]?token|client[_-]?secret|"
            r"aws[_-]?secret[_-]?access[_-]?key|aws[_-]?session[_-]?token)"
            r"(\s*[:=]\s*[\"']?)([^\s\"',;&}]{4,})"
        ),
        r"\1\2[REDACTED_SECRET]",
    ),
    (
        "url_credentials",
        re.compile(r"(https?|postgres(?:ql)?|mysql|redis|amqp|mongodb(?:\+srv)?)://([^:\s/@]+):([^@\s/]+)@"),
        r"\1://[REDACTED_USER]:[REDACTED_PASS]@",
    ),
    (
        "ssn",
        re.compile(r"\b(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b"),
        "[REDACTED_SSN]",
    ),
    (
        "payment_card",
        re.compile(r"\b(?:\d[ -]?){13,16}\b"),
        "[REDACTED_CARD]",
    ),
    (
        "email",
        re.compile(r"\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b"),
        "[REDACTED_EMAIL]",
    ),
    (
        "ipv4_private_or_public",
        re.compile(r"\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b"),
        "[REDACTED_IP]",
    ),
    (
        "phone",
        re.compile(r"(?<!\w)(?:\+?\d{1,3}[\s.-])?(?:\(\d{3}\)|\d{3})[\s.-]\d{3}[\s.-]\d{4}(?!\w)"),
        "[REDACTED_PHONE]",
    ),
]

# Match only genuine credential key names, NOT counters like prompt_tokens / max_tokens / token_count.
_SENSITIVE_KEY_RE = re.compile(
    r"(?i)(?:^|[_-])(?:password|passwd|pwd|secret|api[_-]?key|credential|credentials|"
    r"authorization|cookie|set[_-]?cookie|private[_-]?key|access[_-]?token|auth[_-]?token|"
    r"refresh[_-]?token|session[_-]?token|bearer[_-]?token|client[_-]?secret|ssn)(?:$|[_-])"
    r"|^(?:token|x-api-key|jwt|apiKey|accessToken|authToken|clientSecret)$"
)

_NON_SECRET_LABELS = {"email", "ipv4_private_or_public", "phone", "ssn", "payment_card"}


def redact_text(text: str, *, max_chars: int = 4000) -> tuple[str, bool, dict[str, int]]:
    """Redact common secrets/PII from untrusted text and enforce a hard length cap."""
    counts: dict[str, int] = {}
    cleaned = text or ""

    for label, pattern, replacement in _REDACTION_PATTERNS:
        cleaned, num_subs = pattern.subn(replacement, cleaned)
        if num_subs > 0:
            counts[label] = counts.get(label, 0) + num_subs

    truncated = False
    if len(cleaned) > max_chars:
        cleaned = cleaned[:max_chars] + "\n...[TRUNCATED]"
        truncated = True
        counts["truncated"] = 1

    redacted_sensitive = any(k != "truncated" for k in counts)
    return cleaned, redacted_sensitive, counts


def redact_structure(value: Any, *, max_str_chars: int = 1000, max_list_items: int = 100) -> tuple[Any, dict[str, int]]:
    """Recursively redact secrets/PII in nested structured observations and signal attributes."""
    total_counts: dict[str, int] = {}

    def _merge(sub: dict[str, int]) -> None:
        for k, v in sub.items():
            total_counts[k] = total_counts.get(k, 0) + v

    def _walk(node: Any) -> Any:
        if isinstance(node, str):
            redacted, _, counts = redact_text(node, max_chars=max_str_chars)
            _merge(counts)
            return redacted
        if isinstance(node, dict):
            result: dict[str, Any] = {}
            for k, v in node.items():
                key_str = str(k)
                if _SENSITIVE_KEY_RE.search(key_str):
                    result[key_str] = "[REDACTED_SECRET]"
                    total_counts["sensitive_key"] = total_counts.get("sensitive_key", 0) + 1
                else:
                    result[key_str] = _walk(v)
            return result
        if isinstance(node, list):
            if len(node) > max_list_items:
                total_counts["truncated_list"] = total_counts.get("truncated_list", 0) + 1
            return [_walk(item) for item in node[:max_list_items]]
        return node

    return _walk(value), total_counts


def contains_unredacted_secret(text: str) -> bool:
    """Stage 4 verification check that raw secret patterns are no longer present."""
    scrubbed = text or ""
    scrubbed = re.sub(r"(?i)bearer\s+\[REDACTED_TOKEN\]", "", scrubbed)
    scrubbed = re.sub(r"(?i)basic\s+\[REDACTED_TOKEN\]", "", scrubbed)
    scrubbed = re.sub(r"(?i)(?:set-)?cookie\s*:\s*\[REDACTED_COOKIE\]", "", scrubbed)
    scrubbed = re.sub(
        r"(?i)\b(?:password|passwd|pwd|secret|api[_-]?key|x-api-key|access[_-]?token|"
        r"auth[_-]?token|refresh[_-]?token|session[_-]?token|client[_-]?secret|"
        r"aws[_-]?secret[_-]?access[_-]?key|aws[_-]?session[_-]?token)"
        r"\s*[:=]\s*[\"']?\[REDACTED_SECRET\][\"']?",
        "",
        scrubbed,
    )
    scrubbed = re.sub(
        r"(https?|postgres(?:ql)?|mysql|redis|amqp|mongodb(?:\+srv)?)://\[REDACTED_USER\]:\[REDACTED_PASS\]@",
        r"\1://",
        scrubbed,
    )
    scrubbed = re.sub(
        r"\[REDACTED_(?:PRIVATE_KEY|JWT|TOKEN|API_KEY|COOKIE|SECRET|USER|PASS|SSN|CARD|EMAIL|IP|PHONE)\]",
        "",
        scrubbed,
    )
    for label, pattern, _ in _REDACTION_PATTERNS:
        if label in _NON_SECRET_LABELS:
            continue
        if pattern.search(scrubbed):
            return True
    return False


def compute_content_hash(content: str, structured: dict[str, Any] | None = None) -> str:
    """Deterministic SHA-256 hash over redacted content and normalized structured observation."""
    canonical = json.dumps(
        {"content": content, "structured": structured or {}},
        sort_keys=True,
        separators=(",", ":"),
        default=str,
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()
