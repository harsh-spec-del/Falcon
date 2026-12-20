"""Read-only evidence gateway contract & cooperative cancellation token."""

from __future__ import annotations

import threading
from typing import Protocol, runtime_checkable

from agent_intelligence.contracts.evidence import PlannedOperation, RawEvidenceRecord


class CancellationToken:
    """Thread-safe cooperative cancellation token passed from Team C."""

    def __init__(self) -> None:
        self._event = threading.Event()
        self._reason: str | None = None

    def cancel(self, reason: str = "Cancelled by caller") -> None:
        self._reason = reason
        self._event.set()

    @property
    def is_cancelled(self) -> bool:
        return self._event.is_set()

    @property
    def reason(self) -> str | None:
        return self._reason


class GatewayError(RuntimeError):
    """Raised by a ReadOnlyEvidenceGateway on source errors."""

    def __init__(
        self,
        message: str,
        *,
        transient: bool = False,
        reason: str = "GATEWAY_ERROR",
    ) -> None:
        super().__init__(message)
        self.transient = transient
        self.reason = reason


@runtime_checkable
class ReadOnlyEvidenceGateway(Protocol):
    """
    Approved read-only interface implemented by Team C (or FixtureEvidenceGateway in dev/tests).

    Team B MUST only retrieve evidence through this gateway — never directly from
    production databases, shells, or unapproved external services.
    """

    def execute_read_only(
        self,
        investigation_id: str,
        operation: PlannedOperation,
        timeout_seconds: float,
    ) -> list[RawEvidenceRecord]:
        """Execute a single approved read-only evidence query and return raw records."""
        ...
