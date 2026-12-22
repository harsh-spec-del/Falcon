# FALCON

Autonomous Incident Intelligence & Root-Cause Analysis platform (demo stack).

This repository runs a complete 4-service Docker Compose setup:
- **PostgreSQL**: persistent storage for ingested signals and investigation results
- **Backend (FastAPI)**: signal ingestion + investigation orchestration API
- **Frontend (React/Vite)**: operations UI (shows real ingested signals + AI investigation workflow)
- **Simulator (FastAPI)**: control panel to inject fault signals into the backend

## One-Command Startup (Judge Flow)

From the repository root:

```bash
docker compose up --build
```

That is the only command needed. On startup the backend automatically waits for PostgreSQL and runs:

```bash
alembic upgrade head
```

before launching the API server (no manual migration commands required).

## Service URLs

- Frontend UI: http://localhost:5173
- Backend API (Swagger): http://localhost:8000/docs
- Backend health: http://localhost:8000/health
- Simulator control panel: http://localhost:8001
- PostgreSQL: `localhost:5432` (service name in Docker network: `postgres`)

### Default DB credentials (Docker Compose defaults)
- DB: `falcon`
- User: `falcon`
- Password: `falcon_dev_password`

You can override via environment variables: `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `LLM_PROVIDER`.

## End-to-End Demo Flow (Recommended)

1. **Start the stack**
   ```bash
   docker compose up --build
   ```

2. **Open the simulator**: http://localhost:8001  
   - Click **Inject Fault & Send to FALCON**.
   - The simulator POSTs a signal to the backend (`POST /api/v1/signals`).

3. **Open the frontend**: http://localhost:5173  
   - The **Overview** page shows **Live Ingested Signals (PostgreSQL)** (real API data from `/api/v1/signals`).
   - You should see the injected signal(s) appear in the table.

4. **Run an AI investigation**
   - Go to **AI Investigation** in the sidebar.
   - The backend exposes ingested signals as selectable scenarios (`GET /api/v1/scenarios`).
   - Select a signal/scenario and click **Run demo investigation** (or submit a custom signal).
   - The backend runs the Team B orchestrator against PostgreSQL evidence and persists the investigation package.

5. **Inspect API data (optional)**
   - Swagger: http://localhost:8000/docs
   - Signals: `GET http://localhost:8000/api/v1/signals`
   - Investigations: `GET http://localhost:8000/api/v1/investigations`

## What Was Fixed / Demo Notes

- **Alembic is now automatic**: backend container entrypoint runs `alembic upgrade head` before `uvicorn`.
- **Schema ownership conflict removed**: `backend/init.sql` is no longer mounted into Postgres init directory by `docker-compose.yml` (Alembic owns the schema).
- **Frontend now shows real ingested signals**: Overview reads `/api/v1/signals` from the backend and displays live PostgreSQL-ingested simulator signals.
- **AI Investigation wired to live backend**: frontend uses `VITE_API_BASE_URL` (defaults to `http://localhost:8000`) and backend provides `/health`, `/api/v1/scenarios`, `/api/v1/investigations/demo`, and `/api/v1/investigations`.

## Local Development (without Docker)

### Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
# set DATABASE_URL / POSTGRES_* env vars, then:
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

### Simulator
```bash
cd simulator
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn simulator:app --reload --port 8001
```

## Resetting the Demo Database

To wipe Postgres data and re-run migrations from scratch:

```bash
docker compose down -v
docker compose up --build
```

## Simulate Random Workflow (in-app)

From the frontend at http://localhost:5173, click the **Simulate Random Workflow** button in the top header. This generates a realistic fault signal (random service, fault type, severity, timestamp, and descriptive summary) and POSTs it to the backend via `POST /api/v1/signals`. A confirmation toast/badge displays the created `signal_id`, and the **Overview** signals list refreshes immediately so the new row appears without requiring a manual page reload. The **AI Investigation** scenarios list (if currently mounted) also updates to include the new signal as a selectable scenario.

## Safety / Scope

- Read-only investigation workflow (no remediation execution).
- Simulator generates synthetic signals for demo purposes.
- This is a hackathon/demo environment, not production-hardened.
