export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

/**
 * Formats an ISO-8601 UTC string consistently as `YYYY-MM-DD HH:mm:ss UTC`
 */
export function formatUtc(iso: string, opts?: { compact?: boolean; timeOnly?: boolean }): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = date.getUTCFullYear();
  const mm = pad(date.getUTCMonth() + 1);
  const dd = pad(date.getUTCDate());
  const hh = pad(date.getUTCHours());
  const min = pad(date.getUTCMinutes());
  const ss = pad(date.getUTCSeconds());

  if (opts?.timeOnly) return `${hh}:${min}:${ss} UTC`;
  if (opts?.compact) return `${mm}-${dd} ${hh}:${min} UTC`;
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss} UTC`;
}

/**
 * Reference clock for demo data so relative times stay deterministic and realistic.
 */
export const DEMO_NOW_ISO = '2026-12-19T04:05:00Z';

export function formatRelativeFromDemoNow(iso: string, referenceIso = DEMO_NOW_ISO): string {
  const diffMs = new Date(referenceIso).getTime() - new Date(iso).getTime();
  if (Number.isNaN(diffMs)) return '';
  if (diffMs < 60_000) return 'just now';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) return remMins > 0 ? `${hours}h ${remMins}m ago` : `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

export function isWithinTimeRange(iso: string, range: '15m' | '1h' | '6h' | '24h', refIso = DEMO_NOW_ISO): boolean {
  const minutesMap = { '15m': 15, '1h': 60, '6h': 360, '24h': 1440 };
  const diffMs = new Date(refIso).getTime() - new Date(iso).getTime();
  return diffMs <= minutesMap[range] * 60_000;
}

export const SEVERITY_RANK: Record<string, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};
