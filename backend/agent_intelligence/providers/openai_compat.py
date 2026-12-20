"""
OpenAI-compatible REST LLM provider using httpx.
Works with Groq (https://api.groq.com/openai/v1), OpenAI, vLLM, Ollama, etc.
"""

from __future__ import annotations

import time
from typing import Any

import httpx

from agent_intelligence.providers.base import LLMRequest, LLMResponse, ProviderError
from agent_intelligence.safety.redaction import redact_text


class OpenAICompatibleProvider:
    """Thin provider-agnostic REST client with no heavy SDK lock-in."""

    def __init__(
        self,
        *,
        provider_name: str,
        base_url: str,
        api_key: str,
        model: str,
    ) -> None:
        if not api_key:
            raise ValueError(f"API key is required for provider '{provider_name}'")
        self._provider_name = provider_name
        self._base_url = base_url.rstrip("/")
        self._api_key = api_key
        self._model = model

    @property
    def provider_name(self) -> str:
        return self._provider_name

    @property
    def model_name(self) -> str:
        return self._model

    def generate(self, request: LLMRequest, timeout_seconds: float) -> LLMResponse:
        url = f"{self._base_url}/chat/completions"
        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
        }
        payload: dict[str, Any] = {
            "model": self._model,
            "temperature": request.temperature,
            "max_tokens": request.max_completion_tokens,
            "messages": [
                {"role": "system", "content": request.system_prompt},
                {"role": "user", "content": request.user_prompt},
            ],
        }
        if request.json_mode:
            payload["response_format"] = {"type": "json_object"}

        start = time.perf_counter()
        try:
            with httpx.Client(timeout=timeout_seconds) as client:
                response = client.post(url, headers=headers, json=payload)
        except httpx.TimeoutException as exc:
            raise ProviderError(f"LLM request timed out after {timeout_seconds}s", transient=True) from exc
        except httpx.TransportError as exc:
            raise ProviderError(f"LLM transport error: {exc}", transient=True) from exc

        latency_ms = round((time.perf_counter() - start) * 1000.0, 2)

        if response.status_code in (429, 500, 502, 503, 504):
            err_body, _, _ = redact_text(response.text[:400], max_chars=300)
            raise ProviderError(
                f"Transient HTTP {response.status_code} from {self._provider_name}: {err_body}",
                transient=True,
            )
        if response.status_code >= 400:
            err_body, _, _ = redact_text(response.text[:400], max_chars=300)
            raise ProviderError(
                f"HTTP {response.status_code} from {self._provider_name}: {err_body}",
                transient=False,
            )

        try:
            data = response.json()
        except ValueError as exc:
            raise ProviderError(
                f"Non-JSON HTTP {response.status_code} response from {self._provider_name}: {exc}",
                transient=True,
            ) from exc
        try:
            content = data["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError) as exc:
            raise ProviderError(f"Unexpected response envelope from {self._provider_name}: {exc}") from exc

        usage = data.get("usage") or {}
        prompt_tokens = int(usage.get("prompt_tokens") or 0)
        completion_tokens = int(usage.get("completion_tokens") or 0)
        total_tokens = int(usage.get("total_tokens") or (prompt_tokens + completion_tokens))
        return LLMResponse(
            content=str(content),
            provider=self._provider_name,
            model=str(data.get("model") or self._model),
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=total_tokens,
            latency_ms=latency_ms,
        )
