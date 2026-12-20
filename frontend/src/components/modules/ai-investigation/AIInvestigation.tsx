import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FlaskConical,
  Info,
  Loader2,
  Network,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import {
  API_BASE_URL,
  fetchHealth,
  fetchScenarios,
  INVESTIGATION_TIMEOUT_LABEL,
  runCustomInvestigation,
  runDemoInvestigation,
  toInvestigationApiError,
  type InvestigationApiError,
  type ValidationIssue,
} from '../../../api/agentClient';
import type {
  HealthResponse,
  InvestigationPackage,
  InvestigationRequest,
  ScenarioSummary,
  SourceAvailability,
} from '../../../types/agent';
import { cn } from '../../../utils/format';
import {
  EMPTY_CUSTOM_FORM,
  InvestigationLauncher,
  type CustomFormErrors,
  type CustomFormState,
} from './InvestigationLauncher';
import { InvestigationResults, type RunMeta } from './InvestigationResults';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type Stage = 'configure' | 'running' | 'result' | 'error';

type LastRun =
  | { type: 'demo'; scenarioId: string; label: string }
  | { type: 'custom'; request: InvestigationRequest; label: string };

const SERVER_FIELD_TO_FORM_FIELD: Record<string, keyof CustomFormState> = {
  'signal.signal_type': 'signalType',
  'signal.affected_service': 'affectedService',
  'signal.severity': 'severity',
  'signal.environment': 'environment',
  'signal.summary': 'summary',
  'signal.timestamp': 'timestamp',
};

function mapServerIssues(issues: ValidationIssue[]): CustomFormErrors {
  const errors: CustomFormErrors = {};
  for (const issue of issues) {
    const formField = SERVER_FIELD_TO_FORM_FIELD[issue.field];
    if (formField && !errors[formField]) {
      errors[formField] = issue.message;
    }
  }
  return errors;
}

function createClientId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function errorKindMeta(kind: InvestigationApiError['kind']): {
  label: string;
  title: string;
  guidance: string;
  icon: ReactNode;
  badgeClass: string;
  iconWrapClass: string;
} {
  switch (kind) {
    case 'network':
      return {
        label: 'NETWORK ERROR',
        title: 'Unable to reach the investigation service',
        guidance: `Check that the FastAPI adapter is running at ${API_BASE_URL} and that its CORS configuration allows this frontend origin. No mock or fallback result is substituted.`,
        icon: <WifiOff className="h-5 w-5" />,
        badgeClass: 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
        iconWrapClass: 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]',
      };
    case 'timeout':
      return {
        label: 'TIMEOUT',
        title: 'The investigation request timed out',
        guidance: `The client-side limit is ${INVESTIGATION_TIMEOUT_LABEL}. If the server returned a gateway timeout, the bounded server limit was reached. A server-side run that is still executing cannot be cancelled through this synchronous interface.`,
        icon: <Clock className="h-5 w-5" />,
        badgeClass: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
        iconWrapClass: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
      };
    case 'validation':
      return {
        label: 'VALIDATION ERROR',
        title: 'The investigation request was rejected by contract validation',
        guidance: 'Team B’s Pydantic contracts are authoritative. Correct the highlighted inputs and submit again. No investigation was executed.',
        icon: <AlertCircle className="h-5 w-5" />,
        badgeClass: 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]',
        iconWrapClass: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
      };
    case 'not_found':
      return {
        label: 'NOT FOUND',
        title: 'The requested investigation resource was not found',
        guidance: 'The adapter does not recognise this scenario or endpoint. Refresh service status and choose an available development scenario.',
        icon: <AlertCircle className="h-5 w-5" />,
        badgeClass: 'border-[#CBD5E1] bg-[#F8FAFC] text-[#334155]',
        iconWrapClass: 'border-[#CBD5E1] bg-[#F1F5F9] text-[#475569]',
      };
    case 'server':
    default:
      return {
        label: 'SERVER ERROR',
        title: 'The investigation service returned an error',
        guidance: 'The adapter did not return a usable InvestigationPackage. No partial or fabricated result is shown. Check the adapter logs for the server-side cause.',
        icon: <Server className="h-5 w-5" />,
        badgeClass: 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
        iconWrapClass: 'border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]',
      };
  }
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function AdapterStatus({
  health,
  loading,
  healthError,
  onRefresh,
}: {
  health: HealthResponse | null;
  loading: boolean;
  healthError: string | null;
  onRefresh: () => void;
}) {
  if (loading && !health && !healthError) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-3.5 py-2.5 text-[11px] font-semibold text-[#475569]">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0038FF]" />
        Checking adapter status…
      </div>
    );
  }

  if (healthError || !health) {
    return (
      <div
        className="flex max-w-sm flex-col gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-3"
        data-testid="adapter-status-unavailable"
      >
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#B91C1C]">
            <AlertCircle className="h-3.5 w-3.5" />
            Adapter unavailable
          </span>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-md border border-[#FECACA] bg-white px-2 py-1 text-[10px] font-semibold text-[#B91C1C] hover:border-[#DC2626] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={cn('h-3 w-3', loading && 'animate-spin')} />
            Retry
          </button>
        </div>
        <p className="break-words text-[10.5px] leading-relaxed text-[#7F1D1D]">
          {healthError ?? `No health response from ${API_BASE_URL}.`}
        </p>
      </div>
    );
  }

  return (
    <div
      className="flex max-w-sm flex-col gap-2 rounded-xl border border-[#A7F3D0] bg-[#F0FDF9] px-3.5 py-3"
      data-testid="adapter-status-online"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#047857]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Adapter online
        </span>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-md border border-[#A7F3D0] bg-white px-2 py-1 text-[10px] font-semibold text-[#047857] hover:border-[#059669] disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={cn('h-3 w-3', loading && 'animate-spin')} />
          Refresh
        </button>
      </div>
      <dl className="grid grid-cols-1 gap-x-3 gap-y-1 text-[10px] leading-snug text-[#065F46] sm:grid-cols-2">
        <div>
          <dt className="inline font-semibold">LLM: </dt>
          <dd className="font-mono-tabular inline break-all">
            {health.llm_provider} · {health.llm_model}
          </dd>
        </div>
        <div>
          <dt className="inline font-semibold">Server timeout: </dt>
          <dd className="font-mono-tabular inline">{health.investigation_timeout_seconds}s</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="inline font-semibold">Adapter: </dt>
          <dd className="font-mono-tabular inline break-all">
            v{health.adapter_version} · {health.mode}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function FixtureModeBanner({ scenarioCount }: { scenarioCount: number | null }) {
  return (
    <section
      className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4 sm:p-5"
      role="note"
      aria-label="Development fixture mode notice"
      data-testid="fixture-mode-banner"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#FDE68A] bg-white text-[#B45309]">
          <FlaskConical className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="font-display text-[13px] font-extrabold leading-snug tracking-tight text-[#78350F] sm:text-sm">
            DEVELOPMENT FIXTURE MODE — Live Team C evidence integration is not connected.
          </p>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#78350F]">
            Evidence is served only from registered development fixtures inside Team B. No live telemetry, production
            systems, or Team C connectors are used. Results still come from Team B’s real orchestrator, and held-out
            evaluation scenarios are never loaded by the app.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-md border border-[#FDE68A] bg-white/70 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-[#92400E]">
              <ShieldCheck className="h-3 w-3" /> Read-only
            </span>
            <span className="rounded-md border border-[#FDE68A] bg-white/70 px-1.5 py-0.5 font-mono-tabular text-[9.5px] font-bold uppercase tracking-wide text-[#92400E]">
              Temporary Team C stand-in
            </span>
            {scenarioCount !== null && (
              <span className="font-mono-tabular rounded-md border border-[#FDE68A] bg-white/70 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-[#92400E]">
                {scenarioCount} dev scenario{scenarioCount === 1 ? '' : 's'}
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function RunningPanel({
  runMeta,
  startedAt,
  health,
}: {
  runMeta: RunMeta;
  startedAt: number;
  health: HealthResponse | null;
}) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 250);
    return () => window.clearInterval(timer);
  }, [startedAt]);

  const serverTimeout =
    health && typeof health.investigation_timeout_seconds === 'number'
      ? `${health.investigation_timeout_seconds}s`
      : 'configured server limit';

  return (
    <section
      className="card-surface overflow-hidden"
      role="status"
      aria-live="polite"
      data-testid="investigation-loading"
    >
      <div className="h-1.5 w-full bg-[#0038FF]" aria-hidden="true" />
      <div className="flex flex-col items-center px-6 py-12 text-center sm:py-14">
        <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-[#C7D7FE] bg-[#EBF0FF] text-[#0038FF]">
          <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
        </span>
        <p className="eyebrow mt-5 text-[#0038FF]">Synchronous investigation in progress</p>
        <h2 className="font-display mt-1.5 text-xl font-bold text-[#0D121F]">Running Team B’s orchestrator…</h2>
        <p className="mt-2 max-w-xl text-[12.5px] leading-relaxed text-[#64748B]">
          {runMeta.mode === 'demo' ? 'Development scenario' : 'Custom signal'}:{' '}
          <span className="font-semibold text-[#334155]">{runMeta.label}</span>. The temporary FastAPI adapter is
          executing triage, planning, read-only fixture collection, validation, reasoning, and report assembly
          server-side.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <span className="font-mono-tabular inline-flex items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1 text-[11px] font-semibold text-[#334155]">
            <Clock className="h-3.5 w-3.5 text-[#0038FF]" />
            Elapsed: {elapsedSeconds}s
          </span>
          <span className="font-mono-tabular rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-[10.5px] font-semibold text-[#64748B]">
            Client timeout: {INVESTIGATION_TIMEOUT_LABEL}
          </span>
          <span className="font-mono-tabular rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-[10.5px] font-semibold text-[#64748B]">
            Server timeout: {serverTimeout}
          </span>
        </div>

        <div className="mt-6 grid w-full max-w-2xl grid-cols-2 gap-2 text-left sm:grid-cols-4">
          {[
            'Triage',
            'Planning',
            'Read-only fixture collection',
            'Evidence validation',
            'Hypotheses & evaluation',
            'Root cause analysis',
            'Advisory recommendations',
            'Report assembly',
          ].map((stage) => (
            <span
              key={stage}
              className="flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] px-2.5 py-2 text-[10.5px] font-medium text-[#475569]"
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#0038FF]/55" aria-hidden="true" />
              {stage}
            </span>
          ))}
        </div>
        <p className="mt-3 max-w-xl text-[10.5px] leading-relaxed text-[#64748B]">
          Team B runs these stages server-side; this view does not claim per-stage progress. The response arrives when
          the workflow completes or the request times out. No cancellation control is available for this synchronous
          request.
        </p>
      </div>
    </section>
  );
}

function ErrorPanel({
  error,
  runMeta,
  onRetry,
  onBack,
}: {
  error: InvestigationApiError;
  runMeta: RunMeta | null;
  onRetry: () => void;
  onBack: () => void;
}) {
  const meta = errorKindMeta(error.kind);
  return (
    <section
      className="card-surface overflow-hidden"
      role="alert"
      data-testid="investigation-error"
      data-error-kind={error.kind}
    >
      <div className="h-1.5 w-full bg-[#DC2626]" aria-hidden="true" />
      <div className="p-5 sm:p-7">
        <div className="flex flex-wrap items-start gap-3">
          <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border', meta.iconWrapClass)}>
            {meta.icon}
          </span>
          <div className="min-w-0 flex-1">
            <span
              className={cn(
                'font-mono-tabular inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide',
                meta.badgeClass,
              )}
              data-testid="investigation-error-badge"
            >
              {meta.label}
            </span>
            <h2 className="font-display mt-2 text-lg font-bold text-[#0D121F]">{meta.title}</h2>
            <p className="mt-1 break-words text-[12.5px] leading-relaxed text-[#475569]">{error.message}</p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-3.5 py-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10.5px] text-[#64748B]">
            {runMeta && (
              <span>
                <span className="font-bold uppercase tracking-[0.07em]">Request:</span>{' '}
                {runMeta.mode === 'demo' ? 'One-click demo' : 'Custom signal'} · {runMeta.label}
              </span>
            )}
            <span>
              <span className="font-bold uppercase tracking-[0.07em]">Adapter:</span>{' '}
              <span className="font-mono-tabular">{API_BASE_URL}</span>
            </span>
            {error.status !== null && (
              <span>
                <span className="font-bold uppercase tracking-[0.07em]">HTTP status:</span>{' '}
                <span className="font-mono-tabular">{error.status}</span>
              </span>
            )}
          </div>
          {error.details.length > 0 && (
            <ul className="mt-2 space-y-1 border-t border-[#E2E8F0] pt-2 text-[11px] leading-relaxed text-[#475569]">
              {error.details.map((detail, index) => (
                <li key={`${index}-${detail}`} className="break-words">
                  <span className="text-[#94A3B8]">·</span> {detail}
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="mt-3 flex items-start gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[#475569]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0038FF]" />
          {meta.guidance}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0038FF] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_8px_20px_-8px_rgba(0,56,255,0.8)] transition-colors hover:bg-[#002ED6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0038FF]/40 focus-visible:ring-offset-2 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Retry request
          </button>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs font-semibold text-[#0D121F] transition-colors hover:border-[#0038FF] hover:text-[#0038FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0038FF]/30 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to inputs
          </button>
        </div>
        <p className="mt-3 text-[10.5px] leading-relaxed text-[#64748B]">
          This is an error state, not an investigation result. No mock data or fabricated package is displayed.
        </p>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Main module
// ---------------------------------------------------------------------------

export function AIInvestigation() {
  // Adapter metadata
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [scenarios, setScenarios] = useState<ScenarioSummary[]>([]);
  const [healthLoading, setHealthLoading] = useState(true);
  const [scenariosLoading, setScenariosLoading] = useState(true);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [scenariosError, setScenariosError] = useState<string | null>(null);

  // Launcher state
  const [selectedScenarioId, setSelectedScenarioId] = useState('');
  const [form, setForm] = useState<CustomFormState>(EMPTY_CUSTOM_FORM);
  const [fieldErrors, setFieldErrors] = useState<CustomFormErrors>({});
  const [validationError, setValidationError] = useState<{ message: string; details: string[] } | null>(null);

  // Run state
  const [stage, setStage] = useState<Stage>('configure');
  const [pkg, setPkg] = useState<InvestigationPackage | null>(null);
  const [runMeta, setRunMeta] = useState<RunMeta | null>(null);
  const [runError, setRunError] = useState<InvestigationApiError | null>(null);
  const [runStartedAt, setRunStartedAt] = useState<number | null>(null);
  const lastRunRef = useRef<LastRun | null>(null);

  const loadServiceMetadata = useCallback(async () => {
    setHealthLoading(true);
    setScenariosLoading(true);
    setHealthError(null);
    setScenariosError(null);

    const [healthResult, scenariosResult] = await Promise.allSettled([fetchHealth(), fetchScenarios()]);

    if (healthResult.status === 'fulfilled') {
      setHealth(healthResult.value);
    } else {
      setHealth(null);
      setHealthError(
        healthResult.reason instanceof Error
          ? healthResult.reason.message
          : 'Unable to reach the investigation adapter.',
      );
    }

    if (scenariosResult.status === 'fulfilled') {
      const list = scenariosResult.value;
      setScenarios(list);
      setSelectedScenarioId((current) =>
        current && list.some((scenario) => scenario.id === current) ? current : (list[0]?.id ?? ''),
      );
    } else {
      setScenarios([]);
      setScenariosError(
        scenariosResult.reason instanceof Error
          ? scenariosResult.reason.message
          : 'Unable to load development scenarios.',
      );
    }

    setHealthLoading(false);
    setScenariosLoading(false);
  }, []);

  useEffect(() => {
    void loadServiceMetadata();
  }, [loadServiceMetadata]);

  const selectedScenario = scenarios.find((scenario) => scenario.id === selectedScenarioId) ?? scenarios[0] ?? null;
  const serviceReady =
    !healthLoading &&
    !scenariosLoading &&
    !healthError &&
    !scenariosError &&
    health !== null &&
    health.status === 'ok' &&
    scenarios.length > 0;

  const clearValidationState = () => {
    setFieldErrors({});
    setValidationError(null);
  };

  const handleSelectScenario = (scenarioId: string) => {
    setSelectedScenarioId(scenarioId);
  };

  const handleFormChange = (patch: Partial<CustomFormState>) => {
    setForm((previous) => ({ ...previous, ...patch }));
    setFieldErrors((previous) => {
      const next = { ...previous };
      for (const key of Object.keys(patch) as Array<keyof CustomFormState>) {
        delete next[key];
      }
      return next;
    });
    if (validationError) setValidationError(null);
  };

  const handleUseDemoSignal = () => {
    if (!selectedScenario) return;
    setForm({
      signalType: selectedScenario.signal_type,
      affectedService: selectedScenario.affected_service,
      severity: selectedScenario.severity,
      environment: selectedScenario.environment,
      summary: selectedScenario.signal_summary,
      timestamp: selectedScenario.signal_timestamp,
    });
    clearValidationState();
  };

  const failRun = (error: unknown, mode: 'demo' | 'custom') => {
    const apiError = toInvestigationApiError(error);
    if (apiError.kind === 'validation') {
      // Contract validation failures return to the launcher with the form intact.
      // For a custom run, map FastAPI/Pydantic field paths back onto the form fields.
      if (mode === 'custom') {
        setFieldErrors(mapServerIssues(apiError.issues));
      }
      setValidationError({ message: apiError.message, details: apiError.details });
      setRunError(null);
      setStage('configure');
      return;
    }
    setRunError(apiError);
    setStage('error');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const executeDemo = async (scenarioId: string, label: string) => {
    lastRunRef.current = { type: 'demo', scenarioId, label };
    setStage('running');
    setPkg(null);
    setRunError(null);
    setValidationError(null);
    setFieldErrors({});
    setRunStartedAt(Date.now());
    setRunMeta({ mode: 'demo', label, submittedAt: new Date().toISOString() });
    window.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      const response = await runDemoInvestigation(scenarioId);
      setPkg(response);
      setStage('result');
    } catch (error) {
      failRun(error, 'demo');
    }
  };

  const executeCustom = async (request: InvestigationRequest, label: string) => {
    lastRunRef.current = { type: 'custom', request, label };
    setStage('running');
    setPkg(null);
    setRunError(null);
    setValidationError(null);
    setFieldErrors({});
    setRunStartedAt(Date.now());
    setRunMeta({ mode: 'custom', label, submittedAt: new Date().toISOString() });
    window.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      const response = await runCustomInvestigation(request);
      setPkg(response);
      setStage('result');
    } catch (error) {
      failRun(error, 'custom');
    }
  };

  const handleSubmitDemo = () => {
    if (!serviceReady || !selectedScenario) return;
    void executeDemo(selectedScenario.id, selectedScenario.title);
  };

  const handleSubmitCustom = () => {
    const trimmed: CustomFormState = {
      signalType: form.signalType.trim(),
      affectedService: form.affectedService.trim(),
      severity: form.severity,
      environment: form.environment.trim(),
      summary: form.summary.trim(),
      timestamp: form.timestamp.trim(),
    };

    const clientErrors: CustomFormErrors = {};
    if (!trimmed.signalType) clientErrors.signalType = 'Signal type is required.';
    if (!trimmed.affectedService) clientErrors.affectedService = 'Affected service is required.';
    if (!trimmed.environment) clientErrors.environment = 'Environment is required.';
    if (!trimmed.timestamp) clientErrors.timestamp = 'Signal timestamp is required.';
    if (form.summary.length > 2000) clientErrors.summary = 'Summary must be 2,000 characters or fewer.';

    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setValidationError({
        message: 'Please correct the highlighted fields before submitting.',
        details: Object.values(clientErrors).filter((value): value is string => Boolean(value)),
      });
      return;
    }

    if (!selectedScenario) {
      setValidationError({
        message: 'Development scenario metadata is unavailable, so declared read-only sources cannot be attached.',
        details: ['Refresh service status and try again.'],
      });
      return;
    }

    const availableSources: SourceAvailability[] = selectedScenario.available_sources.map((source) => ({
      source_type: source.source_type,
      source_name: source.source_name,
      available: source.available,
      notes: source.notes ?? null,
    }));

    const request: InvestigationRequest = {
      investigation_id: createClientId('inv-ui'),
      signal: {
        signal_id: createClientId('sig-ui'),
        signal_type: trimmed.signalType,
        affected_service: trimmed.affectedService,
        severity: trimmed.severity,
        timestamp: trimmed.timestamp,
        summary: trimmed.summary,
        source_system: 'falcon-ui',
        environment: trimmed.environment,
        attributes: {},
        duplicate_of_signal_id: null,
        related_signal_ids: [],
      },
      available_sources: availableSources,
      requested_at: new Date().toISOString(),
      correlation_id: null,
      lookback_minutes: null,
      lookahead_minutes: null,
      metadata: {
        submitted_via: 'falcon-ui-custom-form',
        client_mode: 'development-fixture',
        adapter_surface: 'temporary-team-c-adapter',
      },
    };

    void executeCustom(request, `${trimmed.signalType} on ${trimmed.affectedService}`);
  };

  const handleRetry = () => {
    const last = lastRunRef.current;
    if (!last) {
      setRunError(null);
      setStage('configure');
      return;
    }
    if (last.type === 'demo') {
      void executeDemo(last.scenarioId, last.label);
    } else {
      void executeCustom(last.request, last.label);
    }
  };

  const handleBackToInputs = () => {
    setRunError(null);
    setStage('configure');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNewInvestigation = () => {
    setStage('configure');
    setPkg(null);
    setRunError(null);
    setRunMeta(null);
    setRunStartedAt(null);
    setValidationError(null);
    setFieldErrors({});
    lastRunRef.current = null;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-5" data-testid="ai-investigation-module">
      {/* Module header + adapter status */}
      <header className="card-surface overflow-hidden">
        <div className="h-1.5 w-full bg-[#0A0F24]" aria-hidden="true" />
        <div className="flex flex-wrap items-start justify-between gap-5 p-5 sm:p-6">
          <div className="min-w-0 max-w-3xl">
            <p className="eyebrow inline-flex items-center gap-1.5 text-[#0038FF]">
              <Network className="h-3.5 w-3.5" />
              Agent Intelligence Layer · Team B Orchestrator
            </p>
            <h2 className="font-display mt-1.5 text-2xl font-extrabold tracking-tight text-[#0D121F]">
              AI Investigation &amp; Service Map
            </h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#64748B]">
              Run a one-click development scenario or submit a normalized signal to Team B’s real{' '}
              <span className="font-mono-tabular text-[11.5px] text-[#475569]">InvestigationOrchestrator</span> through
              the temporary read-only FastAPI adapter. Every displayed finding, evidence item, graph step, and report
              comes from the returned <span className="font-mono-tabular text-[11.5px] text-[#475569]">InvestigationPackage</span>.
            </p>
          </div>
          <AdapterStatus
            health={health}
            loading={healthLoading || scenariosLoading}
            healthError={healthError}
            onRefresh={() => void loadServiceMetadata()}
          />
        </div>
      </header>

      <FixtureModeBanner scenarioCount={scenariosLoading ? null : healthError ? null : scenarios.length} />

      {stage === 'configure' && (
        <InvestigationLauncher
          scenarios={scenarios}
          scenariosLoading={scenariosLoading}
          scenariosError={scenariosError}
          onRetryScenarios={() => void loadServiceMetadata()}
          selectedScenarioId={selectedScenario?.id ?? ''}
          onSelectScenario={handleSelectScenario}
          form={form}
          fieldErrors={fieldErrors}
          onFormChange={handleFormChange}
          onUseDemoSignal={handleUseDemoSignal}
          onSubmitDemo={handleSubmitDemo}
          onSubmitCustom={handleSubmitCustom}
          validationError={validationError}
          onDismissValidationError={() => setValidationError(null)}
          serviceReady={serviceReady}
        />
      )}

      {stage === 'running' && runMeta && runStartedAt !== null && (
        <RunningPanel runMeta={runMeta} startedAt={runStartedAt} health={health} />
      )}

      {stage === 'error' && runError && (
        <ErrorPanel
          error={runError}
          runMeta={runMeta}
          onRetry={handleRetry}
          onBack={handleBackToInputs}
        />
      )}

      {stage === 'result' && pkg && runMeta && (
        <InvestigationResults
          key={`${pkg.result.investigation_id}-${pkg.result.completed_at}`}
          pkg={pkg}
          runMeta={runMeta}
          onNewInvestigation={handleNewInvestigation}
        />
      )}

      {/* Technical footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[10px] leading-relaxed text-[#64748B]">
        <span className="inline-flex items-start gap-1.5">
          <Info className="mt-0.5 h-3 w-3 shrink-0" />
          Temporary Team C stand-in adapter · read-only: GET /health · GET /api/v1/scenarios · POST
          /api/v1/investigations/demo · POST /api/v1/investigations
        </span>
        <span className="font-mono-tabular">API base: {API_BASE_URL} · client timeout: {INVESTIGATION_TIMEOUT_LABEL}</span>
      </div>
    </div>
  );
}
