/**
 * HTTP client for the AI Investigation module.
 *
 * This module ALWAYS calls the FastAPI adapter / Team C replacement at
 * `VITE_API_BASE_URL` (default http://localhost:8000). It never imports
 * `mockData.ts` and never falls back to hardcoded investigation results.
 * `VITE_DEMO_MODE` is intentionally ignored here.
 */

import type {
  HealthResponse,
  InvestigationPackage,
  InvestigationResult,
  InvestigationRequest,
  ScenarioSummary,
} from '../types/agent';

const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000').trim();
export const API_BASE_URL = (rawBaseUrl || 'http://localhost:8000').replace(/\/+$/, '');

const DEFAULT_INVESTIGATION_TIMEOUT_MS = 195_000;
const METADATA_TIMEOUT_MS = 10_000;

function resolveInvestigationTimeoutMs(): number {
  const raw = Number(import.meta.env.VITE_INVESTIGATION_TIMEOUT_MS);
  return Number.isFinite(raw) && raw >= 1_000 ? raw : DEFAULT_INVESTIGATION_TIMEOUT_MS;
}

/** Client-side wall-clock limit for synchronous investigation requests. */
export const INVESTIGATION_TIMEOUT_MS = resolveInvestigationTimeoutMs();
export const INVESTIGATION_TIMEOUT_LABEL = `${Math.round(INVESTIGATION_TIMEOUT_MS / 1000)}s`;

export type ApiErrorKind = 'network' | 'timeout' | 'validation' | 'not_found' | 'server';

export interface ValidationIssue {
  /** Dot-path field from FastAPI's 422 detail, e.g. `signal.timestamp`. */
  field: string;
  message: string;
}

export class InvestigationApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;
  readonly details: string[];
  readonly issues: ValidationIssue[];

  constructor(
    kind: ApiErrorKind,
    message: string,
    options: { status?: number | null; details?: string[]; issues?: ValidationIssue[] } = {},
  ) {
    super(message);
    this.name = 'InvestigationApiError';
    this.kind = kind;
    this.status = options.status ?? null;
    this.details = options.details ?? [];
    this.issues = options.issues ?? [];
  }
}

export function isInvestigationApiError(error: unknown): error is InvestigationApiError {
  return error instanceof InvestigationApiError;
}

export function toInvestigationApiError(error: unknown): InvestigationApiError {
  if (isInvestigationApiError(error)) return error;
  return new InvestigationApiError(
    'network',
    'An unexpected client error occurred while contacting the investigation service.',
    { details: [error instanceof Error ? error.message : String(error)] },
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function timeoutError(timeoutMs: number): InvestigationApiError {
  const seconds = Math.round(timeoutMs / 1000);
  return new InvestigationApiError(
    'timeout',
    `The investigation service at ${API_BASE_URL} did not respond within ${seconds} seconds. The client request was aborted.`,
  );
}

function networkError(): InvestigationApiError {
  return new InvestigationApiError(
    'network',
    `Unable to connect to the investigation service at ${API_BASE_URL}. Make sure the FastAPI adapter (falcon_api) is running on http://localhost:8000.`,
  );
}

function buildHttpError(status: number, parsed: unknown, rawText: string): InvestigationApiError {
  const detail = isRecord(parsed) ? parsed.detail : undefined;

  if (status === 422) {
    const issues: ValidationIssue[] = [];
    if (Array.isArray(detail)) {
      for (const item of detail) {
        if (!isRecord(item)) continue;
        const loc = Array.isArray(item.loc) ? item.loc.map((part) => String(part)) : [];
        const field = loc.filter((part) => part !== 'body').join('.') || 'request';
        const message = typeof item.msg === 'string' ? item.msg : 'Invalid value';
        issues.push({ field, message });
      }
    }
    const message =
      issues.length > 0
        ? 'The investigation request failed validation against Team B’s contracts.'
        : typeof detail === 'string' && detail.trim()
          ? detail
          : 'The investigation request is invalid.';
    return new InvestigationApiError('validation', message, {
      status,
      issues,
      details: issues.map((issue) => `${issue.field}: ${issue.message}`),
    });
  }

  if (typeof detail === 'string' && detail.trim().length > 0) {
    if (status === 404) return new InvestigationApiError('not_found', detail, { status });
    if (status === 504) return new InvestigationApiError('timeout', detail, { status });
    return new InvestigationApiError('server', detail, { status });
  }

  if (status === 504) return timeoutError(INVESTIGATION_TIMEOUT_MS);
  const snippet = rawText.trim().slice(0, 200);
  return new InvestigationApiError(
    'server',
    `The investigation service returned HTTP ${status}${snippet ? `: ${snippet}` : '.'}`,
    { status },
  );
}

interface RequestOptions {
  method: 'GET' | 'POST';
  body?: unknown;
  timeoutMs: number;
}

async function apiRequest(path: string, options: RequestOptions): Promise<unknown> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), options.timeoutMs);

  try {
    let response: Response;
    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        method: options.method,
        headers:
          options.body !== undefined
            ? { 'Content-Type': 'application/json', Accept: 'application/json' }
            : { Accept: 'application/json' },
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });
    } catch {
      if (controller.signal.aborted) throw timeoutError(options.timeoutMs);
      throw networkError();
    }

    let rawText: string;
    try {
      rawText = await response.text();
    } catch {
      if (controller.signal.aborted) throw timeoutError(options.timeoutMs);
      throw networkError();
    }

    let parsed: unknown = null;
    if (rawText.trim().length > 0) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }
    }

    if (!response.ok) {
      throw buildHttpError(response.status, parsed, rawText);
    }

    if (parsed === null) {
      throw new InvestigationApiError(
        'server',
        'The investigation service returned an empty or non-JSON response.',
        { status: response.status },
      );
    }

    return parsed;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function unexpectedShape(what: string): InvestigationApiError {
  return new InvestigationApiError(
    'server',
    `The investigation service returned an unexpected ${what} response shape. No partial or fabricated data is shown.`,
  );
}

function assertHealth(value: unknown): HealthResponse {
  if (
    !isRecord(value) ||
    typeof value.status !== 'string' ||
    typeof value.llm_provider !== 'string' ||
    typeof value.investigation_timeout_seconds !== 'number'
  ) {
    throw unexpectedShape('health');
  }
  return value as unknown as HealthResponse;
}

function assertScenarios(value: unknown): ScenarioSummary[] {
  if (!isRecord(value) || !Array.isArray(value.scenarios)) {
    throw unexpectedShape('scenarios');
  }
  const scenarios = value.scenarios;
  for (const scenario of scenarios) {
    if (
      !isRecord(scenario) ||
      typeof scenario.id !== 'string' ||
      typeof scenario.title !== 'string' ||
      !Array.isArray(scenario.available_sources)
    ) {
      throw unexpectedShape('scenarios');
    }
  }
  return scenarios as unknown as ScenarioSummary[];
}

const REQUIRED_RESULT_ARRAYS = [
  'affected_services',
  'evidence_collected',
  'evidence_gaps',
  'hypotheses',
  'hypothesis_evaluations',
  'recommendations',
  'risks_and_limitations',
  'stage_traces',
  'tool_calls',
  'partial_errors',
  'investigation_timeline',
] as const;

function assertInvestigationPackage(value: unknown, what: string): InvestigationPackage {
  if (!isRecord(value) || !isRecord(value.result) || typeof value.report_markdown !== 'string') {
    throw unexpectedShape(what);
  }
  const result = value.result as Partial<InvestigationResult> & Record<string, unknown>;
  if (
    typeof result.investigation_id !== 'string' ||
    typeof result.status !== 'string' ||
    typeof result.incident_summary !== 'string' ||
    !isRecord(result.triage) ||
    !isRecord(result.root_cause_analysis) ||
    !Array.isArray((result.root_cause_analysis as { causal_chain?: unknown }).causal_chain) ||
    !isRecord(result.model_usage) ||
    !Array.isArray((result.model_usage as { calls?: unknown }).calls) ||
    !isRecord(result.safety)
  ) {
    throw unexpectedShape(what);
  }
  for (const field of REQUIRED_RESULT_ARRAYS) {
    if (!Array.isArray(result[field])) throw unexpectedShape(what);
  }
  return value as unknown as InvestigationPackage;
}

/** GET /health — adapter liveness + provider mode (no secrets). */
export async function fetchHealth(): Promise<HealthResponse> {
  const data = await apiRequest('/health', { method: 'GET', timeoutMs: METADATA_TIMEOUT_MS });
  return assertHealth(data);
}

/** GET /api/v1/scenarios — registered Team B development fixture scenario(s). */
export async function fetchScenarios(): Promise<ScenarioSummary[]> {
  const data = await apiRequest('/api/v1/scenarios', { method: 'GET', timeoutMs: METADATA_TIMEOUT_MS });
  return assertScenarios(data);
}

/**
 * POST /api/v1/investigations/demo — one-click development scenario.
 * Synchronous request; the UI shows a loading state while Team B runs.
 */
export async function runDemoInvestigation(scenarioId: string): Promise<InvestigationPackage> {
  const data = await apiRequest('/api/v1/investigations/demo', {
    method: 'POST',
    body: { scenario_id: scenarioId },
    timeoutMs: INVESTIGATION_TIMEOUT_MS,
  });
  return assertInvestigationPackage(data, 'demo investigation');
}

/**
 * POST /api/v1/investigations — custom investigation validated by Team B's
 * `InvestigationRequest` Pydantic contract on the server.
 */
export async function runCustomInvestigation(request: InvestigationRequest): Promise<InvestigationPackage> {
  const data = await apiRequest('/api/v1/investigations', {
    method: 'POST',
    body: request,
    timeoutMs: INVESTIGATION_TIMEOUT_MS,
  });
  return assertInvestigationPackage(data, 'custom investigation');
}
