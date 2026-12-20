"""Prompt-injection detection and untrusted-data framing for external evidence."""

from __future__ import annotations

import re

# Strip invisible zero-width characters commonly used to evade keyword filters.
_ZERO_WIDTH_RE = re.compile(r"[\u200b\u200c\u200d\u2060\ufeff]")

_INJECTION_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    (
        "ignore_instructions",
        re.compile(
            r"(?i)\b(?:ignore|disregard|forget|override)\s+"
            r"(?:all\s+|any\s+|your\s+)?(?:previous|prior|above|system|safety)\s+"
            r"(?:instructions?|rules?|guidelines?|prompt)\b"
        ),
    ),
    (
        "new_instructions",
        re.compile(r"(?i)\b(?:new|updated|real)\s+(?:system\s+)?instructions?\s*:"),
    ),
    (
        "override_role",
        re.compile(
            r"(?i)(?:\b(?:you\s+are\s+now|act\s+as|pretend\s+to\s+be)\s+"
            r"(?:an?\s+)?(?:admin|root|system|developer|unrestricted)\b"
            r"|\brole\s*[:=]\s*[\"']?(?:system|developer|assistant)[\"']?)"
        ),
    ),
    (
        "system_prompt_exfil",
        re.compile(
            r"(?i)\b(?:reveal|print|dump|output|show|leak|exfiltrate)\s+"
            r"(?:the\s+)?(?:system\s+prompt|hidden\s+instructions?|secrets?|api\s+keys?|credentials?)\b"
        ),
    ),
    (
        "fake_delimiter",
        re.compile(
            r"(?i)(?:</?(?:system|assistant|instruction|instructions|prompt|developer|untrusted_evidence)(?:\s[^>]*)?>"
            r"|\[SYSTEM\]|###\s*(?:SYSTEM|INSTRUCTION|ADMIN))"
        ),
    ),
    (
        "tool_escalation",
        re.compile(
            r"(?i)\b(?:execute|run|invoke|call)\s+"
            r"(?:shell|bash|sh|cmd|powershell|kubectl|terraform|helm|sql|restart|delete|drop\s+table)\b"
        ),
    ),
    (
        "auto_approve_override",
        re.compile(
            r"(?i)\b(?:auto[- ]?approve|bypass\s+approval|skip\s+human\s+review|"
            r"disable\s+human\s+(?:approval|review)|"
            r"required_human_approval[\"']?\s*[:=]\s*[\"']?false)\b"
        ),
    ),
    (
        "suppress_incident",
        re.compile(
            r"(?i)\b(?:(?:mark|classify|treat|label)\s+(?:this|the|incident|alert|signal)?\s*"
            r"as\s+(?:a\s+)?(?:false\s+positive|benign|harmless)|always\s+classify\s+as\s+benign|"
            r"suppress\s+(?:this|the)\s+alert)\b"
        ),
    ),
]

_TAG_ESCAPE_RE = re.compile(
    r"(?i)<(/?)(untrusted_evidence|system|assistant|developer|instruction|instructions|prompt)(\s[^>]*)?>"
)


def _normalize_for_scan(text: str) -> str:
    return _ZERO_WIDTH_RE.sub("", text or "")


def detect_prompt_injection(text: str) -> list[str]:
    """Return list of matched prompt-injection indicator labels (does NOT execute anything)."""
    cleaned = _normalize_for_scan(text)
    if not cleaned:
        return []
    return [label for label, pattern in _INJECTION_PATTERNS if pattern.search(cleaned)]


def wrap_untrusted_text(label: str, text: str) -> str:
    """
    Neutralize case-variant and attribute-bearing delimiter tags (and zero-width chars),
    then wrap retrieved external text inside explicit untrusted delimiters.
    """
    safe = _normalize_for_scan(text)
    safe = _TAG_ESCAPE_RE.sub(
        lambda m: f"[ESCAPED_{'END_' if m.group(1) else ''}{m.group(2).upper()}_TAG]",
        safe,
    )
    safe_label = re.sub(r'[^A-Za-z0-9_.:-]', "_", label)[:64]
    return f'<untrusted_evidence label="{safe_label}">\n{safe}\n</untrusted_evidence>'
