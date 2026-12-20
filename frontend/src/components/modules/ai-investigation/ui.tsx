import type { ComponentType, ReactNode } from 'react';
import { AlertTriangle, Ban, CheckCircle2, CircleSlash, XCircle } from 'lucide-react';
import type {
  CausalLinkType,
  DiagnosisStatus,
  EvidenceFreshness,
  EvidenceGapReason,
  InvestigationStatus,
  LowMedHigh,
  SignalSeverity,
  SourceType,
} from '../../../types/agent';
import { cn, formatUtc } from '../../../utils/format';

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

export function formatTimestamp(value: string | null | undefined, opts?: { compact?: boolean; timeOnly?: boolean }): string {
  if (!value) return '—';
  return formatUtc(value, opts);
}

export function formatEnumLabel(value: string): string {
  return value.replace(/_/g, ' ');
}

export function formatNumber(value: number | null | undefined, digits = 1): string {
  if (typeof value !== 'number' || Number.isNaN(value)) return '—';
  return value.toFixed(digits);
}

export function stringifyJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2) ?? 'null';
  } catch {
    return String(value);
  }
}

export function snippet(text: string, maxLength = 180): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, maxLength - 1)}…`;
}

// ---------------------------------------------------------------------------
// Qualitative levels (never percentages; kept strictly separate per badge)
// ---------------------------------------------------------------------------

export function levelBadgeClass(level: LowMedHigh, tone: 'strength' | 'risk' = 'strength'): string {
  if (tone === 'risk') {
    return {
      LOW: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
      MEDIUM: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
      HIGH: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
    }[level];
  }
  return {
    LOW: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
    MEDIUM: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
    HIGH: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
  }[level];
}

export function QualitativeBadge({
  level,
  tone = 'strength',
  size = 'md',
}: {
  level: LowMedHigh;
  tone?: 'strength' | 'risk';
  size?: 'sm' | 'md' | 'lg';
}) {
  if (!level) {
    return <span className="text-xs text-[#64748B]">Not available</span>;
  }
  return (
    <span
      className={cn(
        'font-mono-tabular inline-flex items-center rounded-full border font-bold tracking-wide',
        levelBadgeClass(level, tone),
        size === 'sm' && 'px-2 py-0.5 text-[10px]',
        size === 'md' && 'px-2.5 py-1 text-[11px]',
        size === 'lg' && 'px-3.5 py-1.5 text-sm',
      )}
    >
      {level}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Investigation status
// ---------------------------------------------------------------------------

export const INVESTIGATION_STATUS_META: Record<
  InvestigationStatus,
  {
    label: string;
    description: string;
    icon: ComponentType<{ className?: string }>;
    badgeClass: string;
    panelClass: string;
    iconWrapClass: string;
  }
> = {
  COMPLETED: {
    label: 'COMPLETED',
    description: 'Investigation completed successfully.',
    icon: CheckCircle2,
    badgeClass: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
    panelClass: 'border-[#A7F3D0] bg-[#F0FDF9]',
    iconWrapClass: 'bg-[#D1FAE5] text-[#047857]',
  },
  EARLY_EXIT: {
    label: 'EARLY_EXIT',
    description: 'Investigation stopped early after triage — no evidence collection or reasoning stages ran.',
    icon: CircleSlash,
    badgeClass: 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]',
    panelClass: 'border-[#C7D2FE] bg-[#F5F7FF]',
    iconWrapClass: 'bg-[#E0E7FF] text-[#3730A3]',
  },
  PARTIAL: {
    label: 'PARTIAL',
    description: 'Investigation completed with limitations or missing evidence. Treat findings as incomplete.',
    icon: AlertTriangle,
    badgeClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
    panelClass: 'border-[#FDE68A] bg-[#FFFBEB]',
    iconWrapClass: 'bg-[#FEF3C7] text-[#B45309]',
  },
  FAILED: {
    label: 'FAILED',
    description: 'Investigation failed. No reliable conclusion should be drawn from this run.',
    icon: XCircle,
    badgeClass: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
    panelClass: 'border-[#FECACA] bg-[#FEF2F2]',
    iconWrapClass: 'bg-[#FEE2E2] text-[#B91C1C]',
  },
  CANCELLED: {
    label: 'CANCELLED',
    description: 'Investigation was cancelled before completion.',
    icon: Ban,
    badgeClass: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]',
    panelClass: 'border-[#CBD5E1] bg-[#F8FAFC]',
    iconWrapClass: 'bg-[#E2E8F0] text-[#334155]',
  },
};

export function InvestigationStatusBadge({ status, size = 'sm' }: { status: InvestigationStatus; size?: 'sm' | 'lg' }) {
  const meta = INVESTIGATION_STATUS_META[status];
  if (!meta) {
    return (
      <span className="font-mono-tabular inline-flex items-center rounded-full border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-bold text-[#334155]">
        {status}
      </span>
    );
  }
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-bold whitespace-nowrap',
        meta.badgeClass,
        size === 'sm' ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs',
      )}
    >
      <Icon className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      <span className="font-mono-tabular tracking-wide">{meta.label}</span>
    </span>
  );
}

// ---------------------------------------------------------------------------
// Diagnosis / severity / freshness badges
// ---------------------------------------------------------------------------

const DIAGNOSIS_STYLES: Record<DiagnosisStatus, string> = {
  ROOT_CAUSE_IDENTIFIED: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
  INCONCLUSIVE: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  NO_INCIDENT_EARLY_EXIT: 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]',
  PARTIAL_FAILURE: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  FAILED: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  CANCELLED: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]',
};

export function DiagnosisStatusBadge({ status }: { status: DiagnosisStatus }) {
  return (
    <span
      className={cn(
        'font-mono-tabular inline-flex items-center rounded-md border px-2 py-0.5 text-[10.5px] font-bold tracking-wide',
        DIAGNOSIS_STYLES[status] ?? 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]',
      )}
    >
      {status ?? 'UNKNOWN'}
    </span>
  );
}

const SEVERITY_STYLES: Record<SignalSeverity, string> = {
  CRITICAL: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  HIGH: 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]',
  MEDIUM: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  LOW: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  UNKNOWN: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
};

export function SeverityPill({ severity }: { severity: SignalSeverity }) {
  return (
    <span
      className={cn(
        'font-mono-tabular inline-flex items-center rounded-md border px-2 py-0.5 text-[10.5px] font-bold tracking-wide',
        SEVERITY_STYLES[severity] ?? SEVERITY_STYLES.UNKNOWN,
      )}
    >
      {severity}
    </span>
  );
}

const FRESHNESS_STYLES: Record<EvidenceFreshness, string> = {
  FRESH: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
  AGING: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  STALE: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  UNKNOWN: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
};

export function FreshnessBadge({ freshness }: { freshness: EvidenceFreshness }) {
  return (
    <span
      className={cn(
        'font-mono-tabular inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-wide',
        FRESHNESS_STYLES[freshness] ?? FRESHNESS_STYLES.UNKNOWN,
      )}
    >
      {freshness}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Domain labels
// ---------------------------------------------------------------------------

export const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  application_logs: 'Application Logs',
  metrics: 'Metrics',
  distributed_traces: 'Distributed Traces',
  deployment_history: 'Deployment History',
  git_metadata: 'Git Metadata',
  incident_tickets: 'Incident Tickets',
  service_metadata: 'Service Metadata',
  dependency_graph: 'Dependency Graph',
  related_alerts: 'Related Alerts',
};

export function sourceTypeLabel(value: SourceType | null | undefined): string {
  if (!value) return 'Unknown source';
  return SOURCE_TYPE_LABELS[value] ?? formatEnumLabel(value);
}

export const GAP_REASON_DESCRIPTIONS: Record<EvidenceGapReason, string> = {
  SOURCE_UNAVAILABLE: 'The source was marked unavailable for this investigation.',
  TIMEOUT: 'The read-only source query timed out before returning records.',
  PERMISSION_DENIED: 'Read-only access was denied, or the planned operation was not on the approved allowlist.',
  EMPTY_RESULT: 'The query succeeded but returned no matching records for the planned service and time window.',
  INVALID_RESPONSE: 'The source returned malformed records that Team B validation rejected.',
  BUDGET_EXHAUSTED: 'The bounded tool-call budget was exhausted before this source could run.',
  CANCELLED: 'The investigation was cancelled before or during this call.',
  GATEWAY_ERROR: 'The evidence gateway failed while serving the read-only query.',
};

export interface CausalLinkStyle {
  label: string;
  color: string;
  dashed: boolean;
  badgeClass: string;
}

export const CAUSAL_LINK_STYLES: Record<CausalLinkType, CausalLinkStyle> = {
  CAUSAL: {
    label: 'CAUSAL',
    color: '#0038FF',
    dashed: false,
    badgeClass: 'bg-[#EBF0FF] text-[#0038FF] border-[#C7D7FE]',
  },
  CONTRIBUTING: {
    label: 'CONTRIBUTING',
    color: '#D97706',
    dashed: false,
    badgeClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  },
  SYMPTOM: {
    label: 'SYMPTOM',
    color: '#7C3AED',
    dashed: true,
    badgeClass: 'bg-[#F5F3FF] text-[#6D28D9] border-[#DDD6FE]',
  },
  CORRELATED_ONLY: {
    label: 'CORRELATED ONLY',
    color: '#64748B',
    dashed: true,
    badgeClass: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
  },
};

// ---------------------------------------------------------------------------
// Small presentational primitives
// ---------------------------------------------------------------------------

export function IdChip({
  children,
  tone = 'default',
  title,
}: {
  children: ReactNode;
  tone?: 'default' | 'blue' | 'green' | 'red' | 'amber';
  title?: string;
}) {
  const toneClass = {
    default: 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]',
    blue: 'border-[#C7D7FE] bg-[#EBF0FF] text-[#0038FF]',
    green: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]',
    red: 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
    amber: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
  }[tone];
  return (
    <span
      title={title}
      className={cn(
        'font-mono-tabular inline-flex max-w-full items-center truncate rounded-md border px-1.5 py-0.5 text-[10.5px] font-semibold',
        toneClass,
      )}
    >
      {children}
    </span>
  );
}

export function BulletList({
  items,
  emptyText = 'None recorded.',
  markerColor = '#94A3B8',
  className,
}: {
  items: string[];
  emptyText?: string;
  markerColor?: string;
  className?: string;
}) {
  if (!items || items.length === 0) {
    return <p className="text-xs italic text-[#64748B]">{emptyText}</p>;
  }
  return (
    <ul className={cn('space-y-1.5 text-[12.5px] leading-relaxed text-[#334155]', className)}>
      {items.map((item, index) => (
        <li key={`${index}-${item.slice(0, 24)}`} className="flex gap-2">
          <span
            className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: markerColor }}
            aria-hidden="true"
          />
          <span className="min-w-0 break-words">{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function MetaRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#64748B]">{label}</dt>
      <dd className="mt-1 min-w-0 text-[12.5px] leading-relaxed text-[#0D121F]">{children}</dd>
    </div>
  );
}

export function SubHeading({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-display text-sm font-bold text-[#0D121F]">{children}</h3>
      {right}
    </div>
  );
}
