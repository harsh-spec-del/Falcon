# FALCON - FedEx Autonomous Log & Condition Observer Network

## Live deployment & judging guide

### Live links

| What to open | Link |
| --- | --- |
| Frontend (web app) | [https://falcon4fedex.web.app](https://falcon4fedex.web.app) |
| Backend API | [https://falcon-3yl7.onrender.com](https://falcon-3yl7.onrender.com) |
| API health check | [https://falcon-3yl7.onrender.com/health](https://falcon-3yl7.onrender.com/health) |
| Live signals | [View the latest 10 signals](https://falcon-3yl7.onrender.com/api/v1/signals?limit=10) |
| Source repository | [https://github.com/harsh-spec-del/Falcon](https://github.com/harsh-spec-del/Falcon) |

### Tech stack & hosting

- **Frontend:** React and Vite, hosted on Firebase Hosting.
- **Backend:** FastAPI and Python 3.12 in Docker, hosted on Render.
- **Database:** PostgreSQL, hosted on Neon.
- **Browser access:** the backend allows requests from the live Firebase site.

### Notes for judges

**If the investigation says “Adapter unavailable”:** A browser ad blocker or privacy setting may be blocking the connection to the backend (`ERR_BLOCKED_BY_CLIENT`). Pause the blocker or turn off browser shields for the FALCON site, or try a standard browser session without strict tracking protection.

**If the backend is slow or appears offline:** The free Render service may sleep after 15 minutes without activity. Its first response can take 30–60 seconds. Open the [health check](https://falcon-3yl7.onrender.com/health), wait for a response, then refresh the frontend (Ctrl+Shift+R on Windows/Linux or Cmd+Shift+R on macOS).

**If signals do not load on your network:** Some campus or workplace networks block `.onrender.com` sites. Try a mobile hotspot or another network.

### Quick verification

1. Open [the live signals endpoint](https://falcon-3yl7.onrender.com/api/v1/signals?limit=10) and confirm it returns JSON.
2. Open the [FALCON web app](https://falcon4fedex.web.app). If needed, disable ad blockers or privacy shields for this site.
3. Go to **AI Investigation** and confirm it connects to the live backend.

## Or try it locally with Docker

FALCON is a demo application that helps an operations team explore a reported service problem. It accepts a fault report, saves it, and creates an investigation with possible causes, supporting evidence, and suggested next steps.

> **In short:** send in a sample fault, view it in the dashboard, and run an investigation. The local demo uses made-up data and does not connect to real company systems or fix anything automatically.

### What you need

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running. Docker Desktop includes Docker Compose.
- This project downloaded and unzipped on your computer.

You do **not** need to install Python, Node.js, or PostgreSQL to run the full demo with Docker.

### Start FALCON locally

Open a terminal in the project folder that contains `docker-compose.yml`, then run:

```bash
docker compose up --build
```

The first start may take a few minutes while Docker downloads and builds the app. Keep this terminal open while using FALCON. When the services have started, open:

| What to open | Address | What it is |
| --- | --- | --- |
| FALCON dashboard | [http://localhost:5173](http://localhost:5173) | Main app and investigation screens |
| Fault simulator | [http://localhost:8001](http://localhost:8001) | Form for sending a sample fault |
| API and interactive docs | [http://localhost:8000/docs](http://localhost:8000/docs) | Optional view of the app's endpoints |
| Health check | [http://localhost:8000/health](http://localhost:8000/health) | Confirms the backend is responding |

On Windows, you can use PowerShell or Command Prompt. The same `docker compose` command works on macOS and Linux.

### Stop or restart

- Stop the running app with **Ctrl+C** in the terminal, then run `docker compose down`.
- Start it again with `docker compose up`.
- To rebuild after changing project files, run `docker compose up --build`.

## Try the demo: from fault to investigation

1. **Start the app** using the command above.
2. **Send a sample fault.** Open [the simulator](http://localhost:8001), choose a fault type, and click **Inject Fault & Send to FALCON**. The simulator sends a made-up service problem to FALCON.
3. **Find the fault in the dashboard.** Open [the FALCON dashboard](http://localhost:5173) and look at **Overview**. The submitted signals are saved in the demo database and appear in the live signals list. You can also use **Simulate Random Workflow** in the header to create another sample.
4. **Run an investigation.** Open **AI Investigation** in the sidebar. Select the signal you just sent, then choose **Run demo investigation**.
5. **Review the result.** Explore the summary, possible causes, evidence, cause analysis, recommendations, and report. Recommendations are suggestions for a person to review; FALCON does not carry them out.

The first investigation can take a little time. The **AI Investigation** screen needs the backend to be running and does not silently replace a failed request with sample results.

## What you can explore

- **Overview:** recent ingested signals and a summary of the demo.
- **Live Monitoring, Incidents & Logs, and Reports:** dashboard previews for exploring the experience. Some content in these areas is sample interface data, not a live connection to monitoring systems.
- **AI Investigation:** an investigation based on a signal stored in the demo database. It displays the findings and lets you download the investigation report as a Markdown file.
- **API docs:** optional endpoint reference at [localhost:8000/docs](http://localhost:8000/docs).

## Important notes

- **This is a demo, not a production service.** Do not use it to make decisions about real incidents or send it confidential information.
- **The faults are synthetic.** The simulator creates examples such as high latency, database connection problems, error spikes, and high memory use. FALCON does not connect to real company systems.
- **Investigation results are illustrative.** The current investigation endpoint uses a built-in deterministic demo provider; it does not require an AI service key. Treat possible causes and suggested actions as examples, not verified diagnoses.
- **No automatic fixes.** The workflow is read-only. It records investigation results and does not change services or infrastructure.
- **Some dashboard areas are previews.** Only the signal ingestion and investigation flow described above is connected to the demo backend; other dashboard screens may show sample data.

### Reset the saved demo data

To erase the demo database and start fresh, run:

```bash
docker compose down -v
docker compose up --build
```

The `-v` option permanently removes FALCON's saved Docker database volume. Use it only when you want to delete the demo signals and investigations.

### If something does not open

- Check that Docker Desktop is running and that `docker compose up --build` has finished starting the services.
- Keep the terminal running; closing it stops the app.
- If Docker reports that a port is already in use, close the other app using port `5173`, `8000`, `8001`, or `5432`, then try again.
- If a service failed during its first start, press **Ctrl+C** and run `docker compose up --build` again.

## Optional: run without Docker

The full demo is easiest to run with Docker. For separate local development, start a PostgreSQL database and configure the backend's database settings first. Then, in separate terminals:

```powershell
# Backend (from the backend folder)
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

```powershell
# Frontend (from the frontend folder)
npm install
npm run dev
```

```powershell
# Simulator (from the simulator folder)
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn simulator:app --reload --port 8001
```

The frontend expects the backend at `http://localhost:8000` by default. Local setup requires the usual tools for each part of the app (Python, Node.js with npm, and PostgreSQL); the Docker setup above avoids installing them separately.
