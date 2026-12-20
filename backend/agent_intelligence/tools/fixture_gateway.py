"""
Simulated in-memory ReadOnlyEvidenceGateway for local development, tests, and evals.
NOT a production database or Team C replacement.
"""

from __future__ import annotations

import time

from agent_intelligence.contracts.enums import SourceType
from agent_intelligence.contracts.evidence import PlannedOperation, RawEvidenceRecord
from agent_intelligence.contracts.gateway import GatewayError


class FixtureEvidenceGateway:
    """In-memory read-only gateway backed by fixture records and optional failure injection."""

    def __init__(
        self,
        records_by_source: dict[SourceType, list[RawEvidenceRecord]] | None = None,
        *,
        errors_by_source: dict[SourceType, GatewayError] | None = None,
        delays_by_source: dict[SourceType, float] | None = None,
    ) -> None:
        self._records = records_by_source or {}
        self._errors = errors_by_source or {}
        self._delays = delays_by_source or {}
        self.call_history: list[tuple[str, str, SourceType]] = []

    def execute_read_only(
        self,
        investigation_id: str,
        operation: PlannedOperation,
        timeout_seconds: float,
    ) -> list[RawEvidenceRecord]:
        del timeout_seconds
        self.call_history.append((investigation_id, operation.operation_id, operation.source_type))

        delay = self._delays.get(operation.source_type, 0.0)
        if delay > 0:
            time.sleep(delay)

        err = self._errors.get(operation.source_type)
        if err is not None:
            raise err

        return list(self._records.get(operation.source_type, []))

    @property
    def records_by_source(self) -> dict[SourceType, list[RawEvidenceRecord]]:
        """Read-only shallow copy of the fixture records served by this gateway (dev tooling only)."""
        return {source_type: list(records) for source_type, records in self._records.items()}
