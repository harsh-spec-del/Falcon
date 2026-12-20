"""Thread-safe bounded LLM call & token budget manager with explicit fallback tracking."""

from __future__ import annotations

import json
import re
import threading
import time
from typing import Any, TypeVar

from pydantic import BaseModel, ValidationError

from agent_intelligence.config import InvestigationConfig
from agent_intelligence.contracts.output import LLMCallRecord, ModelUsageSummary
from agent_intelligence.providers.base import (
    BudgetExceededError,
    LLMProvider,
    LLMRequest,
    ProviderError,
)
from agent_intelligence.safety.redaction import redact_text

T = TypeVar("T", bound=BaseModel)


def estimate_tokens(text: str) -> int:
    """Conservative ~3 chars/token estimate used for pre-flight budget guards."""
    return max(1, (len(text) + 2) // 3)


def extract_json_payload(raw_text: str) -> dict[str, Any]:
    """Parse a single top-level JSON object strictly (stripping optional markdown fences)."""
    cleaned = (raw_text or "").strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError:
        start = cleaned.find("{")
        if start == -1:
            raise
        decoder = json.JSONDecoder()
        parsed, _ = decoder.raw_decode(cleaned, start)
    if not isinstance(parsed, dict):
        raise ValueError("Expected top-level JSON object from LLM response")
    return parsed


class ManagedLLMClient:
    """
    Thread-safe wrapper around an LLMProvider (plus optional explicit fallback) with:
    - atomic hard call-count & token-budget reservation under lock
    - bounded transient-only retries
    - strict Pydantic output validation
    - redacted audit trail in ModelUsageSummary (never silent fallback)
    """

    def __init__(
        self,
        primary: LLMProvider,
        config: InvestigationConfig,
        *,
        fallback: LLMProvider | None = None,
    ) -> None:
        self._primary = primary
        self._fallback = fallback
        self._config = config
        self._lock = threading.Lock()
        self._calls: list[LLMCallRecord] = []
        self._calls_reserved = 0
        self._tokens_used = 0
        self._tokens_reserved = 0

    @property
    def calls_used(self) -> int:
        with self._lock:
            return len(self._calls)

    @property
    def tokens_used(self) -> int:
        with self._lock:
            return self._tokens_used

    def summary(self) -> ModelUsageSummary:
        with self._lock:
            calls = list(self._calls)
        return ModelUsageSummary(
            total_calls=len(calls),
            successful_calls=sum(1 for c in calls if c.succeeded),
            failed_calls=sum(1 for c in calls if not c.succeeded),
            total_prompt_tokens=sum(c.prompt_tokens for c in calls),
            total_completion_tokens=sum(c.completion_tokens for c in calls),
            total_tokens=sum(c.total_tokens for c in calls),
            total_llm_latency_ms=round(sum(c.latency_ms for c in calls), 2),
            fallback_used=any(c.used_fallback for c in calls),
            calls=calls,
        )

    def _reserve_slot(self, request: LLMRequest, *, reserve_tokens: int) -> str:
        """Atomically reserve one call slot and estimated tokens before invoking the provider."""
        est_prompt = estimate_tokens(request.system_prompt) + estimate_tokens(request.user_prompt)
        with self._lock:
            if len(self._calls) + self._calls_reserved >= self._config.max_llm_calls:
                raise BudgetExceededError(
                    f"LLM call budget exhausted ({len(self._calls) + self._calls_reserved}/{self._config.max_llm_calls})"
                )
            if est_prompt > self._config.max_prompt_tokens_per_call:
                raise BudgetExceededError(
                    f"Prompt token estimate ({est_prompt}) exceeds per-call limit "
                    f"({self._config.max_prompt_tokens_per_call})"
                )
            if self._tokens_used + self._tokens_reserved + reserve_tokens > self._config.max_total_tokens:
                raise BudgetExceededError(
                    f"Token budget exhausted (used={self._tokens_used}, reserved={self._tokens_reserved}, "
                    f"needed~={reserve_tokens}, limit={self._config.max_total_tokens})"
                )
            self._calls_reserved += 1
            self._tokens_reserved += reserve_tokens
            call_num = len(self._calls) + self._calls_reserved
            return f"llm-{call_num}"

    def _release_and_record(
        self,
        *,
        reserved_tokens: int,
        record: LLMCallRecord,
    ) -> None:
        with self._lock:
            self._calls_reserved = max(0, self._calls_reserved - 1)
            self._tokens_reserved = max(0, self._tokens_reserved - reserved_tokens)
            self._tokens_used += record.total_tokens
            self._calls.append(record)

    def _invoke_with_retries(
        self,
        provider: LLMProvider,
        request: LLMRequest,
        *,
        used_fallback: bool,
        fallback_reason: str | None,
    ) -> str:
        last_exc: Exception | None = None
        max_attempts = 1 + self._config.llm_max_retries
        est_prompt = estimate_tokens(request.system_prompt) + estimate_tokens(request.user_prompt)
        safe_fb_reason = None
        if fallback_reason:
            safe_fb_reason, _, _ = redact_text(fallback_reason, max_chars=300)

        for attempt in range(1, max_attempts + 1):
            call_id = self._reserve_slot(request, reserve_tokens=est_prompt)
            start = time.perf_counter()
            try:
                resp = provider.generate(request, timeout_seconds=self._config.llm_timeout_seconds)
                latency_ms = round((time.perf_counter() - start) * 1000.0, 2)
                total = resp.total_tokens or (resp.prompt_tokens + resp.completion_tokens)
                self._release_and_record(
                    reserved_tokens=est_prompt,
                    record=LLMCallRecord(
                        call_id=call_id,
                        stage=request.stage,
                        provider=resp.provider,
                        model=resp.model,
                        prompt_version=request.prompt_version,
                        prompt_tokens=resp.prompt_tokens,
                        completion_tokens=resp.completion_tokens,
                        total_tokens=total,
                        latency_ms=latency_ms,
                        succeeded=True,
                        used_fallback=used_fallback,
                        fallback_reason=safe_fb_reason,
                    ),
                )
                return resp.content
            except ProviderError as exc:
                latency_ms = round((time.perf_counter() - start) * 1000.0, 2)
                last_exc = exc
                safe_err, _, _ = redact_text(str(exc), max_chars=400)
                self._release_and_record(
                    reserved_tokens=est_prompt,
                    record=LLMCallRecord(
                        call_id=call_id,
                        stage=request.stage,
                        provider=provider.provider_name,
                        model=provider.model_name,
                        prompt_version=request.prompt_version,
                        latency_ms=latency_ms,
                        succeeded=False,
                        used_fallback=used_fallback,
                        fallback_reason=safe_fb_reason,
                        error_message=safe_err,
                    ),
                )
                if not exc.transient or attempt >= max_attempts:
                    raise
                time.sleep(0.1 * attempt)
            except Exception as exc:  # pragma: no cover - defensive wrap
                latency_ms = round((time.perf_counter() - start) * 1000.0, 2)
                safe_err, _, _ = redact_text(str(exc), max_chars=400)
                self._release_and_record(
                    reserved_tokens=est_prompt,
                    record=LLMCallRecord(
                        call_id=call_id,
                        stage=request.stage,
                        provider=provider.provider_name,
                        model=provider.model_name,
                        prompt_version=request.prompt_version,
                        latency_ms=latency_ms,
                        succeeded=False,
                        used_fallback=used_fallback,
                        fallback_reason=safe_fb_reason,
                        error_message=safe_err,
                    ),
                )
                raise ProviderError(f"Unexpected LLM provider error: {safe_err}") from exc
        assert last_exc is not None
        raise last_exc

    def generate_structured(self, request: LLMRequest, schema: type[T]) -> T:
        """Execute a budgeted LLM call and validate its JSON output against a Pydantic schema."""
        try:
            raw_content = self._invoke_with_retries(
                self._primary, request, used_fallback=False, fallback_reason=None
            )
        except ProviderError as primary_exc:
            if self._fallback is None:
                raise
            raw_content = self._invoke_with_retries(
                self._fallback,
                request,
                used_fallback=True,
                fallback_reason=f"primary_failed:{primary_exc}",
            )

        try:
            payload = extract_json_payload(raw_content)
            return schema.model_validate(payload)
        except (json.JSONDecodeError, ValueError, ValidationError) as exc:
            safe_err, _, _ = redact_text(str(exc), max_chars=400)
            raise ProviderError(f"LLM output failed schema validation for {schema.__name__}: {safe_err}") from exc
