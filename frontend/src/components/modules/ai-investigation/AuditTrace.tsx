import { useState, type ReactNode } from 'react';
import { ChevronDown, ListTree, ShieldCheck } from 'lucide-react';
import type {
  InvestigationResult,
  SafetyAttestation,
  StageTrace,
  TimelineEntry,
} from '../../../types/agent';
import { cn } from '../../../utils/format';
import {
  formatNumber,
  formatTimestamp,
  IdChip,
  MetaRow,
  sourceTypeLabel,
  stringifyJson,
} from './ui';

const STAGE_STATUS_STYLES: Record<StageTrace['status'], string> = {
  ok: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
  skipped: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
  partial: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  failed: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  cancelled: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]',
};

const TIMELINE_DOT_STYLES: Record<TimelineEntry['category'], string> = {
  signal: 'bg-[#0038FF]',
  evidence: 'bg-[#059669]',
  workflow: 'bg-[#94A3B8]',
  gap: 'bg-[#D97706]',
};

const SAFETY_ROWS: Array<{
  key: keyof SafetyAttestation;
  label: string;
  safeWhenTrue?: boolean;
}> = [
  { key: 'read_only_tools_only', label: 'Read-only tools only', safeWhenTrue: true },
  { key: 'autonomous_remediation_executed', label: 'Autonomous remediation executed', safeWhenTrue: false },
  { key: 'auto_approved_recommendations', label: 'Auto-approved recommendations', safeWhenTrue: false },
  { key: 'human_review_required', label: 'Human review required', safeWhenTrue: true },
  { key: 'external_content_treated_as_untrusted', label: 'External content treated as untrusted', safeWhenTrue: true },
  { key: 'injection_attempts_flagged', label: 'Injection attempts flagged' },
  { key: 'redacted_evidence_items', label: 'Redacted evidence items' },
  { key: 'blocked_recommendation_commands', label: 'Blocked recommendation commands' },
];

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-[#E2E8F0] bg-white p-4">
      <div className="mb-3">
        <h4 className="font-display text-[13px] font-bold text-[#0D121F]">{title}</h4>
        {subtitle && <p className="mt-0.5 text-[11px] leading-relaxed text-[#64748B]">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

function EmptyLine({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-[11.5px] text-[#64748B]">{children}</p>;
}

function TableWrap({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">{children}</div>;
}

const TH = 'whitespace-nowrap px-3 py-2 text-left text-[9.5px] font-bold uppercase tracking-[0.09em] text-[#64748B]';
const TD = 'px-3 py-2 align-top text-[11.5px] text-[#334155]';

function StageTraceSection({ traces }: { traces: StageTrace[] }) {
  if (traces.length === 0) {
    return <EmptyLine>No stage traces were recorded.</EmptyLine>;
  }
  return (
    <TableWrap>
      <table className="w-full min-w-[720px] border-collapse text-left">
        <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <tr>
            <th className={TH}>Stage</th>
            <th className={TH}>Status</th>
            <th className={TH}>Latency</th>
            <th className={TH}>Summary</th>
            <th className={TH}>Errors</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EEF2F7]">
          {traces.map((trace) => (
            <tr key={`${trace.stage}-${trace.started_at}`} className="hover:bg-[#FAFBFD]">
              <td className={cn(TD, 'font-mono-tabular whitespace-nowrap text-[10.5px] font-semibold text-[#0D121F]')}>
                {trace.stage}
              </td>
              <td className={TD}>
                <span
                  className={cn(
                    'font-mono-tabular inline-flex rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide',
                    STAGE_STATUS_STYLES[trace.status] ?? STAGE_STATUS_STYLES.skipped,
                  )}
                >
                  {trace.status}
                </span>
              </td>
              <td className={cn(TD, 'font-mono-tabular whitespace-nowrap')}>
                {formatNumber(trace.latency_ms)} ms
              </td>
              <td className={cn(TD, 'min-w-[220px] break-words')}>{trace.summary || '—'}</td>
              <td className={cn(TD, 'min-w-[140px] break-words')}>
                {trace.errors.length > 0 ? (
                  <span className="text-[#B91C1C]">{trace.errors.join(' · ')}</span>
                ) : (
                  <span className="text-[#94A3B8]">None</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

function ToolCallsSection({ result }: { result: InvestigationResult }) {
  if (result.tool_calls.length === 0) {
    return <EmptyLine>No tool calls were recorded for this investigation.</EmptyLine>;
  }
  return (
    <TableWrap>
      <table className="w-full min-w-[760px] border-collapse text-left">
        <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <tr>
            <th className={TH}>Operation</th>
            <th className={TH}>Source</th>
            <th className={TH}>Result</th>
            <th className={TH}>Latency</th>
            <th className={TH}>Attempts</th>
            <th className={TH}>Items</th>
            <th className={TH}>Error</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EEF2F7]">
          {result.tool_calls.map((call) => (
            <tr key={`${call.operation_id}-${call.started_at}`} className="hover:bg-[#FAFBFD]">
              <td className={cn(TD, 'font-mono-tabular whitespace-nowrap text-[10.5px] font-semibold text-[#0D121F]')}>
                {call.operation_id}
              </td>
              <td className={TD}>
                <span className="block text-[11.5px] font-medium text-[#0D121F]">{sourceTypeLabel(call.source_type)}</span>
                <span className="font-mono-tabular mt-0.5 block text-[10px] text-[#64748B]">{call.source_name}</span>
              </td>
              <td className={TD}>
                <span
                  className={cn(
                    'font-mono-tabular inline-flex rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide',
                    call.succeeded
                      ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                      : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
                  )}
                >
                  {call.succeeded ? 'succeeded' : 'failed'}
                </span>
              </td>
              <td className={cn(TD, 'font-mono-tabular whitespace-nowrap')}>{formatNumber(call.latency_ms)} ms</td>
              <td className={cn(TD, 'font-mono-tabular')}>{call.attempts}</td>
              <td className={cn(TD, 'font-mono-tabular')}>{call.items_returned}</td>
              <td className={cn(TD, 'min-w-[160px] break-words')}>
                {call.error_type || call.error_message ? (
                  <span className="text-[#B91C1C]">
                    {call.error_type ? `${call.error_type}: ` : ''}
                    {call.error_message ?? ''}
                  </span>
                ) : (
                  <span className="text-[#94A3B8]">None</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

function ModelUsageSection({ result }: { result: InvestigationResult }) {
  const usage = result.model_usage;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {[
          { label: 'Total calls', value: `${usage.total_calls}` },
          { label: 'Successful / failed', value: `${usage.successful_calls} / ${usage.failed_calls}` },
          { label: 'Prompt tokens', value: usage.total_prompt_tokens.toLocaleString('en-US') },
          { label: 'Completion tokens', value: usage.total_completion_tokens.toLocaleString('en-US') },
          { label: 'Total tokens', value: usage.total_tokens.toLocaleString('en-US') },
          { label: 'Total LLM latency', value: `${formatNumber(usage.total_llm_latency_ms)} ms` },
        ].map((tile) => (
          <div key={tile.label} className="rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] px-2.5 py-2">
            <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-[#64748B]">{tile.label}</p>
            <p className="font-mono-tabular mt-1 text-[12px] font-bold text-[#0D121F]">{tile.value}</p>
          </div>
        ))}
      </div>
      <p className="text-[10.5px] text-[#64748B]">
        Fallback used:{' '}
        <span className="font-mono-tabular font-semibold text-[#334155]">{String(usage.fallback_used)}</span>
      </p>
      {usage.calls.length === 0 ? (
        <EmptyLine>No LLM calls were made (deterministic or early-exit path).</EmptyLine>
      ) : (
        <TableWrap>
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <tr>
                <th className={TH}>Call</th>
                <th className={TH}>Stage</th>
                <th className={TH}>Provider / model</th>
                <th className={TH}>Tokens (prompt / completion / total)</th>
                <th className={TH}>Latency</th>
                <th className={TH}>Result</th>
                <th className={TH}>Fallback / error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F7]">
              {usage.calls.map((call) => (
                <tr key={call.call_id} className="hover:bg-[#FAFBFD]">
                  <td className={cn(TD, 'font-mono-tabular whitespace-nowrap font-semibold text-[#0D121F]')}>
                    {call.call_id}
                  </td>
                  <td className={cn(TD, 'font-mono-tabular whitespace-nowrap text-[10.5px]')}>{call.stage}</td>
                  <td className={TD}>
                    <span className="font-mono-tabular block text-[10.5px] text-[#0D121F]">{call.provider}</span>
                    <span className="font-mono-tabular mt-0.5 block text-[10px] text-[#64748B]">{call.model}</span>
                  </td>
                  <td className={cn(TD, 'font-mono-tabular whitespace-nowrap text-[10.5px]')}>
                    {call.prompt_tokens} / {call.completion_tokens} / {call.total_tokens}
                  </td>
                  <td className={cn(TD, 'font-mono-tabular whitespace-nowrap')}>{formatNumber(call.latency_ms)} ms</td>
                  <td className={TD}>
                    <span
                      className={cn(
                        'font-mono-tabular inline-flex rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide',
                        call.succeeded
                          ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                          : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
                      )}
                    >
                      {call.succeeded ? 'ok' : 'failed'}
                    </span>
                  </td>
                  <td className={cn(TD, 'min-w-[160px] break-words text-[10.5px]')}>
                    {call.used_fallback && (
                      <span className="mb-1 inline-flex rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 text-[9.5px] font-bold text-[#B45309]">
                        fallback used
                      </span>
                    )}
                    {call.fallback_reason && <span className="block text-[#78350F]">{call.fallback_reason}</span>}
                    {call.error_message && <span className="block text-[#B91C1C]">{call.error_message}</span>}
                    {!call.used_fallback && !call.fallback_reason && !call.error_message && (
                      <span className="text-[#94A3B8]">None</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </div>
  );
}

export function AuditTrace({ result }: { result: InvestigationResult }) {
  const [open, setOpen] = useState(false);
  const plan = result.plan;
  const panelId = `audit-trace-panel-${result.investigation_id}`;

  return (
    <section className="card-surface overflow-hidden" data-testid="audit-trace">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#FAFBFD] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0038FF]/30 cursor-pointer"
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
            <ListTree className="h-4 w-4" />
          </span>
          <span className="min-w-0">
            <span className="font-display block text-sm font-bold text-[#0D121F]">Audit and Trace</span>
            <span className="mt-0.5 block text-[11.5px] leading-relaxed text-[#64748B]">
              Collapsed by default. Versions, safety attestation, stage traces, plan, tool calls, model usage,
              timeline, and raw metadata.
            </span>
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2.5">
          <span className="font-mono-tabular hidden rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[10px] font-semibold text-[#475569] sm:inline-flex">
            {result.stage_traces.length} stages · {result.tool_calls.length} tool calls · {result.model_usage.total_calls} LLM calls
          </span>
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569]">
            <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
          </span>
        </span>
      </button>

      {open && (
        <div id={panelId} className="space-y-4 border-t border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:p-5">
          <Section title="Identifiers and versions" subtitle="Exact execution metadata returned by Team B.">
            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetaRow label="Investigation ID">
                <IdChip tone="blue">{result.investigation_id}</IdChip>
              </MetaRow>
              <MetaRow label="Signal ID">
                <IdChip>{result.signal_id}</IdChip>
              </MetaRow>
              <MetaRow label="Correlation ID">
                {result.correlation_id ? <IdChip>{result.correlation_id}</IdChip> : <span className="text-[#64748B]">None</span>}
              </MetaRow>
              <MetaRow label="Result status">
                <span className="font-mono-tabular text-[11px] font-bold text-[#0D121F]">{result.status}</span>
              </MetaRow>
              <MetaRow label="Schema version">
                <span className="font-mono-tabular">{result.schema_version}</span>
              </MetaRow>
              <MetaRow label="Workflow version">
                <span className="font-mono-tabular">{result.workflow_version}</span>
              </MetaRow>
              <MetaRow label="Prompt version">
                <span className="font-mono-tabular">{result.prompt_version}</span>
              </MetaRow>
              <MetaRow label="Total latency">
                <span className="font-mono-tabular">{formatNumber(result.total_latency_ms)} ms</span>
              </MetaRow>
              <MetaRow label="Started at">
                <span className="font-mono-tabular text-[11px]">{formatTimestamp(result.started_at)}</span>
              </MetaRow>
              <MetaRow label="Completed at">
                <span className="font-mono-tabular text-[11px]">{formatTimestamp(result.completed_at)}</span>
              </MetaRow>
              <MetaRow label="Triage mode">
                <span className="font-mono-tabular">{result.triage.triage_mode}</span>
              </MetaRow>
              <MetaRow label="RCA synthesis mode">
                <span className="font-mono-tabular">{result.root_cause_analysis.synthesis_mode}</span>
              </MetaRow>
            </dl>
          </Section>

          <Section
            title="Safety attestation"
            subtitle="Actual flags recorded by Team B for this run — no write actions or autonomous remediation."
          >
            <div className="mb-3 flex items-center gap-2 text-[11px] font-semibold text-[#047857]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Read-only safety posture</span>
            </div>
            <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
              {SAFETY_ROWS.map((row) => {
                const raw = result.safety[row.key];
                const isBool = typeof raw === 'boolean';
                const matchesPosture = isBool && row.safeWhenTrue !== undefined ? raw === row.safeWhenTrue : null;
                const toneClass =
                  matchesPosture === true
                    ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                    : matchesPosture === false
                      ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                      : 'border-[#E2E8F0] bg-white text-[#334155]';
                return (
                  <div key={row.key} className={cn('rounded-lg border px-3 py-2', toneClass)}>
                    <dt className="text-[9.5px] font-bold uppercase tracking-[0.08em] opacity-75">{row.label}</dt>
                    <dd className="font-mono-tabular mt-1 text-[12px] font-bold">{String(raw)}</dd>
                  </div>
                );
              })}
            </dl>
          </Section>

          <Section title="Stage traces" subtitle="Bounded workflow stages executed by Team B.">
            <StageTraceSection traces={result.stage_traces} />
          </Section>

          <Section title="Investigation plan" subtitle="Read-only operations planned and skipped sources.">
            {!plan ? (
              <EmptyLine>No investigation plan was recorded (for example, triage exited early).</EmptyLine>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#334155]">
                  <IdChip tone="blue">planning: {plan.planning_mode}</IdChip>
                  <IdChip>
                    window: {formatTimestamp(plan.time_window.start)} → {formatTimestamp(plan.time_window.end)}
                  </IdChip>
                  <IdChip>{plan.operations.length} operation(s)</IdChip>
                </div>
                {plan.notes.length > 0 && (
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] px-3 py-2">
                    <p className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Plan notes</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-[11.5px] text-[#334155]">
                      {plan.notes.map((note, index) => (
                        <li key={`${index}-${note.slice(0, 24)}`} className="break-words">{note}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {plan.skipped_sources.length > 0 && (
                  <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2">
                    <p className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#B45309]">Skipped sources</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {plan.skipped_sources.map((source, index) => (
                        <IdChip key={`${index}-${source}`} tone="amber">{source}</IdChip>
                      ))}
                    </div>
                  </div>
                )}
                {plan.rejected_llm_operations.length > 0 && (
                  <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2">
                    <p className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#B91C1C]">
                      Rejected LLM-proposed operations
                    </p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-[11.5px] text-[#7F1D1D]">
                      {plan.rejected_llm_operations.map((note, index) => (
                        <li key={`${index}-${note.slice(0, 24)}`} className="break-words">{note}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {plan.operations.length === 0 ? (
                  <EmptyLine>The plan contains no operations.</EmptyLine>
                ) : (
                  <TableWrap>
                    <table className="w-full min-w-[860px] border-collapse text-left">
                      <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
                        <tr>
                          <th className={TH}>Operation ID</th>
                          <th className={TH}>Source</th>
                          <th className={TH}>Service</th>
                          <th className={TH}>Priority</th>
                          <th className={TH}>Critical</th>
                          <th className={TH}>Window</th>
                          <th className={TH}>Filters</th>
                          <th className={TH}>Rationale</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EEF2F7]">
                        {plan.operations.map((op) => (
                          <tr key={op.operation_id} className="hover:bg-[#FAFBFD]">
                            <td className={cn(TD, 'font-mono-tabular whitespace-nowrap text-[10.5px] font-semibold text-[#0D121F]')}>
                              {op.operation_id}
                            </td>
                            <td className={TD}>
                              <span className="block text-[11.5px] font-medium text-[#0D121F]">{sourceTypeLabel(op.source_type)}</span>
                              <span className="font-mono-tabular mt-0.5 block text-[10px] text-[#64748B]">{op.source_name}</span>
                            </td>
                            <td className={cn(TD, 'font-mono-tabular text-[10.5px]')}>{op.service}</td>
                            <td className={cn(TD, 'font-mono-tabular text-center')}>{op.priority}</td>
                            <td className={TD}>
                              <span
                                className={cn(
                                  'font-mono-tabular text-[10px] font-bold',
                                  op.is_critical ? 'text-[#B45309]' : 'text-[#64748B]',
                                )}
                              >
                                {op.is_critical ? 'yes' : 'no'}
                              </span>
                            </td>
                            <td className={cn(TD, 'font-mono-tabular whitespace-nowrap text-[10px]')}>
                              {formatTimestamp(op.time_window.start, { compact: true })}
                              <br />
                              {formatTimestamp(op.time_window.end, { compact: true })}
                            </td>
                            <td className={cn(TD, 'min-w-[160px]')}>
                              <code className="font-mono-tabular block max-w-[220px] whitespace-pre-wrap break-words text-[10px] text-[#475569]">
                                {stringifyJson(op.filters)}
                              </code>
                            </td>
                            <td className={cn(TD, 'min-w-[180px] break-words')}>{op.rationale}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </TableWrap>
                )}
              </div>
            )}
          </Section>

          <Section title="Tool calls" subtitle="Read-only evidence gateway calls and their outcomes.">
            <ToolCallsSection result={result} />
          </Section>

          <Section title="Model usage and LLM calls" subtitle="Provider, model, token usage, fallback transparency, and errors.">
            <ModelUsageSection result={result} />
          </Section>

          <Section title="Investigation timeline" subtitle="Chronological signal, evidence, workflow, and gap events.">
            {result.investigation_timeline.length === 0 ? (
              <EmptyLine>No timeline entries were recorded.</EmptyLine>
            ) : (
              <ol className="space-y-2">
                {result.investigation_timeline.map((entry, index) => (
                  <li key={`${entry.timestamp}-${index}`} className="flex gap-3">
                    <span className={cn('mt-[5px] h-2 w-2 shrink-0 rounded-full', TIMELINE_DOT_STYLES[entry.category] ?? 'bg-[#94A3B8]')} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono-tabular text-[10px] font-semibold text-[#475569]">
                          {formatTimestamp(entry.timestamp)}
                        </span>
                        <span className="font-mono-tabular rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#64748B]">
                          {entry.category}
                        </span>
                        {entry.reference_id && <IdChip>{entry.reference_id}</IdChip>}
                      </div>
                      <p className="mt-0.5 break-words text-[11.5px] leading-relaxed text-[#334155]">{entry.summary}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Section>

          <Section title="Raw metadata" subtitle="Unmodified result.metadata JSON returned by Team B.">
            <pre className="font-mono-tabular max-h-72 overflow-auto rounded-lg border border-[#E2E8F0] bg-[#0A0F24] p-3 text-[10.5px] leading-relaxed text-[#E2E8F0]">
              {stringifyJson(result.metadata)}
            </pre>
          </Section>
        </div>
      )}
    </section>
  );
}
