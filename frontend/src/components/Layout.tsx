import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  FileBarChart2,
  FlaskConical,
  LayoutDashboard,
  Loader2,
  Menu,
  Network,
  Play,
  ShieldCheck,
  Siren,
  X,
} from 'lucide-react';
import type { NavModule, UiPreviewState } from '../types/falcon';
import { cn, DEMO_NOW_ISO, formatUtc } from '../utils/format';
import { FalconSceneryFooter } from './ui/FalconSceneryFooter';

export const NAV_ITEMS: Array<{
  id: NavModule;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'live-monitoring', label: 'Live Monitoring', icon: Activity },
  { id: 'incidents-logs', label: 'Incidents & Logs', icon: Siren },
  { id: 'ai-investigation', label: 'AI Investigation & Service Map', icon: Network },
  { id: 'reports', label: 'Reports', icon: FileBarChart2 },
];

export function FalconLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0A0F24] text-white shadow-xs">
        <svg
          viewBox="0 0 24 24"
          className="h-4.5 w-4.5 text-white"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 14.5L12 5l9 4.5-6.5 2L11 19l-2-4.5H3z" />
          <circle cx="15.2" cy="8.8" r="1" fill="#38BDF8" stroke="none" />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="font-display flex items-center gap-1 text-[16px] font-extrabold tracking-tight text-[#0D121F]">
            <span>FALCON</span>
            <span className="h-1.5 w-1.5 rounded-full bg-[#0038FF]" />
          </div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#64748B]">
            Incident Intelligence
          </p>
        </div>
      )}
    </div>
  );
}

export function Layout({
  activeModule,
  onNavigate,
  uiState,
  onUiStateChange,
  openIncidentsCount,
  onSimulate,
  simState,
  children,
}: {
  activeModule: NavModule;
  onNavigate: (mod: NavModule) => void;
  uiState: UiPreviewState;
  onUiStateChange: (state: UiPreviewState) => void;
  openIncidentsCount: number;
  onSimulate: () => void;
  simState: { status: 'idle' | 'running' | 'success' | 'error'; message: string; signalId?: string };
  children: React.ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeItem = NAV_ITEMS.find((n) => n.id === activeModule) ?? NAV_ITEMS[0];

  const handleSelect = (mod: NavModule) => {
    onNavigate(mod);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-[#E5E9F2] bg-white text-[#0D121F]">
      <div className="flex h-16 items-center justify-between border-b border-[#EEF2F7] px-5">
        <button
          type="button"
          onClick={() => handleSelect('overview')}
          className="cursor-pointer text-left"
        >
          <FalconLogo />
        </button>
        <button
          type="button"
          className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0D121F] lg:hidden cursor-pointer"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Primary">
        <p className="eyebrow px-3 pb-2 text-[#94A3B8]">Platform</p>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={cn(
                'group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition-all cursor-pointer',
                isActive
                  ? 'bg-[#EBF0FF] text-[#0038FF] font-semibold'
                  : 'text-[#334155] hover:bg-[#F5F7FD] hover:text-[#0D121F]',
              )}
              aria-current={isActive ? 'page' : undefined}
            >
              {isActive && (
                <span
                  className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-[#0038FF]"
                  aria-hidden="true"
                />
              )}
              <Icon
                className={cn(
                  'h-4 w-4 shrink-0 transition-colors',
                  isActive ? 'text-[#0038FF]' : 'text-[#64748B] group-hover:text-[#0038FF]',
                )}
              />
              <span className="flex-1 leading-snug">{item.label}</span>
              {item.id === 'incidents-logs' && openIncidentsCount > 0 && (
                <span
                  className={cn(
                    'font-mono-tabular inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                    isActive
                      ? 'bg-[#0038FF] text-white'
                      : 'bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]',
                  )}
                >
                  {openIncidentsCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-[#EEF2F7] p-4">
        <div className="rounded-2xl border border-[#E5E9F2] bg-[#F7F8FC] p-3.5">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-[#047857]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>Read-Only Advisory Mode</span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-[#64748B]">
            Investigates and summarizes telemetry only. No automatic remediation or write actions.
          </p>
        </div>
        <div className="mt-3 flex items-center justify-between px-1 text-[10px] text-[#94A3B8]">
          <span className="font-mono-tabular">UI v0.2 A� DEMO</span>
          <span className="font-mono-tabular">UTC</span>
        </div>
      </div>
    </div>
  );

  const simBusy = simState.status === 'running';

  return (
    <div className="flex min-h-screen bg-[#F7F8FC] text-[#0D121F]">
      <aside className="no-print hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[258px]">
        {sidebarContent}
      </aside>

      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-[#0A0F24]/45 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-[272px] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-[258px]">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E5E9F2] bg-white/88 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#475569] hover:text-[#0D121F] lg:hidden cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display truncate text-[17px] font-bold text-[#0D121F]">
                {activeItem.label}
              </h1>
              <p className="hidden text-[11px] text-[#64748B] sm:block font-mono-tabular">
                Snapshot: {formatUtc(DEMO_NOW_ISO)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="flex flex-col items-end gap-1 sm:flex">
              <button
                type="button"
                onClick={onSimulate}
                disabled={simBusy}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0A0F24] px-3.5 py-2 text-[11px] font-semibold text-white shadow-[0_8px_20px_-10px_rgba(10,15,36,0.8)] transition-colors hover:bg-[#0038FF] disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
                title="Generate and ingest a random fault signal into the live backend"
              >
                {simBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                {simBusy ? 'Simulating...' : 'Simulate Random Workflow'}
              </button>
              {simState.message && (
                <span className={cn('max-w-[260px] truncate text-[10px] font-medium', simState.status === 'error' ? 'text-[#DC2626]' : simState.status === 'success' ? 'text-[#047857]' : 'text-[#64748B]')}>
                  {simState.message}
                </span>
              )}
            </div>

            <div
              className="hidden items-center gap-0.5 rounded-full border border-[#E2E8F0] bg-[#F7F8FC] p-0.5 md:flex"
              title="Preview dashboard states (Normal, Loading, Error)"
            >
              {(['normal', 'loading', 'error'] as UiPreviewState[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => onUiStateChange(st)}
                  className={cn(
                    'rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize transition-colors cursor-pointer',
                    uiState === st
                      ? 'bg-[#0A0F24] text-white'
                      : 'text-[#64748B] hover:text-[#0D121F]',
                  )}
                >
                  {st}
                </button>
              ))}
            </div>

            <span className="hidden items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#334155] shadow-2xs xl:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
              Read-only
            </span>

            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#0038FF] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white shadow-[0_4px_12px_-4px_rgba(0,56,255,0.6)]">
              <FlaskConical className="h-3 w-3" />
              Demo Data
            </span>
          </div>
        </header>

        <div className="no-print flex items-center justify-center gap-2 bg-[#0038FF] px-4 py-1.5 text-center text-[11.5px] font-medium text-white">
          <span className="truncate">
            <strong>{openIncidentsCount} active incidents</strong> under read-only observation using simulated demo telemetry.
          </span>
          <button
            type="button"
            onClick={() => onNavigate('incidents-logs')}
            className="inline-flex shrink-0 items-center gap-1 font-semibold underline decoration-white/60 underline-offset-2 hover:decoration-white cursor-pointer"
          >
            Review queue
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>

        <FalconSceneryFooter />

        <footer className="no-print border-t border-[#E5E9F2] bg-white px-4 py-3.5 text-[11px] text-[#64748B] sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
            <span>
              <strong className="text-[#0D121F]">FALCON</strong> A� Read-Only Incident Intelligence Platform A� Simulated/demo data only (not live FedEx data).
            </span>
            <span className="font-mono-tabular">All timestamps in UTC</span>
          </div>
        </footer>
      </div>

      {simState.message && (
        <div className={cn('fixed bottom-4 right-4 z-40 max-w-sm rounded-xl border px-4 py-3 text-xs shadow-lg backdrop-blur', simState.status === 'error' ? 'border-[#FECACA] bg-[#FEF2F2]/95 text-[#B91C1C]' : simState.status === 'success' ? 'border-[#A7F3D0] bg-[#ECFDF5]/95 text-[#047857]' : 'border-[#CBD5E1] bg-white/95 text-[#334155]')}>
          <p className="font-semibold">{simBusy ? 'Simulating workflow' : simState.status === 'error' ? 'Simulation failed' : 'Workflow simulated'}</p>
          <p className="mt-1 break-words">{simState.message}</p>
        </div>
      )}
    </div>
  );
}
