import type { ReactNode } from 'react';
import {
  AlertCircle,
  FlaskConical,
  Info,
  Play,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type { ScenarioSummary, SignalSeverity } from '../../../types/agent';
import { cn } from '../../../utils/format';
import { formatTimestamp, sourceTypeLabel } from './ui';

export interface CustomFormState {
  signalType: string;
  affectedService: string;
  severity: SignalSeverity;
  environment: string;
  summary: string;
  timestamp: string;
}

export type CustomFormErrors = Partial<Record<keyof CustomFormState, string>>;

export const EMPTY_CUSTOM_FORM: CustomFormState = {
  signalType: '',
  affectedService: '',
  severity: 'HIGH',
  environment: 'production',
  summary: '',
  timestamp: '',
};

const INPUT_CLASS =
  'w-full rounded-xl border bg-white px-3 py-2 text-xs text-[#2C1421] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#A84A71]/15 focus:border-[#A84A71] disabled:cursor-not-allowed disabled:bg-[#F8FAFC]';

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-[11px] font-bold uppercase tracking-[0.07em] text-[#475569]">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
      {error ? (
        <p className="mt-1 text-[11px] font-medium text-[#DC2626]" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1 text-[10.5px] leading-snug text-[#64748B]">{hint}</p>
      ) : null}
    </div>
  );
}

export function InvestigationLauncher({
  scenarios,
  scenariosLoading,
  scenariosError,
  onRetryScenarios,
  selectedScenarioId,
  onSelectScenario,
  form,
  fieldErrors,
  onFormChange,
  onUseDemoSignal,
  onSubmitDemo,
  onSubmitCustom,
  validationError,
  onDismissValidationError,
  serviceReady,
}: {
  scenarios: ScenarioSummary[];
  scenariosLoading: boolean;
  scenariosError: string | null;
  onRetryScenarios: () => void;
  selectedScenarioId: string;
  onSelectScenario: (scenarioId: string) => void;
  form: CustomFormState;
  fieldErrors: CustomFormErrors;
  onFormChange: (patch: Partial<CustomFormState>) => void;
  onUseDemoSignal: () => void;
  onSubmitDemo: () => void;
  onSubmitCustom: () => void;
  validationError: { message: string; details: string[] } | null;
  onDismissValidationError: () => void;
  serviceReady: boolean;
}) {
  const selectedScenario = scenarios.find((scenario) => scenario.id === selectedScenarioId) ?? scenarios[0] ?? null;

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      {/* ------------------------------------------------------------------ */}
      {/* One-click scenario                                                  */}
      {/* ------------------------------------------------------------------ */}
      <section className="card-surface flex flex-col overflow-hidden">
        <div className="h-1.5 w-full bg-[#A84A71]" />
        <div className="flex flex-1 flex-col p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#FBC3A2] bg-[#FCECF0] text-[#A84A71]">
              <FlaskConical className="h-5 w-5" />
            </span>
            <div>
              <p className="eyebrow text-[#A84A71]">Option A · One-click scenario</p>
              <h2 className="font-display mt-1 text-lg font-bold text-[#2C1421]">
                Run an ingested signal investigation
              </h2>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#64748B]">
            Executes Team B’s real <span className="font-mono-tabular">InvestigationOrchestrator</span> on a
            live ingested signal stored in PostgreSQL (read-only evidence gateway + deterministic mock LLM).
            No production systems are modified.
          </p>

          <div className="mt-4 flex-1">
            {scenariosLoading ? (
              <div className="space-y-3" aria-busy="true" aria-label="Loading development scenarios">
                <div className="skeleton h-20 w-full rounded-xl" />
                <div className="skeleton h-24 w-full rounded-xl" />
              </div>
            ) : scenariosError ? (
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#B91C1C]">Unable to load development scenarios</p>
                    <p className="mt-1 break-words text-[11.5px] leading-relaxed text-[#7F1D1D]">{scenariosError}</p>
                    <button
                      type="button"
                      onClick={onRetryScenarios}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#B91C1C] hover:border-[#DC2626] cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Retry
                    </button>
                  </div>
                </div>
              </div>
            ) : scenarios.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5 text-center text-xs text-[#64748B]">
                No development scenarios are registered by the adapter.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="space-y-2" role="radiogroup" aria-label="Development scenario">
                  {scenarios.map((scenario) => {
                    const selected = scenario.id === selectedScenario?.id;
                    return (
                      <button
                        key={scenario.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => onSelectScenario(scenario.id)}
                        className={cn(
                          'flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer',
                          selected
                            ? 'incident-item-selected border-[#A84A71] bg-[#FCECF0] ring-2 ring-[#A84A71]/15'
                            : 'border-[#F2DFD5] bg-white hover:border-[#E6C7BA] hover:bg-[#FDF1E8]',
                        )}
                      >
                        <span
                          className={cn(
                            'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                            selected ? 'border-[#A84A71] bg-[#A84A71]' : 'border-[#E6C7BA] bg-white',
                          )}
                          aria-hidden="true"
                        >
                          {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="font-mono-tabular block text-[10.5px] font-bold text-[#A84A71]">
                            {scenario.id}
                          </span>
                          <span className="mt-0.5 block text-[13px] font-semibold leading-snug text-[#2C1421]">
                            {scenario.title}
                          </span>
                          <span className="mt-1 block text-[11.5px] leading-relaxed text-[#64748B]">
                            {scenario.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedScenario && (
                  <div className="rounded-xl border border-[#F2DFD5] bg-[#FFFBF4] p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">
                      What this scenario will run
                    </p>
                    <dl className="mt-2 grid grid-cols-1 gap-x-4 gap-y-2 text-[11.5px] sm:grid-cols-2">
                      <div>
                        <dt className="text-[#64748B]">Signal</dt>
                        <dd className="font-mono-tabular mt-0.5 break-words font-semibold text-[#0D121F]">
                          {selectedScenario.signal_type} → {selectedScenario.affected_service}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#64748B]">Severity · Environment</dt>
                        <dd className="mt-0.5 font-semibold text-[#0D121F]">
                          {selectedScenario.severity} · {selectedScenario.environment}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#64748B]">Signal timestamp (UTC)</dt>
                        <dd className="font-mono-tabular mt-0.5 text-[#0D121F]">
                          {formatTimestamp(selectedScenario.signal_timestamp)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#64748B]">LLM mode</dt>
                        <dd className="font-mono-tabular mt-0.5 text-[#0D121F]">{selectedScenario.llm_mode}</dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-[#64748B]">Fixture evidence</dt>
                        <dd className="mt-0.5 text-[#0D121F]">
                          <span className="font-mono-tabular font-semibold">{selectedScenario.fixture_record_count}</span>{' '}
                          record(s) for{' '}
                          <span className="font-mono-tabular font-semibold">
                            {selectedScenario.fixture_services.join(', ') || '—'}
                          </span>{' '}
                          within{' '}
                          <span className="font-mono-tabular">
                            {formatTimestamp(selectedScenario.fixture_window_start, { compact: true })} →{' '}
                            {formatTimestamp(selectedScenario.fixture_window_end, { compact: true })}
                          </span>
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-[#64748B]">Declared sources</dt>
                        <dd className="mt-1 flex flex-wrap gap-1.5">
                          {selectedScenario.available_sources.map((source) => (
                            <span
                              key={`${source.source_type}-${source.source_name}`}
                              className="font-mono-tabular inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-1.5 py-0.5 text-[10.5px] text-[#334155]"
                            >
                              {sourceTypeLabel(source.source_type)}
                              <span className="text-[#94A3B8]">·</span>
                              {source.source_name}
                            </span>
                          ))}
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onSubmitDemo}
            disabled={!serviceReady || scenariosLoading || !selectedScenario}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#A84A71] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_8px_20px_-8px_rgba(168,74,113,0.75)] transition-colors hover:bg-[#8C385B] disabled:cursor-not-allowed disabled:bg-[#CBD5E1] disabled:shadow-none cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" />
            Run investigation
          </button>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Custom investigation form                                           */}
      {/* ------------------------------------------------------------------ */}
      <section className="card-surface flex flex-col overflow-hidden">
        <div className="h-1.5 w-full bg-[#2C1421]" />
        <div className="flex flex-1 flex-col p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F2DFD5] bg-[#FFFBF4] text-[#2C1421]">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <p className="eyebrow text-[#64748B]">Option B · Custom investigation</p>
              <h2 className="font-display mt-1 text-lg font-bold text-[#2C1421]">
                Submit a normalized signal
              </h2>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#64748B]">
            Enter signal fields below. The UI builds a Team B{' '}
            <span className="font-mono-tabular">InvestigationRequest</span> and the FastAPI adapter validates
            it against Team B’s Pydantic contracts before running the orchestrator.
          </p>

          {selectedScenario && (
            <div className="mt-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5">
              <p className="flex items-start gap-2 text-[11.5px] leading-relaxed text-[#78350F]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]" />
                <span>
                  {selectedScenario.fixture_services.length > 0 ? (
                    <>
                      Fixture evidence only matches{' '}
                      <span className="font-mono-tabular font-bold">
                        {selectedScenario.fixture_services.join(', ')}
                      </span>{' '}
                      within{' '}
                      <span className="font-mono-tabular font-semibold">
                        {formatTimestamp(selectedScenario.fixture_window_start, { compact: true })} →{' '}
                        {formatTimestamp(selectedScenario.fixture_window_end, { compact: true })}
                      </span>
                      . Other services or windows produce evidence gaps.
                    </>
                  ) : (
                    <>No fixture evidence is registered; custom signals will produce evidence gaps.</>
                  )}
                </span>
              </p>
              <button
                type="button"
                onClick={onUseDemoSignal}
                className="mt-1.5 ml-5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#B45309] underline decoration-[#F59E0B]/60 underline-offset-2 hover:decoration-[#B45309] cursor-pointer"
              >
                Use scenario signal values
              </button>
            </div>
          )}

          {validationError && (
            <div
              className="mt-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5"
              role="alert"
              aria-live="assertive"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                  <div>
                    <p className="font-mono-tabular text-[11px] font-bold tracking-wide text-[#B91C1C]">
                      VALIDATION ERROR
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-[#7F1D1D]">{validationError.message}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onDismissValidationError}
                  className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
              {validationError.details.length > 0 && (
                <ul className="mt-2 space-y-1 pl-6 text-[11.5px] leading-relaxed text-[#7F1D1D]">
                  {validationError.details.map((detail, index) => (
                    <li key={`${index}-${detail}`} className="list-disc break-words">
                      {detail}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <form
            className="mt-4 flex flex-1 flex-col"
            onSubmit={(event) => {
              event.preventDefault();
              onSubmitCustom();
            }}
            noValidate
          >
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Field
                id="ai-custom-signal-type"
                label="Signal type"
                hint="Required · e.g. elevated_5xx_error_rate"
                error={fieldErrors.signalType}
              >
                <input
                  id="ai-custom-signal-type"
                  type="text"
                  value={form.signalType}
                  onChange={(event) => onFormChange({ signalType: event.target.value })}
                  placeholder="elevated_5xx_error_rate"
                  maxLength={128}
                  autoComplete="off"
                  aria-invalid={Boolean(fieldErrors.signalType)}
                  className={cn(INPUT_CLASS, fieldErrors.signalType ? 'border-[#DC2626]' : 'border-[#CBD5E1]')}
                />
              </Field>

              <Field
                id="ai-custom-service"
                label="Affected service"
                hint="Required · e.g. shipment-api"
                error={fieldErrors.affectedService}
              >
                <input
                  id="ai-custom-service"
                  type="text"
                  value={form.affectedService}
                  onChange={(event) => onFormChange({ affectedService: event.target.value })}
                  placeholder="shipment-api"
                  maxLength={128}
                  autoComplete="off"
                  aria-invalid={Boolean(fieldErrors.affectedService)}
                  className={cn(INPUT_CLASS, fieldErrors.affectedService ? 'border-[#DC2626]' : 'border-[#CBD5E1]')}
                />
              </Field>

              <Field id="ai-custom-severity" label="Severity" error={fieldErrors.severity}>
                <select
                  id="ai-custom-severity"
                  value={form.severity}
                  onChange={(event) => onFormChange({ severity: event.target.value as SignalSeverity })}
                  aria-invalid={Boolean(fieldErrors.severity)}
                  className={cn(INPUT_CLASS, fieldErrors.severity ? 'border-[#DC2626]' : 'border-[#CBD5E1]')}
                >
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                  <option value="CRITICAL">CRITICAL</option>
                  <option value="UNKNOWN">UNKNOWN</option>
                </select>
              </Field>

              <Field
                id="ai-custom-environment"
                label="Environment"
                hint="Required · e.g. production, staging, dev"
                error={fieldErrors.environment}
              >
                <input
                  id="ai-custom-environment"
                  type="text"
                  list="ai-custom-environment-suggestions"
                  value={form.environment}
                  onChange={(event) => onFormChange({ environment: event.target.value })}
                  placeholder="production"
                  maxLength={64}
                  autoComplete="off"
                  aria-invalid={Boolean(fieldErrors.environment)}
                  className={cn(INPUT_CLASS, fieldErrors.environment ? 'border-[#DC2626]' : 'border-[#CBD5E1]')}
                />
                <datalist id="ai-custom-environment-suggestions">
                  <option value="production" />
                  <option value="staging" />
                  <option value="dev" />
                  <option value="test" />
                  <option value="sandbox" />
                  <option value="qa" />
                  <option value="unknown" />
                </datalist>
              </Field>

              <div className="sm:col-span-2">
                <Field
                  id="ai-custom-timestamp"
                  label="Signal timestamp (UTC)"
                  hint="Required · ISO-8601, e.g. 2026-12-19T04:58:00Z (naive timestamps are treated as UTC by Team B)"
                  error={fieldErrors.timestamp}
                >
                  <input
                    id="ai-custom-timestamp"
                    type="text"
                    value={form.timestamp}
                    onChange={(event) => onFormChange({ timestamp: event.target.value })}
                    placeholder="2026-12-19T04:58:00Z"
                    autoComplete="off"
                    spellCheck={false}
                    aria-invalid={Boolean(fieldErrors.timestamp)}
                    className={cn(
                      INPUT_CLASS,
                      'font-mono-tabular',
                      fieldErrors.timestamp ? 'border-[#DC2626]' : 'border-[#CBD5E1]',
                    )}
                  />
                </Field>
              </div>

              <div className="sm:col-span-2">
                <Field
                  id="ai-custom-summary"
                  label="Summary"
                  hint="Optional · max 2,000 characters; helps triage determine signal sufficiency"
                  error={fieldErrors.summary}
                >
                  <textarea
                    id="ai-custom-summary"
                    value={form.summary}
                    onChange={(event) => onFormChange({ summary: event.target.value })}
                    placeholder="Describe the abnormal signal observed…"
                    rows={2}
                    maxLength={2000}
                    aria-invalid={Boolean(fieldErrors.summary)}
                    className={cn(
                      INPUT_CLASS,
                      'resize-y leading-relaxed',
                      fieldErrors.summary ? 'border-[#DC2626]' : 'border-[#CBD5E1]',
                    )}
                  />
                </Field>
              </div>
            </div>

            <button
              type="submit"
              disabled={!serviceReady}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2C1421] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#A84A71] disabled:cursor-not-allowed disabled:bg-[#CBD5E1] cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              Run custom investigation
            </button>
            <p className="mt-2 text-center text-[10.5px] leading-relaxed text-[#64748B]">
              Synchronous request — a loading indicator is shown while Team B’s orchestrator runs. No
              cancellation is available in this iteration.
            </p>
          </form>
        </div>
      </section>
    </div>
  );
}
