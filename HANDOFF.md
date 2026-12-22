# FALCON UI/UX — Project Handoff

> **Last updated:** 2026-12-22 (UTC+05:30)  
> **Scope:** Frontend UI/UX only (Developer A — Read-Only Incident Intelligence Platform for the FedEx SMART Center Hackathon).  
> **Active Git repo:** `C:\Users\NASHITHA M S\Downloads\Projects\Falcon` (`https://github.com/harsh-spec-del/Falcon.git`)  
> **Working preview copy:** `C:\Users\NASHITHA M S\.gemini\antigravity\scratch\falcon-ui` (identical source files; dev server runs here on port `5173`)  
> **Core rule:** FALCON is **read-only**. It monitors, visualizes, and summarizes evidence. No automatic remediation, service restart, or production mutation controls exist.

---

## 1. Git & Branch Status

| Ref | Commit | Summary |
|---|---|---|
| `origin/Nashi_UI` | `44f81b7` | **Latest UI/UX** — Trial Palette 2, Light/Dark mode toggle, neon highlights, and unified morphing layers canvas |
| Local `main` (`Falcon/`) | `44f81b7` | Matches `origin/Nashi_UI` (`diverged` from empty `origin/main` `73d3bd0`; clean code tree plus local `HANDOFF.md` / `README.md`) |
| `origin/main` | `73d3bd0` | Cleaned — initial UI files removed via cleanup commit (0 files on `main`); original UI preserved in history (`ffc5e98`) and superseded on `Nashi_UI` |
| `origin/Harshzz_Agent_Sys` | `9c51568` | Teammate's Agent Service branch (updated remotely from `1845fa7`) |
| `origin/Ruth_Ingestion` | `595d7c7` | Teammate's Ingestion API branch (force-updated remotely from `fad981d`) |

> **Important:** `origin/main` (`73d3bd0`) is intentionally empty while `origin/Nashi_UI` (`44f81b7`) holds the complete latest UI/UX. **Merge note:** When merging `Nashi_UI` into `main` later, remember `73d3bd0` deleted the base files (`ffc5e98`), so either revert `73d3bd0` before merging or resolve to keep `Nashi_UI`'s tree (otherwise unchanged files like `package.json` and `vite.config.ts` could be dropped by a 3-way merge).

### Commits on `Nashi_UI` ahead of `main`
1. `d24c123` — *Add animated 3D World globe tab to Overview*
2. `44f81b7` — *Apply Trial 2 palette, dark mode toggle, neon highlights, and unified morphing layers canvas*

---

## 2. Architecture & Tech Stack

### Platform Context (per `TEAM_CONTEXT.md`)
- **UI (React + Vite)** — port `5173` (this repo). Must communicate **only** with the public Ingestion API (`VITE_API_BASE_URL`, default `http://localhost:8000`).
- **Ingestion API (FastAPI, Developer C)** — port `8000` (separate branch: `Ruth_Ingestion`).
- **Agent Service (FastAPI, Developer B)** — port `8001`, internal only (separate branch: `Harshzz_Agent_Sys`).

### Frontend Stack & Dependencies (`package.json`)
- **Framework:** React `^18.3.1`, React DOM `^18.3.1`, TypeScript `^5.6.3` (`strict: true`)
- **Build tool:** Vite `^6.0.7` + `@vitejs/plugin-react` `^4.3.4`
- **Styling:** Tailwind CSS `^4.0.0` via `@tailwindcss/vite` `^4.0.0` + custom CSS variables/overrides in `src/index.css`
- **Charts:** Recharts `^2.15.0`
- **Icons:** `lucide-react` `^0.469.0`
- **Fonts:** `Inter`, `Plus Jakarta Sans`, `JetBrains Mono` (loaded from Google Fonts in `index.html`)
- **Deployment config:** `render.yaml` (Render Static Site blueprint with SPA rewrite `/* → /index.html`)

### Project File Structure
```text
Falcon/
├── .env.example                           # VITE_API_BASE_URL, VITE_DEMO_MODE
├── .gitignore                             # Excludes node_modules, dist, .env*, *.log, *.tsbuildinfo
├── HANDOFF.md                             # This handoff document
├── README.md                              # Setup, modules, and build guide
├── index.html                             # Entry HTML + Google Fonts
├── package.json / package-lock.json
├── render.yaml                            # Render Static Site Blueprint
├── tsconfig.json
├── vite.config.ts                         # Dev server on port 5173, host: true
└── src/
    ├── main.tsx                           # React root mount
    ├── App.tsx                            # Module routing state, UI preview state, theme persistence
    ├── index.css                          # Design tokens, animations, print CSS, dark-mode overrides
    ├── components/
    │   ├── Layout.tsx                     # Light/Dark sidebar shell, sticky header, cobalt/berry ribbon, footer
    │   ├── modules/
    │   │   ├── Overview.tsx               # Hero, morphing layers card, KPI banner, dot matrix, category flow, incidents, feed
    │   │   ├── LiveMonitoring.tsx         # Controls, 4 Recharts infra charts, cluster/node toggle, unified service table, drawer, alerts
    │   │   ├── IncidentsLogs.tsx          # KPI strip, searchable/sortable queue, detail workspace, AI summary, timeline, logs explorer
    │   │   ├── AIPlaceholder.tsx          # Navigation placeholder ONLY (owned by another teammate)
    │   │   └── Reports.tsx                # Outcome rollup, reports list, detailed report view, print PDF export
    │   └── ui/
    │       ├── Primitives.tsx             # Eyebrow, KpiCard, badges, CircularDotMatrix, HealthDotMatrix, Empty/Error/Skeleton
    │       ├── PlatformLayersCard.tsx     # Card shell, top stats bar, tab switcher, LAYERS panel & detail readout
    │       ├── UnifiedLayersCanvas.tsx    # Single 60fps morphing canvas (World / Strata / Health / Signals)
    │       └── FalconSceneryFooter.tsx    # Interactive SVG + rAF soaring falcon alpine/sunset scenery footer
    ├── data/
    │   └── mockData.ts                    # Deterministic synthetic demo telemetry, services, alerts, incidents, logs, reports
    ├── types/
    │   └── falcon.ts                      # TypeScript interfaces & enums
    └── utils/
        └── format.ts                      # cn(), UTC formatting, relative time from DEMO_NOW_ISO, severity rank
```

> **Note:** The scratch copy at `.gemini/antigravity/scratch/falcon-ui/src/components/ui/` still contains an unused superseded file `WorldGlobeCanvas.tsx`. It is already **deleted** from the Git repo (`Downloads\Projects\Falcon`).

---

## 3. Implemented Features & Interactive Mechanics

### Sidebar Navigation (Exact 5 Required Modules, In Order)
No `Audit & Security` or `Settings` modules exist, per scope rules:
1. **Overview**
2. **Live Monitoring**
3. **Incidents & Logs** (shows live open/investigating count badge)
4. **AI Investigation & Service Map** (`Soon` pill — **placeholder only**, internal UI intentionally not built)
5. **Reports**

### Module Breakdown
- **Overview** (`src/components/modules/Overview.tsx`)
  - Soft-washed centered hero (`Infrastructure on clear sight.`) with quick CTAs.
  - **Unified Morphing Telemetry Visualization Card** (`PlatformLayersCard.tsx` + `UnifiedLayersCanvas.tsx`).
  - Hairline-divided berry-gradient snapshot banner (`12 | 9 | 3 | 4`).
  - Slim dark `Health Posture` card paired with **4× 10×10 `CircularDotMatrix`** charts (`Healthy`, `Degraded`, `Unavailable`, `Anomaly Share`).
  - Architecture-style 4 colored-top category cards (`Application`, `Database`, `Pipeline`, `Infrastructure`) with vertical stems & ringed dots connecting into a gradient centerpiece card.
  - Scannable `Recent Incidents` table (no horizontal scrollbar at `1440×900`) and clickable `Recent Activity` feed.
- **Live Monitoring** (`src/components/modules/LiveMonitoring.tsx`)
  - Controls bar: Time range (`15m`, `1h`, `6h`, `24h`), Environment filter (`all`, `production`, `staging`, `demo`), Auto-refresh toggle (`30s`), manual Refresh, and UTC timestamp.
  - 4 KPI cards (`Total Services`, `Healthy Services`, `Active Alerts`, `Anomalies Detected`).
  - 4 Recharts `AreaChart` panels (`CPU`, `Memory`, `Network Throughput`, `Disk`) with **Cluster View / Node Breakdown** toggle.
  - **One unified, searchable, filterable Service Health table** across all 4 categories with type-specific metrics (Latency/RPS/Error Rate, Active Conns/Pool Util/Query Latency, Lag/Backlog/Failed, CPU/Memory/Availability).
  - Slide-over **Service Detail Drawer** with 3 mini Recharts trend charts, related alerts, and related incidents.
  - **Live Alerts & Anomalies** table linking directly to related incidents.
- **Incidents & Logs** (`src/components/modules/IncidentsLogs.tsx`)
  - 4 clickable KPI cards (clicking filters the queue by status).
  - Searchable, filterable (Severity, Status, Time Range), sortable (`Newest` / `Severity`) Incident Queue.
  - **Dark-mode selected card highlight:** keeps dark velvet surface (`#281320`) with glowing neon rose-pink border & left bar (`#FF6B9D`) so text stays sharp.
  - Detailed workspace: Incident Information, Impact Summary, **compact AI Investigation Summary** (clearly separating confirmed findings vs. unverified hypotheses, with link to the AI Investigation & Service Map placeholder), chronological UTC Timeline, and **Logs & Evidence Explorer** (incident-scoped by default, keyword/level/service/range filters, expandable raw redacted JSON payloads, `Broaden Search` toggle).
- **AI Investigation & Service Map** (`src/components/modules/AIPlaceholder.tsx`)
  - Clean placeholder card only; integration slot reserved for teammate.
- **Reports** (`src/components/modules/Reports.tsx`)
  - Outcome rollup cards (`Root Cause Identified`, `Inconclusive`, `Insufficient Evidence`) with click-to-filter.
  - Searchable/filterable Reports table with `Open` and `PDF` actions.
  - Report detail view separating **Confirmed Facts**, **Suspected Causes (Unverified)**, and **Unresolved Questions / Gaps**, plus Investigation Steps, Root Cause Assessment, Affected Components, Supporting Evidence table, Alternative Hypotheses, and usage note.
  - Print-ready **PDF Export** via `window.print()` + `@media print` rules.

### Interactive Visual Mechanics
- **Unified 60fps Morphing Canvas (`src/components/ui/UnifiedLayersCanvas.tsx`)**
  - Single persistently mounted `<canvas>` (so switching tabs never unmounts or jumps).
  - ~390 seeded particles + 6 anchor nodes + 42 twinkling stars smoothly interpolate positions and cross-fade geometry across modes:
    - **`World`:** Rotating 3D sphere, drag-to-rotate with inertial spin, tilted dashed orbital ellipse, gradient rim (`#2FFFD5 → #FFE8C2 → #E599FF`), great-circle arcs with traveling white-hot comet pulses, depth-sorted neon-bordered white pills, click-to-select nodes.
    - **`Strata` & `Health`:** 6 glowing neon isometric diamond planes with inner lattice lines, breathing motion, shockwave ripple on switch, white zig-zag trace with continuous traveling light pulse, left/right neon-bordered pills.
    - **`Signals`:** 6 sweeping curved timeline flow ribbons (`T-24h` → `NOW`) with continuously flowing particles and diagonal connecting trace.
  - **Cohesive warm-neon layer palette:** `#2FFFD5` (mint-teal), `#FF5E8E` (coral-rose), `#FF9E64` (peach), **`#FFE8C2` (bright luminous beige, replacing blue)**, `#FFD43B` (solar gold), `#E599FF` (orchid-lavender).
  - **Important stability guards already in place:** `dt = Math.max(0, Math.min(0.05, ...))` and modulo wrapping `(((...) % 1) + 1) % 1` + `Math.max(1, radius)` to prevent `CanvasRenderingContext2D.arc()` negative-radius `IndexSizeError`.
- **Interactive Falcon Scenery Footer (`src/components/ui/FalconSceneryFooter.tsx`)**
  - SVG + `requestAnimationFrame` mountain scenery with drifting clouds, sky motes, reflective pond, `FALCON WATCH · Read-only` lookout cabin with pulsing beacon flag, and a geometric soaring falcon flapping along a sweeping arc with cobalt/berry wind trail and dynamic ground shadow.
  - Hovering subtly guides the falcon toward the cursor; **clicking the sky triggers a 2.6s soar boost** (`Boost ×N`).
  - Adapts to twilight night scenery in Dark mode.
- **Theme System (Trial Palette 2 + Dark Mode)**
  - **Light mode (default):** Buttercream `#FEECC2`, Peach `#FBC3A2`, Coral Rose `#EE999E`, Berry Mauve `#A84A71`, soft cream canvas `#FFFBF4`, hairline borders `#F2DFD5`.
  - **Dark mode:** Velvet Berry-Plum Night (`[data-theme="dark"]`, `#160B12` base, `#23111C` cards), toggled via the `Dark / Light` header button and persisted in `localStorage` under key `falcon-theme`.
- **UI Preview State Switcher** in top header (`Normal / Loading / Error`): previews `PageSkeleton` and `ErrorState` with retry on any module.

---

## 4. Current Progress & Verification State

- **Completed:** Full UI/UX prototype for all 4 owned modules + 1 placeholder, responsive desktop layout, UTC timestamp formatting, demo-data badges, Light/Dark mode toggle, Trial Palette 2 theme, unified 60fps morphing canvas (`World | Strata | Health | Signals`), interactive Falcon scenery footer, Render blueprint (`render.yaml`), and `Nashi_UI` push (`44f81b7`).
- **Files modified during this handoff:** `HANDOFF.md` (new) and `README.md` (updated). **Zero application source files modified.**
- **Existing build:** Verified via `npm run build` (`tsc -b && vite build`) — see handoff summary for latest verification output.
- **Dev server:** Running in the scratch copy at `http://localhost:5173/` (if restarting after switching accounts, run `npm run dev` inside `C:\Users\NASHITHA M S\Downloads\Projects\Falcon`).

---

## 5. Known Issues, Unfinished Tasks & Technical Debt

1. **Unfinished — Live Backend Integration:** All data comes from `src/data/mockData.ts`. Connecting to the Ingestion API (`VITE_API_BASE_URL=http://localhost:8000`) is pending Developer C's API deployment/readiness.
2. **Unfinished — Contract Mapping:** `src/types/falcon.ts` uses `camelCase` demo models, while `TEAM_CONTEXT.md` defines `snake_case` JSON payloads and status enums (`RECEIVED`, `VALIDATING`, `QUEUED`, `INVESTIGATING`, `NEEDS_MORE_EVIDENCE`, `DIAGNOSED`, `FAILED`, `APPROVAL_READY`, `AWAITING_HUMAN_REVIEW`, `APPROVED`, `REJECTED`). Add a typed API client + mapper in `src/api/`.
3. **Unfinished — Approval Gate & Signal Submission Flows:** Per `TEAM_CONTEXT.md`, live integration will also need sample signal submission (`POST /api/v1/signals`), status polling (`GET /api/v1/incidents/{id}/status`), and human decision recording (`APPROVE`, `REJECT`, `REQUEST_MORE_EVIDENCE` — decision only, never executes remediation).
4. **Unfinished — Teammate Module:** `src/components/modules/AIPlaceholder.tsx` needs to be replaced/mounted once the teammate completes **AI Investigation & Service Map**.
5. **Unfinished — PR / Merge & Deployment:**
   - `origin/Nashi_UI` (`44f81b7`) has **not** been merged into `origin/main` (`ffc5e98`).
   - Render deployment is **parked for later**. Because `harsh-spec-del/Falcon` is a collaborator repo, it won't appear in another account's Render Blueprint list — deploy via **Public Git URL** (`https://github.com/harsh-spec-del/Falcon.git`), fork to your own account, or have `harsh-spec-del` apply `render.yaml`.
6. **Tech Debt — Dark Mode CSS:** Dark mode uses `[data-theme="dark"]` utility overrides with `!important` in `src/index.css`. Works cleanly across tested views, but migrating to native semantic CSS custom properties will make future styling simpler and safer.
7. **Tech Debt — Bundle Size Warning:** Vite reports single JS bundle `~750 kB` minified (`~208 kB` gzip) largely due to Recharts. Consider `manualChunks` in `vite.config.ts` or `React.lazy()` per module.
8. **Minor Warnings / Notes:**
   - `recharts@^2.15.0` logs a deprecation warning on `npm install` (v2.x → v3.x migration available).
   - Extreme viewport resize after initial load was once noted to briefly blank canvas until reload; `ResizeObserver` handles normal resizes.
   - `HANDOFF.md` and updated `README.md` are saved locally on disk and **not yet committed/pushed** to `Nashi_UI`.
   - Scratch folder still has orphaned unused `WorldGlobeCanvas.tsx` (not present in Git repo).

---

## 6. Exact Next Task When Resuming

1. Confirm whether to **commit & push** `HANDOFF.md` and updated `README.md` to `Nashi_UI` (and decide whether to open a PR merging `Nashi_UI` → `main`).
2. When teammate APIs are ready, fetch/coordinate with `origin/Ruth_Ingestion` (`595d7c7`) and `origin/Harshzz_Agent_Sys` (`9c51568`), then build `src/api/` targeting `VITE_API_BASE_URL` (`http://localhost:8000`) with a mock-mode fallback (`VITE_DEMO_MODE=true`).
3. If continuing UI polish before integration, consider replacing the `!important` dark-mode CSS overrides with semantic CSS variables and lazy-loading Recharts/modules to clear the 500 kB chunk warning.
4. When ready for a shareable link, deploy `Nashi_UI` or `main` on Render using `render.yaml`.

---

## 7. Quick Start (After Switching Accounts)

```powershell
cd "C:\Users\NASHITHA M S\Downloads\Projects\Falcon"
npm install      # node_modules is already installed locally
npm run dev      # http://localhost:5173
npm run lint     # tsc --noEmit
npm run build    # tsc -b && vite build
```

> **Tip:** Open `C:\Users\NASHITHA M S\Downloads\Projects\Falcon` as the active workspace in your next session so edits, Git commits, and the dev server all run from the same directory.
