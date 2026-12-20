# FALCON — Incident Intelligence Platform (UI)

Read-only frontend UI for **FALCON (Autonomous Incident Intelligence and Root Cause Analysis Platform)**, designed to run on port `5173` and consume only the public Ingestion API (`VITE_API_BASE_URL`, default `http://localhost:8000`).

> **Note:** This initial build combines UI/UX design using clearly labeled **simulated/demo data** for most modules with a real, read-only integration for **AI Investigation & Service Map** (Team B's Agent Intelligence Layer via a temporary FastAPI adapter). It does not connect to live FedEx systems and includes no automated remediation or mutation controls.

## Modules

1. **Overview** — Platform health summary (dot-matrix availability mix), KPI rollup, recent incidents, compact service health summary, and event feed.
2. **Live Monitoring** — Time-range/environment/auto-refresh controls, cluster vs. node-level infrastructure telemetry charts, one unified searchable & filterable service health table with a slide-over metrics drawer, and live alerts & anomalies.
3. **Incidents & Logs** — Searchable/filterable incident queue, impact summary, compact AI Investigation Summary (clearly separating confirmed findings vs. unverified hypotheses), incident timeline, and an incident-scoped Logs & Evidence Explorer with raw redacted payload inspection and broaden-search mode.
4. **AI Investigation & Service Map** — Real investigation workspace backed by Team B's `InvestigationOrchestrator` through the temporary read-only FastAPI adapter (`falcon_api`). Supports a one-click development-fixture demo and a custom normalized-signal form, shows the returned status (`COMPLETED`, `EARLY_EXIT`, `PARTIAL`, `FAILED`, `CANCELLED`) plus distinct `NETWORK ERROR`, `VALIDATION ERROR`, and `TIMEOUT` states, and renders Overview, Hypotheses, Evidence, Root Cause Analysis, Causal Chain (graph from returned steps only), Recommendations (advisory only — requires human approval), Evidence Gaps, the exact Markdown Investigation Report with `.md` download, and a collapsed-by-default **Audit and Trace** panel. **Always calls the API — it never falls back to mock data.**
5. **Reports** — Searchable/filterable reports list, detailed report view separating confirmed facts, suspected causes, and unresolved evidence gaps, and print-ready **PDF Export** (unchanged; independent of the AI Investigation report tab).

## Quick Start

```powershell
Copy-Item .env.example .env
npm install
npm run dev
```

App runs at `http://localhost:5173`.

The **AI Investigation & Service Map** module also requires the backend adapter. From the backend root (`FALCON agents\FALCON` in the workspace, or `backend\` in the integrated ZIP):

```powershell
python -m uvicorn falcon_api.app:app --host 127.0.0.1 --port 8000
```

Or use the top-level `run_dev.ps1` to start both servers.

## Environment Variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:8000` | Base URL of the temporary FastAPI adapter / future Team C API. Used by AI Investigation. |
| `VITE_DEMO_MODE` | `true` | Kept for other modules' demo previews. **Ignored by AI Investigation**, which always calls the real API. |
| `VITE_INVESTIGATION_TIMEOUT_MS` | `195000` | Client-side abort timeout for synchronous investigation requests. Keep above backend `INVESTIGATION_TIMEOUT_SECONDS` (default 180s). |

Never put backend LLM keys (for example `LLM_API_KEY`) in frontend env files; provider configuration lives only in the backend `.env`.

## Build & Typecheck

```powershell
npm run lint
npm run build
```

## Notes

- All timestamps are displayed consistently in **UTC**.
- Use the `Normal / Loading / Error` switcher in the top header bar to preview loading skeleton and error states.
- In AI Investigation, development fixture mode is always labeled:
  `DEVELOPMENT FIXTURE MODE — Live Team C evidence integration is not connected.`
- See the top-level `INTEGRATION.md` (or Team B `falcon_api/README.md`) for the adapter contract, held-out scenario exclusion, Groq configuration, and remaining Team C dependencies.
