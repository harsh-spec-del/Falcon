"""Safety guardrail blocking executable commands or state-changing instructions in recommendations."""

from __future__ import annotations

import re

_COMMAND_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("code_block", re.compile(r"```(?:bash|sh|shell|zsh|powershell|pwsh|cmd|sql|python|py|node|js)?\s*[\r\n][\s\S]*?```", re.IGNORECASE)),
    ("kubectl_cmd", re.compile(r"(?i)\bkubectl\s+(?:apply|delete|patch|scale|rollout|exec|edit|drain|cordon|uncordon|set|replace|create|cp)\b[^`\n;]*")),
    ("helm_cmd", re.compile(r"(?i)\bhelm\s+(?:install|upgrade|uninstall|delete|rollback)\b[^`\n;]*")),
    ("docker_cmd", re.compile(r"(?i)\bdocker(?:-compose)?\s+(?:rm|kill|stop|start|restart|exec|up|down|push|run|build|prune)\b[^`\n;]*")),
    ("systemctl_or_service_cmd", re.compile(r"(?i)\b(?:systemctl\s+(?:restart|stop|start|reload|disable|enable|mask)|service\s+[A-Za-z0-9_.-]+\s+(?:restart|stop|start|reload))\b[^`\n;]*")),
    ("cloud_cli_cmd", re.compile(r"(?i)\b(?:aws|gcloud|az)\s+[a-z0-9-]+\s+[a-z0-9-]+[^`\n;]*")),
    ("shell_exec_or_destructive", re.compile(r"(?i)\b(?:sudo\s+|ssh\s+|rm\s+-[a-z]*r[a-z]*f|chmod\s+777|chown\s+|kill\s+-9|pkill\s+|killall\s+|(?:bash|sh|zsh|python3?|node)\s+-[ce]\s+|curl\s+[^`\n;]*(?:-X\s*(?:POST|PUT|PATCH|DELETE)|\|\s*(?:sh|bash))|wget\s+[^`\n;]*\|\s*(?:sh|bash))\b[^`\n;]*")),
    ("powershell_mutation", re.compile(r"(?i)\b(?:Invoke-Expression|iex\s+|Remove-Item|Restart-Service|Stop-Service|Set-Service|Start-Service|Invoke-WebRequest\s+[^`\n;]*-Method\s+(?:POST|PUT|DELETE))\b[^`\n;]*")),
    ("terraform_cmd", re.compile(r"(?i)\bterraform\s+(?:apply|destroy|taint|untaint|import|state\s+rm)\b[^`\n;]*")),
    ("git_mutation", re.compile(r"(?i)\bgit\s+(?:reset\s+--hard|push\s+(?:--force|-f)|clean\s+-[a-z]*f|revert\s+|checkout\s+--)\b[^`\n;]*")),
    ("db_cli_mutation", re.compile(r"(?i)\b(?:redis-cli\s+(?:flushall|flushdb|del|config\s+set)|psql\s+[^`\n;]*-c\b|mysql\s+[^`\n;]*-e\b|mongosh?\s+[^`\n;]*--eval)\b[^`\n;]*")),
    ("sql_mutation", re.compile(r"(?i)\b(?:DROP\s+(?:TABLE|DATABASE|INDEX|SCHEMA)|TRUNCATE\s+TABLE|DELETE\s+FROM|ALTER\s+(?:TABLE|DATABASE)|UPDATE\s+\w+\s+SET|INSERT\s+INTO|CREATE\s+TABLE|GRANT\s+ALL|REVOKE\s+)\b[^`\n;]*")),
]


def sanitize_advisory_text(text: str) -> tuple[str, list[str]]:
    """
    Strip executable shell/cloud/SQL/infra commands and fenced code blocks from advisory text.
    NOTE: Regex filtering is defense-in-depth, not a proof against arbitrary natural-language
    paraphrasing. Human review remains mandatory.
    """
    cleaned = text or ""
    blocked: list[str] = []
    for label, pattern in _COMMAND_PATTERNS:
        cleaned, count = pattern.subn("[REMOVED_EXECUTABLE_COMMAND]", cleaned)
        if count > 0:
            blocked.append(f"{label}({count})")
    return cleaned, blocked
