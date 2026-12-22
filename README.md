# FALCON — Incident Intelligence Platform (UI)

Read-only frontend UI for **FALCON (Autonomous Incident Intelligence and Root Cause Analysis Platform)**, designed to run on port `5173` and consume only the public Ingestion API (`VITE_API_BASE_URL`, default `http://localhost:8000`).

> **Note:** This build focuses on UI/UX design using clearly labeled **simulated/demo data**. It does not connect to live FedEx systems and includes no automated remediation or mutation controls. See [HANDOFF.md](./HANDOFF.md) for full architecture notes, branch status, and next steps.

## Modules

1. **Overview** — Centered hero, unified 60fps morphing telemetry canvas (`World` rotating 3D globe ↔ `Strata` & `Health` neon isometric diamond stacks ↔ `Signals` curved timeline flow ribbons), KPI snapshot banner, 4× 10×10 circular dot-matrix availability mix, connected category summary cards, recent incidents table, and event feed.
2. **Live Monitoring** — Time-range (`15m`, `1h`, `6h`, `24h`), environment, and auto-refresh controls; cluster vs. node-level Recharts telemetry charts; one unified searchable & filterable service health table with a slide-over metrics drawer; and live alerts & anomalies.
3. **Incidents & Logs** — Searchable/filterable/sortable incident queue (with neon border selection highlight in Dark mode), impact summary, compact AI Investigation Summary (clearly separating confirmed findings vs. unverified hypotheses), chronological UTC timeline, and an incident-scoped Logs & Evidence Explorer with raw redacted JSON inspection and broaden-search mode.
4. **AI Investigation & Service Map** — Sidebar navigation placeholder only (owned separately by another teammate).
5. **Reports** — Searchable/filterable reports list, detailed report view separating confirmed facts, suspected causes, and unresolved evidence gaps, and print-ready **PDF Export**.

## Key UI Features

- **Trial Palette 2 + Light / Dark Mode:** Buttercream, peach, coral-rose, and berry-mauve light theme paired with a velvet berry-plum dark theme (persisted in `localStorage` as `falcon-theme`).
- **Interactive Falcon Scenery Footer:** Animated SVG mountain scenery with a soaring falcon that responds to cursor movement and triggers a soar boost on click (adapts to twilight night in Dark mode).
- **Preview States:** Use the `Normal / Loading / Error` switcher in the top header bar to preview loading skeleton and error states on any module.
- **Consistent UTC Timestamps:** All timestamps across tables, timelines, logs, and reports use UTC formatting.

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

## Deployment (Render)

A `render.yaml` Static Site blueprint is included (builds with `npm ci && npm run build`, publishes `./dist`, and configures SPA rewrite `/* → /index.html`). When the backend Ingestion API is deployed, update `VITE_API_BASE_URL` in Render's environment variables.
