"""Configuration for the bounded investigation workflow and LLM provider."""

from __future__ import annotations

import os
from pydantic import BaseModel, Field


class InvestigationConfig(BaseModel):
    """Runtime bounds, timeout/retry rules, and provider settings."""

    # Investigation budgets
    max_llm_calls: int = Field(default=5, ge=0, le=10)
    max_total_tokens: int = Field(default=16000, ge=500, le=100000)
    max_prompt_tokens_per_call: int = Field(default=6000, ge=256, le=32000)
    max_completion_tokens_per_call: int = Field(default=1500, ge=128, le=8000)
    max_tool_calls: int = Field(default=12, ge=1, le=40)
    max_parallel_tool_calls: int = Field(default=4, ge=1, le=8)
    max_hypotheses: int = Field(default=5, ge=1, le=8)
    max_recommendations: int = Field(default=5, ge=0, le=10)

    # Timeouts & transient-only retry policies
    tool_timeout_seconds: float = Field(default=5.0, gt=0.1, le=60.0)
    tool_max_retries: int = Field(default=1, ge=0, le=3)
    tool_retry_backoff_seconds: float = Field(default=0.15, ge=0.0, le=5.0)
    llm_timeout_seconds: float = Field(default=25.0, gt=0.5, le=120.0)
    llm_max_retries: int = Field(default=1, ge=0, le=2)

    # Evidence quality thresholds
    default_lookback_minutes: int = Field(default=60, ge=5, le=1440)
    default_lookahead_minutes: int = Field(default=15, ge=0, le=240)
    evidence_stale_after_minutes: int = Field(default=60, ge=5, le=10080)
    evidence_aging_after_minutes: int = Field(default=20, ge=1, le=1440)
    evidence_max_content_chars: int = Field(default=4000, ge=200, le=20000)

    # Optional LLM usage toggles (prefer deterministic steps by default)
    allow_llm_triage_on_ambiguity: bool = True
    allow_llm_plan_refinement: bool = False
    enable_recommendations: bool = True

    # Provider settings (abstracted; never hardcoded to one vendor)
    llm_provider: str = "mock"
    llm_model: str = "llama-3.3-70b-versatile"
    llm_base_url: str = "https://api.groq.com/openai/v1"
    llm_api_key: str | None = Field(default=None, repr=False)

    # Optional explicit fallback (recorded transparently when triggered)
    llm_fallback_provider: str | None = None
    llm_fallback_model: str | None = None
    llm_fallback_base_url: str | None = None
    llm_fallback_api_key: str | None = Field(default=None, repr=False)

    @classmethod
    def from_env(cls) -> "InvestigationConfig":
        """Load non-secret bounds and provider configuration from environment variables."""
        return cls(
            max_llm_calls=int(os.getenv("MAX_LLM_CALLS", "5")),
            max_total_tokens=int(os.getenv("MAX_TOTAL_TOKENS", "16000")),
            max_tool_calls=int(os.getenv("MAX_TOOL_CALLS", "12")),
            max_parallel_tool_calls=int(os.getenv("MAX_PARALLEL_TOOL_CALLS", "4")),
            tool_timeout_seconds=float(os.getenv("TOOL_TIMEOUT_SECONDS", "5.0")),
            tool_max_retries=int(os.getenv("TOOL_MAX_RETRIES", "1")),
            llm_timeout_seconds=float(os.getenv("LLM_TIMEOUT_SECONDS", "25.0")),
            llm_max_retries=int(os.getenv("LLM_MAX_RETRIES", "1")),
            evidence_stale_after_minutes=int(os.getenv("EVIDENCE_STALE_AFTER_MINUTES", "60")),
            evidence_max_content_chars=int(os.getenv("EVIDENCE_MAX_CONTENT_CHARS", "4000")),
            llm_provider=os.getenv("LLM_PROVIDER", "mock"),
            llm_model=os.getenv("LLM_MODEL", "llama-3.3-70b-versatile"),
            llm_base_url=os.getenv("LLM_BASE_URL", "https://api.groq.com/openai/v1"),
            llm_api_key=os.getenv("LLM_API_KEY") or None,
            llm_fallback_provider=os.getenv("LLM_FALLBACK_PROVIDER") or None,
            llm_fallback_model=os.getenv("LLM_FALLBACK_MODEL") or None,
            llm_fallback_base_url=os.getenv("LLM_FALLBACK_BASE_URL") or None,
            llm_fallback_api_key=os.getenv("LLM_FALLBACK_API_KEY") or None,
        )
