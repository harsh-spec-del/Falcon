import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, Database, Play, RefreshCw, Siren } from "lucide-react";
import { formatRelativeFromDemoNow } from "../../utils/format";
import { INCIDENTS } from "../../data/mockData";
import { API_BASE_URL } from "../../api/agentClient";
import type { NavModule } from "../../types/falcon";

export function Overview({
  onNavigate,
  onOpenIncident,
  refreshToken,
}: {
  onNavigate: (mod: NavModule) => void;
  onOpenIncident: (incidentId: string) => void;
  refreshToken?: number;
}) {
  const [signals, setSignals] = useState<any[]>([]);
  const [signalsLoading, setSignalsLoading] = useState(true);
  const [signalsError, setSignalsError] = useState<string | null>(null);

  const loadSignals = useCallback(async () => {
    setSignalsLoading(true);
    setSignalsError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/signals?limit=10`, {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as any[];
      setSignals(Array.isArray(data) ? data : []);
    } catch (e) {
      setSignalsError(e instanceof Error ? e.message : "Failed to load signals");
      setSignals([]);
    } finally {
      setSignalsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSignals();
    const interval = setInterval(loadSignals, 8000);
    return () => clearInterval(interval);
  }, [loadSignals, refreshToken]);

  const totalServices = 4;
  const healthyCount = 2;
  const degradedCount = 1;
  const unavailableCount = 1;

  const activeIncidents = INCIDENTS.filter((i) => i.status !== "Resolved").length;
  const anomaliesDetected = 0;

  const healthyPct = Math.round((healthyCount / totalServices) * 100);
  const degradedPct = Math.round((degradedCount / totalServices) * 100);
  const unavailablePct = Math.round((unavailableCount / totalServices) * 100);
  const anomalyPct = 0;

  const recentIncidents = INCIDENTS.slice(0, 5);

  return (
    <div className="space-y-7">
      <section className="light-hero-wash rounded-3xl border border-[#E5E9F2] px-6 py-10 text-center sm:px-10 sm:py-12">
        <p className="eyebrow">Read-Only Incident Intelligence - Demo Environment</p>
        <h2 className="font-display mx-auto mt-3 max-w-2xl text-3xl font-extrabold tracking-tight text-[#0D121F] sm:text-[42px] sm:leading-[1.08]">
          Infrastructure on <span className="text-[#0038FF]">clear sight.</span>
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#4B5563] sm:text-[15px]">
          {healthyCount} of {totalServices} demo services healthy. Ingest simulator signals, then run an AI investigation from live PostgreSQL data.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate("ai-investigation")}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0038FF] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_8px_20px_-8px_rgba(0,56,255,0.75)] hover:bg-[#002ED6] transition-colors cursor-pointer"
          >
            <Siren className="h-3.5 w-3.5" />
            Open AI Investigation
          </button>
          <button
            type="button"
            onClick={() => onNavigate("incidents-logs")}
            className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-5 py-2.5 text-xs font-semibold text-[#0D121F] shadow-2xs hover:border-[#0038FF] hover:text-[#0038FF] transition-colors cursor-pointer"
          >
            View Demo Incidents ({activeIncidents})
          </button>
        </div>
      </section>

      <section className="card-surface overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] px-5 py-4 sm:px-6">
          <div>
            <p className="eyebrow">Live Ingested Signals (PostgreSQL)</p>
            <h3 className="font-display mt-1 text-lg font-bold text-[#0D121F]">Simulator signals visible to the platform</h3>
            <p className="mt-1 text-xs text-[#64748B]">
              This panel reads real rows from <span className="font-mono-tabular">/api/v1/signals</span>. Use the simulator to inject new signals, then run an investigation.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 text-[10px] font-bold text-[#047857]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#10B981]" />
              {signals.length} signal{signals.length === 1 ? "" : "s"}
            </span>
            <button
              type="button"
              onClick={() => loadSignals()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#334155] hover:border-[#0038FF] hover:text-[#0038FF] cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${signalsLoading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        {signalsError && (
          <div className="border-b border-[#FECACA] bg-[#FEF2F2] px-5 py-3 text-xs text-[#B91C1C]">
            Failed to load signals from backend: {signalsError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-0 lg:grid-cols-12">
          <div className="border-b border-[#E2E8F0] p-5 lg:col-span-4 lg:border-b-0 lg:border-r">
            <div className="rounded-xl border border-[#DDE5F5] bg-[#FAFCFF] p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">Latest ingested signal</p>
              {signals.length > 0 ? (
                <>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-[#047857]">{signals[0]?.severity}</span>
                    <span className="font-mono-tabular text-[11px] text-[#64748B]">{signals[0]?.signal_id}</span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-[#0D121F]">{signals[0]?.signal_type}</p>
                  <p className="mt-1 text-xs text-[#475569]">{signals[0]?.summary || "No summary provided."}</p>
                  <dl className="mt-3 space-y-1.5 text-[11px]">
                    <div className="flex justify-between gap-3">
                      <dt className="text-[#64748B]">Service</dt>
                      <dd className="font-mono-tabular font-semibold text-[#0D121F]">{signals[0]?.affected_service}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-[#64748B]">Source</dt>
                      <dd className="font-mono-tabular text-[#0D121F]">{signals[0]?.source_system}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-[#64748B]">Environment</dt>
                      <dd className="font-mono-tabular text-[#0D121F]">{signals[0]?.environment}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-[#64748B]">Timestamp</dt>
                      <dd className="font-mono-tabular text-[#0D121F]">{signals[0]?.timestamp}</dd>
                    </div>
                  </dl>
                  <button
                    type="button"
                    onClick={() => onNavigate("ai-investigation")}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0A0F24] px-3 py-2 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    <Siren className="h-3.5 w-3.5" />
                    Investigate in AI module
                  </button>
                </>
              ) : (
                <div className="mt-3 rounded-lg border border-dashed border-[#CBD5E1] bg-white p-4 text-xs text-[#64748B]">
                  {signalsLoading ? "Loading signals..." : "No signals ingested yet. Use the Simulate Random Workflow button above or the simulator (port 8001)."}
                </div>
              )}
            </div>
          </div>

          <div className="p-5 lg:col-span-8">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                    <th className="px-2 py-2">Severity</th>
                    <th className="px-2 py-2">Signal</th>
                    <th className="px-2 py-2">Service</th>
                    <th className="px-2 py-2">Source</th>
                    <th className="px-2 py-2">Timestamp (UTC)</th>
                    <th className="px-2 py-2">ID</th>
                  </tr>
                </thead>
                <tbody>
                  {signals.map((s) => (
                    <tr key={s.signal_id} className="border-b border-[#EDF2F7] text-xs text-[#334155] last:border-0">
                      <td className="px-2 py-2.5"><span className="text-[#047857] font-medium">{s.severity}</span></td>
                      <td className="px-2 py-2.5">
                        <div className="font-semibold text-[#0D121F]">{s.signal_type}</div>
                        <div className="mt-0.5 max-w-[320px] truncate text-[11px] text-[#64748B]">{s.summary || "-"}</div>
                      </td>
                      <td className="px-2 py-2.5 font-mono-tabular text-[11px]">{s.affected_service}</td>
                      <td className="px-2 py-2.5 font-mono-tabular text-[11px]">{s.source_system}</td>
                      <td className="px-2 py-2.5 font-mono-tabular text-[11px] text-[#475569]">{s.timestamp}</td>
                      <td className="px-2 py-2.5 font-mono-tabular text-[11px] text-[#0038FF]">{s.signal_id}</td>
                    </tr>
                  ))}
                  {!signalsLoading && signals.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-2 py-8 text-center text-xs text-[#64748B]">
                        No ingested signals found. Click <span className="font-semibold">Simulate Random Workflow</span> in the header or inject one from <span className="font-mono-tabular">http://localhost:8001</span>.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="card-surface p-5 xl:col-span-7">
          <p className="eyebrow">Demo Context (Static)</p>
          <h3 className="font-display mt-1 text-base font-bold text-[#0D121F]">Sample incident records (UI showcase)</h3>
          <p className="mt-1 text-xs text-[#64748B]">These cards are static demo data. Real ingested signals appear in the panel above.</p>
          <div className="mt-4 space-y-2.5">
            {recentIncidents.map((inc) => (
              <button
                key={inc.id}
                type="button"
                onClick={() => onOpenIncident(inc.id)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#E8EDF5] bg-[#FAFBFD] px-3.5 py-3 text-left hover:border-[#C7D7FE] hover:bg-white cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-[11px] font-semibold text-[#0038FF]">{inc.id}</span>
                    <span className="truncate text-xs font-semibold text-[#0D121F]">{inc.title}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#64748B]">{inc.affectedService} • {formatRelativeFromDemoNow(inc.detectedAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span></span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="card-surface p-5 xl:col-span-5">
          <p className="eyebrow">Platform Snapshot</p>
          <h3 className="font-display mt-1 text-base font-bold text-[#0D121F]">Environment summary</h3>
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] p-3">
              <p className="text-[#64748B]">Healthy services</p>
              <p className="mt-1 text-lg font-bold text-[#047857]">{healthyPct}%</p>
              <p className="text-[11px] text-[#64748B]">{healthyCount}/{totalServices} healthy</p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] p-3">
              <p className="text-[#64748B]">Degraded / unavailable</p>
              <p className="mt-1 text-lg font-bold text-[#B45309]">{degradedPct + unavailablePct}%</p>
              <p className="text-[11px] text-[#64748B]">{degradedCount} degraded, {unavailableCount} unavailable</p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] p-3">
              <p className="text-[#64748B]">Anomaly alerts (demo)</p>
              <p className="mt-1 text-lg font-bold text-[#0038FF]">{anomalyPct}%</p>
              <p className="text-[11px] text-[#64748B]">{anomaliesDetected} of {4} alerts</p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] p-3">
              <p className="text-[#64748B]">Ingested signals (real)</p>
              <p className="mt-1 text-lg font-bold text-[#0D121F]">{signals.length}</p>
              <p className="text-[11px] text-[#64748B]">from PostgreSQL via API</p>
            </div>
          </div>
          <div className="mt-4 space-y-2 text-[11px] text-[#475569]">
            <div className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />Backend health and DB connection are live.</div>
            <div className="flex items-center gap-2"><Database className="h-3.5 w-3.5 text-[#0038FF]" />Signals persist in PostgreSQL.</div>
            <div className="flex items-center gap-2"><Play className="h-3.5 w-3.5 text-[#0038FF]" />Simulator can inject new signals on demand.</div>
            <div className="flex items-center gap-2"><Clock className="h-3.5 w-3.5 text-[#64748B]" />AI investigations use real ingested signal rows.</div>
          </div>
        </div>
      </section>
    </div>
  );
}