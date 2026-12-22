import { useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { BlastRadiusAnalysis } from './components/modules/BlastRadiusAnalysis';
import { IncidentsLogs } from './components/modules/IncidentsLogs';
import { LiveMonitoring } from './components/modules/LiveMonitoring';
import { Overview } from './components/modules/Overview';
import { Reports } from './components/modules/Reports';
import { ErrorState, PageSkeleton } from './components/ui/Primitives';
import { INCIDENTS } from './data/mockData';
import type { AiSubView, NavModule, UiPreviewState } from './types/falcon';

export type ThemeMode = 'light' | 'dark';

export function App() {
  const [activeModule, setActiveModule] = useState<NavModule>('overview');
  const [activeAiSubView, setActiveAiSubView] = useState<AiSubView>('impact-intelligence');
  const [uiState, setUiState] = useState<UiPreviewState>('normal');
  const [pendingIncidentId, setPendingIncidentId] = useState<string | null>(null);
  const [pendingReportId, setPendingReportId] = useState<string | null>(null);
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
            onNavigate={handleNavigate}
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
    >
      {renderModule()}
    </Layout>
  );
}

export default App;
