import { GitBranch, Info } from 'lucide-react';
import type { CausalLinkType, CausalStep, InvestigationResult } from '../../../../types/agent';
import { cn } from '../../../../utils/format';
import { EmptyState } from '../../../ui/Primitives';
import { CAUSAL_LINK_DESCRIPTIONS, CausalChainGraph } from '../CausalChainGraph';
import { CAUSAL_LINK_STYLES, IdChip, type CausalLinkStyle } from '../ui';

function styleFor(type: CausalLinkType): CausalLinkStyle {
  return (
    CAUSAL_LINK_STYLES[type] ?? {
      label: type || 'UNKNOWN',
      color: '#64748B',
      dashed: true,
      badgeClass: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
    }
  );
}

function emptyChainDescription(result: InvestigationResult): string {
  const rca = result.root_cause_analysis;
  switch (rca.diagnosis_status) {
    case 'ROOT_CAUSE_IDENTIFIED':
      return 'Team B returned ROOT_CAUSE_IDENTIFIED but recorded no causal chain steps. The UI does not infer nodes or links that were not returned.';
    case 'INCONCLUSIVE':
      return 'No causal chain was established because the diagnosis is INCONCLUSIVE. Missing evidence is listed in the Evidence Gaps tab.';
    case 'PARTIAL_FAILURE':
      return 'No causal chain was established because the investigation completed only partially. Review Evidence Gaps and partial errors.';
    case 'NO_INCIDENT_EARLY_EXIT':
      return 'Triage exited early without collecting evidence or performing causal analysis, so no causal chain exists for this run.';
    case 'FAILED':
      return 'The investigation failed before a causal chain could be produced.';
    case 'CANCELLED':
      return 'The investigation was cancelled before a causal chain could be produced.';
  }
}

function StepRow({ step }: { step: CausalStep }) {
  const style = styleFor(step.link_type);
  return (
    <li className="flex gap-3.5">
      <div className="flex flex-col items-center">
        <span
          className="font-mono-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
          style={{ backgroundColor: style.color }}
          aria-hidden="true"
        >
          {step.step_order}
        </span>
        <span className="mt-1 h-full w-px bg-[#E2E8F0]" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1 pb-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              'font-mono-tabular rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold tracking-wide',
              style.badgeClass,
            )}
          >
            {style.label}
          </span>
          <IdChip>{step.component}</IdChip>
          {step.timestamp_hint && (
            <span className="font-mono-tabular text-[10px] text-[#64748B]">time hint: {step.timestamp_hint}</span>
          )}
        </div>
        <p className="mt-1.5 break-words text-[12.5px] font-semibold leading-relaxed text-[#0D121F]">
          {step.event_description}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Evidence</span>
          {step.evidence_ids.length > 0 ? (
            step.evidence_ids.map((id) => (
              <IdChip key={id} tone="blue">{id}</IdChip>
            ))
          ) : (
            <span className="text-[11px] italic text-[#64748B]">No evidence IDs cited</span>
          )}
        </div>
      </div>
    </li>
  );
}

export function CausalChainTab({ result }: { result: InvestigationResult }) {
  const steps = [...result.root_cause_analysis.causal_chain].sort((a, b) => a.step_order - b.step_order);

  if (steps.length === 0) {
    return (
      <div data-testid="tab-causal-chain">
        <EmptyState
          title="No causal chain available"
          description={emptyChainDescription(result)}
        />
        <p className="mt-3 text-center text-[11px] text-[#64748B]">
          Recorded diagnosis status:{' '}
          <span className="font-mono-tabular font-semibold text-[#475569]">
            {result.root_cause_analysis.diagnosis_status}
          </span>
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="tab-causal-chain">
      <div className="flex items-start gap-2.5 rounded-xl border border-[#C7D7FE] bg-[#F5F7FF] px-4 py-3 text-[11.5px] leading-relaxed text-[#334155]">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0038FF]" />
        <p>
          This graph is rendered only from Team B’s{' '}
          <code className="font-mono-tabular rounded bg-white px-1 py-0.5 text-[10.5px]">
            root_cause_analysis.causal_chain
          </code>{' '}
          ({steps.length} recorded step{steps.length === 1 ? '' : 's'}). The UI does not invent nodes, dependencies, or
          causal links.
        </p>
      </div>

      <section className="card-surface p-5">
        <div className="mb-4 flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-[#0038FF]" />
          <h2 className="font-display text-base font-bold text-[#0D121F]">Reported Causal Chain</h2>
          <span className="font-mono-tabular ml-auto rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[10px] font-semibold text-[#475569]">
            {steps.length} step{steps.length === 1 ? '' : 's'}
          </span>
        </div>
        {steps.length === 1 && (
          <p className="mb-4 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[#475569]">
            Team B returned only one causal step. It is shown as recorded; no additional steps or links are inferred.
          </p>
        )}
        <CausalChainGraph steps={steps} />
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <section className="card-surface p-5 xl:col-span-7">
          <h3 className="font-display text-sm font-bold text-[#0D121F]">Recorded Steps</h3>
          <p className="mt-1 text-[11px] leading-relaxed text-[#64748B]">
            Ordered by Team B’s <span className="font-mono-tabular">step_order</span>.
          </p>
          <ol className="mt-4">
            {steps.map((step, index) => (
              <StepRow key={`${step.step_order}-${index}`} step={step} />
            ))}
          </ol>
        </section>

        <section className="card-surface p-5 xl:col-span-5">
          <h3 className="font-display text-sm font-bold text-[#0D121F]">How to Read Link Types</h3>
          <p className="mt-1 text-[11px] leading-relaxed text-[#64748B]">
            Each connector into a step uses that step’s recorded <span className="font-mono-tabular">link_type</span>.
          </p>
          <div className="mt-3 space-y-3">
            {(Object.keys(CAUSAL_LINK_DESCRIPTIONS) as CausalLinkType[]).map((type) => {
              const style = styleFor(type);
              return (
                <div key={type} className="flex items-start gap-3">
                  <span
                    className={cn(
                      'font-mono-tabular mt-0.5 inline-flex w-[112px] shrink-0 justify-center rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold tracking-wide',
                      style.badgeClass,
                    )}
                  >
                    {style.label}
                  </span>
                  <p className="min-w-0 text-[11.5px] leading-relaxed text-[#334155]">
                    {CAUSAL_LINK_DESCRIPTIONS[type]}
                  </p>
                </div>
              );
            })}
          </div>
          <p className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#64748B]">
            Dashed connectors indicate non-direct causal claims (symptoms or correlation only). Solid connectors
            indicate causal or contributing links as classified by Team B.
          </p>
        </section>
      </div>
    </div>
  );
}
