import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  FileBarChart2,
  FlaskConical,
  LayoutDashboard,
  Loader2,
  Menu,
  Moon,
  Network,
  Play,
  ShieldCheck,
  Siren,
  Sun,
  Target,
  X,
} from 'lucide-react';
import type { AiSubView, NavModule, UiPreviewState } from '../types/falcon';
import { cn, DEMO_NOW_ISO, formatUtc } from '../utils/format';
import { FalconSceneryFooter } from './ui/FalconSceneryFooter';

export const NAV_ITEMS: Array<{
  id: NavModule;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  isPlaceholder?: boolean;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'live-monitoring', label: 'Live Monitoring', icon: Activity },
  { id: 'incidents-logs', label: 'Incidents & Logs', icon: Siren },
  {
    id: 'ai-investigation',
    label: 'AI Investigation & Service Map',
    icon: Network,
  },
  { id: 'reports', label: 'Reports', icon: FileBarChart2 },
];

export function FalconLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2C1421] text-white shadow-xs">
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
          <circle cx="15.2" cy="8.8" r="1" fill="#EE999E" stroke="none" />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="font-display flex items-center gap-1 text-[16px] font-extrabold tracking-tight text-[#2C1421]">
            <span>FALCON</span>
            <span className="h-1.5 w-1.5 rounded-full bg-[#A84A71]" />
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
  activeAiSubView,
  onNavigate,
  onNavigateAiSubView,
  uiState,
  onUiStateChange,
  openIncidentsCount,
  theme,
  onToggleTheme,
  onSimulate,
  simState,
  children,
}: {
  activeModule: NavModule;
  activeAiSubView: AiSubView;
  onNavigate: (mod: NavModule) => void;
  onNavigateAiSubView: (sub: AiSubView) => void;
  uiState: UiPreviewState;
  onUiStateChange: (state: UiPreviewState) => void;
  openIncidentsCount: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSimulate: () => void;
  simState: { status: 'idle' | 'running' | 'success' | 'error'; message: string; signalId?: string };
  children: React.ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const simBusy = simState.status === 'running';

  const activeItem = NAV_ITEMS.find((n) => n.id === activeModule) ?? NAV_ITEMS[0];

  const handleSelect = (mod: NavModule) => {
    onNavigate(mod);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-[#F2DFD5] bg-white text-[#2C1421]">
      {/* Brand */}
      <div className="flex h-16 items-center justify-between border-b border-[#FDF1E8] px-5">
        <button
          type="button"
          onClick={() => handleSelect('overview')}
          className="cursor-pointer text-left"
        >
          <FalconLogo />
        </button>
        <button
          type="button"
          className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#2C1421] lg:hidden cursor-pointer"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary Nav — EXACTLY 5 items in exact required order */}
      <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Primary">
        <p className="eyebrow px-3 pb-2 text-[#94A3B8]">Platform</p>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeModule === item.id;
          return (
            <div key={item.id}>
              <button
                type="button"
                onClick={() => handleSelect(item.id)}
                className={cn(
                  'group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition-all cursor-pointer',
                  isActive
                    ? 'bg-[#FCECF0] text-[#A84A71] font-semibold'
                    : 'text-[#334155] hover:bg-[#FDF1E8] hover:text-[#2C1421]',
                )}
                aria-current={isActive ? 'page' : undefined}
              >
                {isActive && (
                  <span
                    className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-[#A84A71]"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0 transition-colors',
                    isActive ? 'text-[#A84A71]' : 'text-[#64748B] group-hover:text-[#A84A71]',
                  )}
                />
                <span className="flex-1 leading-snug">{item.label}</span>
                {item.id === 'incidents-logs' && openIncidentsCount > 0 && (
                  <span
                    className={cn(
                      'font-mono-tabular inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                      isActive
                        ? 'bg-[#A84A71] text-white'
                        : 'bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]',
                    )}
                  >
                    {openIncidentsCount}
                  </span>
                )}
              </button>

              {/* Nested sub-item under AI Investigation & Service Map (no new top-level module) */}
              {item.id === 'ai-investigation' && (
                <div className="mt-1 ml-6 space-y-0.5 border-l border-[#F2DFD5] pl-3">
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateAiSubView('impact-intelligence');
                      setMobileMenuOpen(false);
                    }}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11.5px] font-medium transition-colors cursor-pointer',
                      isActive && activeAiSubView === 'impact-intelligence'
                        ? 'bg-[#FDF1E8] text-[#A84A71] font-semibold'
                        : 'text-[#64748B] hover:bg-[#FDF1E8] hover:text-[#2C1421]',
                    )}
                  >
                    <Target className="h-3.5 w-3.5 shrink-0" />
                    <span className="leading-tight">Impact & Predictive Intelligence</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateAiSubView('investigation-workspace');
                      setMobileMenuOpen(false);
                    }}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11.5px] font-medium transition-colors cursor-pointer',
                      isActive && activeAiSubView === 'investigation-workspace'
                        ? 'bg-[#FDF1E8] text-[#A84A71] font-semibold'
                        : 'text-[#64748B] hover:bg-[#FDF1E8] hover:text-[#2C1421]',
                    )}
                  >
                    <Network className="h-3.5 w-3.5 shrink-0" />
                    <span className="leading-tight">Investigation Workspace</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Bottom Read-Only / Demo Context Card */}
      <div className="border-t border-[#FDF1E8] p-4">
        <div className="rounded-2xl border border-[#F2DFD5] bg-[#FFFBF4] p-3.5">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-[#047857]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>Read-Only Advisory Mode</span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-[#64748B]">
            Investigates and summarizes telemetry only. No automatic remediation or write actions.
          </p>
        </div>
        <div className="mt-3 flex items-center justify-between px-1 text-[10px] text-[#94A3B8]">
          <span className="font-mono-tabular">UI v0.2 · DEMO</span>
          <span className="font-mono-tabular">UTC</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FFFBF4] text-[#2C1421]">
      {/* Desktop White Architectural Sidebar */}
      <aside className="no-print hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[258px]">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-[#2C1421]/45 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-[272px] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[258px]">
        {/* Frosted Pure White Top Bar */}
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#F2DFD5] bg-white/88 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-[#F2DFD5] bg-white p-2 text-[#475569] hover:text-[#2C1421] lg:hidden cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display truncate text-[17px] font-bold text-[#2C1421]">
                {activeItem.label}
              </h1>
              <p className="hidden text-[11px] text-[#64748B] sm:block font-mono-tabular">
                Snapshot: {formatUtc(DEMO_NOW_ISO)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Simulate Random Workflow (live backend signal injector from main) */}
            <button
              type="button"
              onClick={onSimulate}
              disabled={simBusy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2C1421] px-3 py-1.5 text-[11px] font-semibold text-white shadow-[0_8px_20px_-10px_rgba(44,20,33,0.7)] transition-colors hover:bg-[#A84A71] disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
              title="Generate and ingest a random fault signal into the live backend"
            >
              {simBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              <span className="hidden xl:inline">{simBusy ? 'Simulating...' : 'Simulate Random Workflow'}</span>
              <span className="xl:hidden">{simBusy ? 'Running...' : 'Simulate'}</span>
            </button>

            {/* Preview UI State Switcher */}
            <div
              className="hidden items-center gap-0.5 rounded-full border border-[#F2DFD5] bg-[#FFFBF4] p-0.5 md:flex"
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
                      ? 'bg-[#2C1421] text-white'
                      : 'text-[#64748B] hover:text-[#2C1421]',
                  )}
                >
                  {st}
                </button>
              ))}
            </div>

            {/* Light / Dark Mode Switcher */}
            <button
              type="button"
              onClick={onToggleTheme}
              className="theme-toggle inline-flex items-center gap-1.5 rounded-lg border border-[#F2DFD5] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#2A121F] shadow-2xs hover:border-[#A84A71] hover:text-[#A84A71] transition-colors cursor-pointer"
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            >
              {theme === 'light' ? (
                <>
                  <Moon className="h-3.5 w-3.5 text-[#A84A71]" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 text-[#FEECC2]" />
                  <span className="hidden sm:inline">Light</span>
                </>
              )}
            </button>

            <span className="hidden items-center gap-1.5 rounded-lg border border-[#F2DFD5] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#334155] shadow-2xs sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
              Read-only
            </span>

            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#A84A71] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white shadow-[0_4px_12px_-4px_rgba(168,74,113,0.6)]">
              <FlaskConical className="h-3 w-3" />
              Demo Data
            </span>
          </div>
        </header>

        {/* BigPanda-style Electric Cobalt Status Ribbon */}
        <div className="no-print flex items-center justify-center gap-2 bg-[#A84A71] px-4 py-1.5 text-center text-[11.5px] font-medium text-white">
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

        {/* Page Body */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>

        {/* Animated Falcon Scenery Playground (BigPanda Panda Playground parallel) */}
        <FalconSceneryFooter />

        {/* Crisp Minimal Light Footer */}
        <footer className="no-print border-t border-[#F2DFD5] bg-white px-4 py-3.5 text-[11px] text-[#64748B] sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
            <span>
              <strong className="text-[#2C1421]">FALCON</strong> · Read-Only Incident Intelligence Platform · Simulated/demo data only (not live FedEx data).
            </span>
            <span className="font-mono-tabular">All timestamps in UTC</span>
          </div>
        </footer>
      </div>

      {/* Live Workflow Simulation Toast */}
      {simState.message && (
        <div
          className={cn(
            'fixed bottom-4 right-4 z-40 max-w-sm rounded-xl border px-4 py-3 text-xs shadow-lg backdrop-blur',
            simState.status === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2]/95 text-[#B91C1C]'
              : simState.status === 'success'
              ? 'border-[#A7F3D0] bg-[#ECFDF5]/95 text-[#047857]'
              : 'border-[#E6C7BA] bg-white/95 text-[#2C1421]',
          )}
        >
          <p className="font-semibold">
            {simBusy ? 'Simulating workflow' : simState.status === 'error' ? 'Simulation failed' : 'Workflow simulated'}
          </p>
          <p className="mt-1 break-words">{simState.message}</p>
        </div>
      )}
    </div>
  );
}
