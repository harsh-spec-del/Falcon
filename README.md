# FALCON — Incident Intelligence Platform (UI)

Read-only frontend UI for **FALCON (Autonomous Incident Intelligence and Root Cause Analysis Platform)**, designed to run on port `5173` and consume only the public Ingestion API (`VITE_API_BASE_URL`, default `http://localhost:8000`).

> **Note:** This initial build focuses on UI/UX design using clearly labeled **simulated/demo data**. It does not connect to live FedEx systems and includes no automated remediation or mutation controls.

## Modules

1. **Overview** — Platform health summary (dot-matrix availability mix), KPI rollup, recent incidents, compact service health summary, and event feed.
2. **Live Monitoring** — Time-range/environment/auto-refresh controls, cluster vs. node-level infrastructure telemetry charts, one unified searchable & filterable service health table with a slide-over metrics drawer, and live alerts & anomalies.
3. **Incidents & Logs** — Searchable/filterable incident queue, impact summary, compact AI Investigation Summary (clearly separating confirmed findings vs. unverified hypotheses), incident timeline, and an incident-scoped Logs & Evidence Explorer with raw redacted payload inspection and broaden-search mode.
4. **AI Investigation & Service Map** — Sidebar navigation placeholder only (owned separately by another teammate).
5. **Reports** — Searchable/filterable reports list, detailed report view separating confirmed facts, suspected causes, and unresolved evidence gaps, and print-ready **PDF Export**.

## Quick Start

```bash
cp .env.example .env
npm install
npm run dev
```

App runs at `http://localhost:5173`.

## Build & Typecheck

```bash
npm run lint
npm run build
```

## Notes

- All timestamps are displayed consistently in **UTC**.
- Use the `Normal / Loading / Error` switcher in the top header bar to preview loading skeleton and error states.
