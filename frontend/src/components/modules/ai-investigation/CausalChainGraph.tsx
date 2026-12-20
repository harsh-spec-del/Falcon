import { Fragment } from 'react';
import { ArrowRight } from 'lucide-react';
import type { CausalLinkType, CausalStep } from '../../../types/agent';
import { cn } from '../../../utils/format';
import { CAUSAL_LINK_STYLES, IdChip, type CausalLinkStyle } from './ui';

export const CAUSAL_LINK_DESCRIPTIONS: Record<CausalLinkType, string> = {
  CAUSAL: 'Directly causes the next event in the reported chain.',
  CONTRIBUTING: 'Contributes to the next event without being its sole cause.',
  SYMPTOM: 'An observed symptom or downstream effect.',
  CORRELATED_ONLY: 'Temporal correlation only — causality was not confirmed.',
};

function linkStyle(type: CausalLinkType): CausalLinkStyle {
  return (
    CAUSAL_LINK_STYLES[type] ?? {
      label: type || 'UNKNOWN',
      color: '#64748B',
      dashed: true,
      badgeClass: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
    }
  );
}

function ChainConnector({ target }: { target: CausalStep }) {
  const style = linkStyle(target.link_type);
  return (
    <div
      className="flex w-[96px] shrink-0 flex-col items-center justify-center px-1.5"
      role="img"
      aria-label={`Link into step ${target.step_order}: ${style.label}`}
    >
      <span
        className={cn(
          'font-mono-tabular whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[9px] font-bold tracking-wide',
          style.badgeClass,
        )}
      >
        {style.label}
      </span>
      <div className="mt-2 flex w-full items-center" aria-hidden="true">
        <span
          className="h-0 min-w-0 flex-1 border-t-2"
          style={{
            borderColor: style.color,
            borderTopStyle: style.dashed ? 'dashed' : 'solid',
          }}
        />
        <ArrowRight className="-ml-1.5 h-3.5 w-3.5 shrink-0" style={{ color: style.color }} strokeWidth={2.6} />
      </div>
    </div>
  );
}

function ChainNode({ step, index }: { step: CausalStep; index: number }) {
  const style = linkStyle(step.link_type);
  const hasEvidence = step.evidence_ids.length > 0;
  return (
    <div
      className="flex w-[256px] shrink-0 flex-col rounded-2xl border bg-white p-3.5 shadow-[0_10px_24px_-18px_rgba(10,15,36,0.35)]"
      style={{ borderColor: `${style.color}59` }}
      data-testid={`causal-step-${index + 1}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <span
            className="font-mono-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
            style={{ backgroundColor: style.color }}
            aria-hidden="true"
          >
            {step.step_order}
          </span>
          <span className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-[#64748B]">
            Step {step.step_order}
          </span>
        </span>
        <span
          className={cn(
            'font-mono-tabular whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[9px] font-bold tracking-wide',
            style.badgeClass,
          )}
        >
          {style.label}
        </span>
      </div>

      <div className="mt-3 min-w-0">
        <p className="font-mono-tabular inline-flex max-w-full items-center truncate rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#334155]">
          {step.component}
        </p>
        <p className="mt-2 break-words text-[12.5px] font-semibold leading-snug text-[#0D121F]">
          {step.event_description}
        </p>
      </div>

      {step.timestamp_hint && (
        <p className="font-mono-tabular mt-2 break-words text-[10px] text-[#64748B]">
          Time hint: {step.timestamp_hint}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-1 border-t border-[#EEF2F7] pt-2.5">
        {hasEvidence ? (
          step.evidence_ids.map((id) => (
            <IdChip key={id} tone="blue" title={`Evidence ${id}`}>
              {id}
            </IdChip>
          ))
        ) : (
          <span className="text-[10px] italic text-[#64748B]">No evidence IDs cited for this step</span>
        )}
      </div>
    </div>
  );
}

export function CausalChainGraph({ steps }: { steps: CausalStep[] }) {
  const ordered = [...steps].sort((a, b) => a.step_order - b.step_order);

  return (
    <figure className="min-w-0" aria-label="Causal chain graph derived from the Team B result">
      <div className="overflow-x-auto pb-3">
        <div className="flex min-w-max items-stretch px-0.5 py-1">
          {ordered.map((step, index) => (
            <Fragment key={`${step.step_order}-${index}`}>
              {index > 0 && <ChainConnector target={step} />}
              <ChainNode step={step} index={index} />
            </Fragment>
          ))}
        </div>
      </div>

      <figcaption className="mt-2 space-y-2.5">
        <p className="text-[10.5px] leading-relaxed text-[#64748B]">
          Rendered strictly from{' '}
          <code className="font-mono-tabular rounded bg-[#F1F5F9] px-1 py-0.5 text-[10px] text-[#334155]">
            root_cause_analysis.causal_chain
          </code>
          . Node positions and connector labels come from each step’s <code className="font-mono-tabular">link_type</code>;
          the UI does not infer steps, dependencies, or causal links that Team B did not return.
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] px-3 py-2.5">
          <span className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-[#64748B]">
            Link legend
          </span>
          {(Object.keys(CAUSAL_LINK_STYLES) as CausalLinkType[]).map((type) => {
            const style = CAUSAL_LINK_STYLES[type];
            return (
              <span key={type} className="inline-flex items-center gap-1.5">
                <span className="flex w-7 items-center" aria-hidden="true">
                  <span
                    className="h-0 w-full border-t-2"
                    style={{
                      borderColor: style.color,
                      borderTopStyle: style.dashed ? 'dashed' : 'solid',
                    }}
                  />
                </span>
                <span className="font-mono-tabular text-[9.5px] font-bold tracking-wide text-[#334155]">
                  {style.label}
                </span>
              </span>
            );
          })}
        </div>
      </figcaption>
    </figure>
  );
}
