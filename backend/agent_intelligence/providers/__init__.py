"""LLM provider abstraction and factory."""

from agent_intelligence.config import InvestigationConfig
from agent_intelligence.providers.base import (
    BudgetExceededError,
    LLMProvider,
    LLMRequest,
    LLMResponse,
    ProviderError,
)
from agent_intelligence.providers.budget import ManagedLLMClient
from agent_intelligence.providers.mock_provider import MockLLMProvider
from agent_intelligence.providers.openai_compat import OpenAICompatibleProvider


def build_providers_from_config(
    config: InvestigationConfig,
) -> tuple[LLMProvider, LLMProvider | None]:
    """Construct primary (and optional explicit fallback) provider from InvestigationConfig."""
    if config.llm_provider == "mock":
        primary: LLMProvider = MockLLMProvider()
    else:
        primary = OpenAICompatibleProvider(
            provider_name=config.llm_provider,
            base_url=config.llm_base_url,
            api_key=config.llm_api_key or "",
            model=config.llm_model,
        )

    fallback: LLMProvider | None = None
    if config.llm_fallback_provider:
        if config.llm_fallback_provider == "mock":
            fallback = MockLLMProvider(provider_name="mock-fallback")
        else:
            fallback = OpenAICompatibleProvider(
                provider_name=config.llm_fallback_provider,
                base_url=config.llm_fallback_base_url or config.llm_base_url,
                api_key=config.llm_fallback_api_key or "",
                model=config.llm_fallback_model or config.llm_model,
            )
    return primary, fallback


__all__ = [
    "BudgetExceededError",
    "LLMProvider",
    "LLMRequest",
    "LLMResponse",
    "ManagedLLMClient",
    "MockLLMProvider",
    "OpenAICompatibleProvider",
    "ProviderError",
    "build_providers_from_config",
]
