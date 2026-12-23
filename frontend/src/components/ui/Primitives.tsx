import React from 'react';
import {
  AlertTriangle,
  Database,
  GitBranch,
  Inbox,
  Layers,
  RefreshCw,
  Server,
} from 'lucide-react';
import type {
  EnvironmentFilter,
  HealthStatus,
  IncidentStatus,
  LogLevel,
  ReportOutcome,
  ServiceType,
  Severity,
} from '../../types/falcon';
import { cn } from '../../utils/format';

export function Eyebrow({
  children,
  dotColor = '#A84A71',
  dark = false,
  className,
}: {
  children: React.ReactNode;
  dotColor?: string;
  dark?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'eyebrow inline-flex items-center gap-2',
        dark ? 'text-[#94A3B8]' : 'text-[#525C70]',
        className,
      )}
    >
      <span
        className="inline-block h-1.5 w-1.5 rounded-full shrink-0"
        style={{ backgroundColor: dotColor }}
      />
      <span>{children}</span>
    </div>
  );
}

export function KpiCard({
  label,
  value,
  sublabel,
  accentColor = '#A84A71',
  icon,
  valueTone = 'default',
  onClick,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  accentColor?: string;
  icon: React.ReactNode;
  valueTone?: 'default' | 'emerald' | 'red' | 'amber' | 'blue';
  onClick?: () => void;
}) {
  const toneClass = {
    default: 'text-[#2C1421]',
    emerald: 'text-[#047857]',
    red: 'text-[#DC2626]',
    amber: 'text-[#B45309]',
    blue: 'text-[#A84A71]',
  }[valueTone];

  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'card-surface relative overflow-hidden p-5 text-left transition-all',
        onClick && 'hover:border-[#E6C7BA] hover:shadow-md cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#A84A71]/30',
      )}
    >
      <div
        className="absolute inset-x-0 top-0 h-[3px]"
        style={{ backgroundColor: accentColor }}
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#64748B]">
            {label}
          </p>
          <p className={cn('font-display tabular-nums mt-2 text-3xl font-bold leading-none', toneClass)}>
            {value}
          </p>
          {sublabel && (
            <p className="mt-2 text-xs text-[#64748B] leading-snug">{sublabel}</p>
          )}
        </div>
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F2DFD5] bg-[#FDF1E8] text-[#475569]"
        >
          {icon}
        </div>
      </div>
    </Tag>
  );
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const styles: Record<Severity, { wrap: string; dot: string }> = {
    Critical: {
      wrap: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
      dot: 'bg-[#EF4444]',
    },
    High: {
      wrap: 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]',
      dot: 'bg-[#F97316]',
    },
    Medium: {
      wrap: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
      dot: 'bg-[#F59E0B]',
    },
    Low: {
      wrap: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#FEECC2]',
      dot: 'bg-[#3B82F6]',
    },
  };
  const s = styles[severity];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap',
        s.wrap,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', s.dot)} />
      {severity}
    </span>
  );
}

export function IncidentStatusBadge({ status }: { status: IncidentStatus }) {
  const styles: Record<IncidentStatus, { wrap: string; dot: string; pulse?: boolean }> = {
    Open: {
      wrap: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
      dot: 'bg-[#DC2626]',
    },
    Investigating: {
      wrap: 'bg-[#FCECF0] text-[#A84A71] border-[#FBC3A2]',
      dot: 'bg-[#A84A71]',
      pulse: true,
    },
    Resolved: {
      wrap: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
      dot: 'bg-[#10B981]',
    },
  };
  const s = styles[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap',
        s.wrap,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', s.dot, s.pulse && 'animate-pulse-soft')} />
      {status}
    </span>
  );
}

export function HealthBadge({ status }: { status: HealthStatus }) {
  const styles: Record<HealthStatus, { wrap: string; dot: string }> = {
    Healthy: {
      wrap: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
      dot: 'bg-[#10B981]',
    },
    Degraded: {
      wrap: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
      dot: 'bg-[#F59E0B]',
    },
    Unavailable: {
      wrap: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
      dot: 'bg-[#EF4444]',
    },
  };
  const s = styles[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap',
        s.wrap,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', s.dot)} />
      {status}
    </span>
  );
}

export function ServiceTypeBadge({ type }: { type: ServiceType }) {
  const config: Record<ServiceType, { icon: React.ReactNode; cls: string }> = {
    Application: {
      icon: <Layers className="h-3 w-3" />,
      cls: 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]',
    },
    Database: {
      icon: <Database className="h-3 w-3" />,
      cls: 'bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD]',
    },
    Pipeline: {
      icon: <GitBranch className="h-3 w-3" />,
      cls: 'bg-[#FAF5FF] text-[#7E22CE] border-[#E9D5FF]',
    },
    Infrastructure: {
      icon: <Server className="h-3 w-3" />,
      cls: 'bg-[#F1F5F9] text-[#334155] border-[#E6C7BA]',
    },
  };
  const c = config[type];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        c.cls,
      )}
    >
      {c.icon}
      {type}
    </span>
  );
}

export function OutcomeBadge({ outcome }: { outcome: ReportOutcome }) {
  const styles: Record<ReportOutcome, { wrap: string; dot: string }> = {
    'Root Cause Identified': {
      wrap: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
      dot: 'bg-[#10B981]',
    },
    Inconclusive: {
      wrap: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
      dot: 'bg-[#F59E0B]',
    },
    'Insufficient Evidence': {
      wrap: 'bg-[#F1F5F9] text-[#475569] border-[#E6C7BA]',
      dot: 'bg-[#64748B]',
    },
  };
  const s = styles[outcome];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap',
        s.wrap,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', s.dot)} />
      {outcome}
    </span>
  );
}

export function LogLevelBadge({ level }: { level: LogLevel }) {
  const styles: Record<LogLevel, string> = {
    ERROR: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
    WARN: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
    INFO: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#FEECC2]',
    DEBUG: 'bg-[#F1F5F9] text-[#475569] border-[#E6C7BA]',
  };
  return (
    <span
      className={cn(
        'font-mono-tabular inline-flex min-w-[54px] items-center justify-center rounded border px-1.5 py-0.5 text-[10px] font-semibold',
        styles[level],
      )}
    >
      {level}
    </span>
  );
}

export function EnvTag({ env }: { env: Exclude<EnvironmentFilter, 'all'> }) {
  const styles: Record<Exclude<EnvironmentFilter, 'all'>, string> = {
    production: 'bg-[#2C1421]/5 text-[#2C1421] border-[#E6C7BA]',
    staging: 'bg-[#FDF1E8] text-[#475569] border-[#F2DFD5]',
    demo: 'bg-[#FCECF0] text-[#A84A71] border-[#FBC3A2]',
  };
  return (
    <span
      className={cn(
        'font-mono-tabular inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
        styles[env],
      )}
    >
      {env === 'demo' ? 'Sandbox' : env}
    </span>
  );
}

/**
 * BigPanda "The BigPanda Effect" inspired 10×10 circular dot matrix (100 dots).
 */
export function CircularDotMatrix({
  activeDots,
  activeColor = '#A84A71',
  inactiveColor = '#E6EAF2',
  label,
}: {
  activeDots: number;
  activeColor?: string;
  inactiveColor?: string;
  label: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(activeDots)));
  // Fill from bottom row upward, left to right — matching BigPanda's iconic visual fill
  const cells: boolean[] = Array(100).fill(false);
  for (let i = 0; i < clamped; i++) {
    const rowFromBottom = Math.floor(i / 10);
    const col = i % 10;
    const gridRow = 9 - rowFromBottom;
    cells[gridRow * 10 + col] = true;
  }

  return (
    <div
      className="grid grid-cols-10 gap-[5px]"
      role="img"
      aria-label={label}
    >
      {cells.map((active, idx) => (
        <span
          key={idx}
          className={cn('h-[7px] w-[7px] rounded-full transition-colors', !active && 'matrix-dot-inactive')}
          style={{ backgroundColor: active ? activeColor : inactiveColor }}
        />
      ))}
    </div>
  );
}

/**
 * BigPanda-inspired waffle dot matrix displaying service health distribution (100 cells).
 */
export function HealthDotMatrix({
  healthy,
  degraded,
  unavailable,
}: {
  healthy: number;
  degraded: number;
  unavailable: number;
}) {
  const total = Math.max(1, healthy + degraded + unavailable);
  const cells = 100;
  const unavailableCells = unavailable > 0 ? Math.max(1, Math.round((unavailable / total) * cells)) : 0;
  const degradedCells = degraded > 0 ? Math.max(1, Math.round((degraded / total) * cells)) : 0;
  const healthyCells = Math.max(0, cells - unavailableCells - degradedCells);

  const dots: Array<'healthy' | 'degraded' | 'unavailable'> = [
    ...Array(healthyCells).fill('healthy'),
    ...Array(degradedCells).fill('degraded'),
    ...Array(unavailableCells).fill('unavailable'),
  ];

  const colorMap = {
    healthy: 'bg-[#10B981]',
    degraded: 'bg-[#F59E0B]',
    unavailable: 'bg-[#EF4444]',
  };

  return (
    <div
      className="grid grid-cols-10 gap-1.5"
      role="img"
      aria-label={`Service health distribution: ${healthy} healthy, ${degraded} degraded, ${unavailable} unavailable`}
    >
      {dots.map((state, idx) => (
        <span
          key={idx}
          className={cn('h-2 w-2 rounded-[2px] transition-opacity', colorMap[state])}
        />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E6C7BA] bg-[#FDF1E8] px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white border border-[#F2DFD5] text-[#64748B]">
        <Inbox className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[#2C1421]">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-[#64748B] leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#E6C7BA] bg-white px-3 py-1.5 text-xs font-semibold text-[#2C1421] hover:border-[#A84A71] hover:text-[#A84A71] transition-colors cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load telemetry data',
  description = 'The backend gateway returned an error. No production systems were affected. Retry to restore the view.',
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="card-surface flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626]">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h3 className="font-display mt-4 text-base font-bold text-[#2C1421]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#64748B] leading-relaxed">{description}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#A84A71] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8C385B] transition-colors cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry Request
        </button>
      )}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading module">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card-surface p-5 space-y-3">
            <div className="skeleton h-3 w-24 rounded" />
            <div className="skeleton h-8 w-16 rounded" />
            <div className="skeleton h-3 w-36 rounded" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="card-surface lg:col-span-8 p-6 space-y-4">
          <div className="skeleton h-4 w-44 rounded" />
          <div className="skeleton h-56 w-full rounded-xl" />
        </div>
        <div className="card-surface lg:col-span-4 p-6 space-y-4">
          <div className="skeleton h-4 w-36 rounded" />
          <div className="skeleton h-56 w-full rounded-xl" />
        </div>
      </div>
      <div className="card-surface p-6 space-y-3">
        <div className="skeleton h-4 w-48 rounded" />
        {[0, 1, 2, 3, 4].map((r) => (
          <div key={r} className="skeleton h-10 w-full rounded-lg" />
        ))}
      </div>
    </div>
  );
}
