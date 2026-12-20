"""Provider-agnostic LLM interface and error types."""

from __future__ import annotations

from typing import Protocol, runtime_checkable

from pydantic import BaseModel, Field

from agent_intelligence.contracts.enums import StageName


class LLMRequest(BaseModel):
    """Structured prompt request issued by a workflow stage."""

    stage: StageName
    system_prompt: str
    user_prompt: str
    prompt_version: str
    max_completion_tokens: int = Field(default=1200, ge=64, le=8000)
    temperature: float = Field(default=0.0, ge=0.0, le=1.0)
    json_mode: bool = True


class LLMResponse(BaseModel):
    """Normalized LLM provider response with token and latency accounting."""

    content: str
    provider: str
    model: str
    prompt_tokens: int = Field(default=0, ge=0)
    completion_tokens: int = Field(default=0, ge=0)
    total_tokens: int = Field(default=0, ge=0)
    latency_ms: float = Field(default=0.0, ge=0.0)


class ProviderError(RuntimeError):
    """Raised when an LLM provider call fails."""

    def __init__(self, message: str, *, transient: bool = False) -> None:
        super().__init__(message)
        self.transient = transient


class BudgetExceededError(RuntimeError):
    """Raised before issuing an LLM call that would violate call or token budgets."""


@runtime_checkable
class LLMProvider(Protocol):
    """Minimal abstraction decoupling workflow logic from Groq/OpenAI/other providers."""

    @property
    def provider_name(self) -> str: ...

    @property
    def model_name(self) -> str: ...

    def generate(self, request: LLMRequest, timeout_seconds: float) -> LLMResponse:
        """Execute a single completion request and return text + usage metadata."""
        ...
