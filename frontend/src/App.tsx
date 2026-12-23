import { useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { BlastRadiusAnalysis } from './components/modules/BlastRadiusAnalysis';
import { IncidentsLogs } from './components/modules/IncidentsLogs';
import { LiveMonitoring } from './components/modules/LiveMonitoring';
import { Overview } from './components/modules/Overview';
import { Reports } from './components/modules/Reports';
import { ErrorState, PageSkeleton } from './components/ui/Primitives';
import { API_BASE_URL } from './api/agentClient';
import { INCIDENTS } from './data/mockData';
import type { AiSubView, NavModule, UiPreviewState } from './types/falcon';

export type ThemeMode = 'light' | 'dark';

type SimState = {
  status: 'idle' | 'running' | 'success' | 'error';
  message: string;
  signalId?: string;
};

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomSignal() {
  const services = ['orders-api', 'payments-api', 'auth-service', 'checkout-worker'];
  const faultTypes = ['high_latency', 'db_pool_exhausted', 'error_spike', 'memory_leak'];
  const severities = ['MEDIUM', 'HIGH', 'CRITICAL'];
  const service = pick(services);
  const fault = pick(faultTypes);
  const severity = pick(severities);
  const now = new Date().toISOString();
  const summaries: Record<string, string> = {
    high_latency: `P95 latency spike detected on ${service}`,
    db_pool_exhausted: `Database connection pool exhaustion on ${service}`,
    error_spike: `Elevated 5xx error rate observed on ${service}`,
    memory_leak: `Sustained memory growth detected on ${service}`,
  };
  const attributes: Record<string, unknown> = {
    p95_ms: 800 + Math.floor(Math.random() * 3200),
    error_rate_pct: +(Math.random() * 12).toFixed(2),
    cpu_pct: 40 + Math.floor(Math.random() * 55),
    memory_pct: 45 + Math.floor(Math.random() * 50),
    active_connections: 20 + Math.floor(Math.random() * 180),
    region: pick(['us-east-1', 'us-west-2', 'eu-west-1']),
  };
  return {
    signal_type: fault,
    affected_service: service,
    severity,
    timestamp: now,
    summary: summaries[fault],
    source_system: 'falcon-ui-simulator',
    environment: pick(['production', 'staging', 'demo']),
    attributes,
  };
}

export function App() {
  const [activeModule, setActiveModule] = useState<NavModule>('overview');
  const [activeAiSubView, setActiveAiSubView] = useState<AiSubView>('impact-intelligence');
  const [uiState, setUiState] = useState<UiPreviewState>('normal');
  const [pendingIncidentId, setPendingIncidentId] = useState<string | null>(null);
  const [pendingReportId, setPendingReportId] = useState<string | null>(null);
  const [signalsRefreshToken, setSignalsRefreshToken] = useState(0);
  const [simState, setSimState] = useState<SimState>({ status: 'idle', message: '' });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return window.localStorage.getItem('falcon-theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem('falcon-theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'light' ? 'dark' : 'light'));

  const openIncidentsCount = INCIDENTS.filter((i) => i.status !== 'Resolved').length;

  const handleOpenIncident = (incidentId: string) => {
    setPendingIncidentId(incidentId);
    setActiveModule('incidents-logs');
    setUiState('normal');
    window.scrollTo(0, 0);
  };

  const handleOpenReport = (reportId: string) => {
    setPendingReportId(reportId);
    setActiveModule('reports');
    setUiState('normal');
    window.scrollTo(0, 0);
  };

  const handleNavigate = (mod: NavModule) => {
    setActiveModule(mod);
    if (mod === 'ai-investigation') {
      setActiveAiSubView('impact-intelligence');
    }
    window.scrollTo(0, 0);
  };

  const handleNavigateAiSubView = (sub: AiSubView) => {
    setActiveModule('ai-investigation');
    setActiveAiSubView(sub);
    window.scrollTo(0, 0);
  };

  const handleSimulate = async () => {
    if (simState.status === 'running') return;
    setSimState({ status: 'running', message: 'Simulating random workflow...' });
    try {
      const payload = randomSignal();
      const res = await fetch(`${API_BASE_URL}/api/v1/signals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error((data as { detail?: string }).detail || `HTTP ${res.status}`);
      }
      const signalId = (data as { signal_id?: string }).signal_id ?? 'created';
      setSimState({ status: 'success', message: `Signal ingested: ${signalId}`, signalId });
      setSignalsRefreshToken((n) => n + 1);
      window.setTimeout(
        () => setSimState((s) => (s.status === 'success' ? { status: 'idle', message: '' } : s)),
        4000,
      );
    } catch (e) {
      setSimState({
        status: 'error',
        message: e instanceof Error ? e.message : 'Simulation failed',
      });
      window.setTimeout(
        () => setSimState((s) => (s.status === 'error' ? { status: 'idle', message: '' } : s)),
        5000,
      );
    }
  };

  const renderModule = () => {
    if (uiState === 'loading') return <PageSkeleton />;
    if (uiState === 'error') {
      return (
        <ErrorState
          onRetry={() => setUiState('normal')}
        />
      );
    }

    switch (activeModule) {
      case 'overview':
        return (
          <Overview
            onNavigate={handleNavigate}
            onOpenIncident={handleOpenIncident}
            onOpenAiWorkspace={() => handleNavigateAiSubView('investigation-workspace')}
            refreshToken={signalsRefreshToken}
          />
        );
      case 'live-monitoring':
        return <LiveMonitoring onOpenIncident={handleOpenIncident} />;
      case 'incidents-logs':
        return (
          <IncidentsLogs
            initialIncidentId={pendingIncidentId}
            onClearInitialIncident={() => setPendingIncidentId(null)}
            onNavigate={handleNavigate}
            onOpenReport={handleOpenReport}
          />
        );
      case 'ai-investigation':
        return (
          <BlastRadiusAnalysis
            activeSubView={activeAiSubView}
            onSubViewChange={setActiveAiSubView}
          />
        );
      case 'reports':
        return (
          <Reports
            initialReportId={pendingReportId}
            onClearInitialReport={() => setPendingReportId(null)}
            onOpenIncident={handleOpenIncident}
          />
        );
    }
  };

  return (
    <Layout
      activeModule={activeModule}
      activeAiSubView={activeAiSubView}
      onNavigate={handleNavigate}
      onNavigateAiSubView={handleNavigateAiSubView}
      uiState={uiState}
      onUiStateChange={setUiState}
      openIncidentsCount={openIncidentsCount}
      theme={theme}
      onToggleTheme={toggleTheme}
      onSimulate={handleSimulate}
      simState={simState}
    >
      {renderModule()}
    </Layout>
  );
}

export default App;
