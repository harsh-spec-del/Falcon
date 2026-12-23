from __future__ import annotations

from datetime import datetime, timezone
import uuid
import os
import httpx
from fastapi import FastAPI
from fastapi.responses import HTMLResponse
from pydantic import BaseModel

FALCON_INGEST_URL = os.getenv(
    "FALCON_INGEST_URL",
    "http://127.0.0.1:8000/api/v1/signals",
)
app = FastAPI(title="FALCON Simulator")


class FaultRequest(BaseModel):
    service: str = "orders-api"
    fault_type: str = "high_latency"
    severity: str = "HIGH"
    summary: str = "Simulated latency spike injected by control panel"


FAULTS: dict[str, dict] = {
    "high_latency": {
        "signal_type": "high_latency",
        "severity": "HIGH",
        "summary": "p99 latency spiked above 2500ms after traffic burst",
        "attributes": {"p99_ms": 2650, "error_rate_pct": 1.2, "cpu_pct": 88},
    },
    "db_pool_exhausted": {
        "signal_type": "connection_timeout",
        "severity": "CRITICAL",
        "summary": "PostgreSQL connection pool exhausted on primary replica",
        "attributes": {"active_conns": 100, "max_conns": 100, "wait_ms": 5000},
    },
    "error_spike": {
        "signal_type": "http_5xx_spike",
        "severity": "HIGH",
        "summary": "HTTP 502/503 rate crossed 12% over 2 minutes",
        "attributes": {"http_5xx_rate_pct": 12.4, "rps": 420},
    },
    "memory_leak": {
        "signal_type": "high_memory",
        "severity": "MEDIUM",
        "summary": "Container RSS memory growing steadily near OOM limit",
        "attributes": {"memory_pct": 91.5, "restarts_last_1h": 1},
    },
}


@app.post("/inject")
def inject_fault(req: FaultRequest):
    preset = FAULTS.get(req.fault_type, {})
    signal_id = f"sig-{uuid.uuid4().hex[:12]}"

    payload = {
        "signal_id": signal_id,
        "signal_type": preset.get("signal_type", req.fault_type),
        "affected_service": req.service,
        "severity": req.severity or preset.get("severity", "HIGH"),
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "summary": req.summary or preset.get("summary", "Simulated fault"),
        "source_system": "falcon-simulator",
        "environment": "simulation",
        "attributes": preset.get("attributes", {}),
    }

    with httpx.Client(timeout=10.0) as client:
        resp = client.post(FALCON_INGEST_URL, json=payload)

    return {
        "simulator_status": "sent",
        "falcon_status_code": resp.status_code,
        "signal_id": signal_id,
        "falcon_response": resp.json() if resp.headers.get("content-type", "").startswith("application/json") else resp.text,
    }


@app.get("/", response_class=HTMLResponse)
def control_panel():
    return """
    <!doctype html>
    <html>
    <head>
      <title>FALCON Fault Simulator</title>
      <style>
        body { font-family: system-ui, sans-serif; max-width: 680px; margin: 40px auto; padding: 0 16px; background: #0f172a; color: #e2e8f0; }
        .card { background: #1e293b; padding: 20px; border-radius: 10px; border: 1px solid #334155; }
        label { display: block; margin-top: 12px; font-size: 14px; color: #94a3b8; }
        input, select { width: 100%; padding: 8px 10px; margin-top: 4px; border-radius: 6px; border: 1px solid #475569; background: #0f172a; color: #f8fafc; box-sizing: border-box; }
        button { margin-top: 18px; padding: 10px 16px; background: #2563eb; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600; }
        button:hover { background: #1d4ed8; }
        pre { background: #020617; padding: 12px; border-radius: 6px; overflow-x: auto; font-size: 13px; margin-top: 16px; border: 1px solid #1e293b; }
      </style>
    </head>
    <body>
      <h2>FALCON Fault Simulator</h2>
      <div class="card">
        <label>Service
          <input id="service" value="orders-api" />
        </label>
        <label>Fault Type
          <select id="fault_type">
            <option value="high_latency">high_latency</option>
            <option value="db_pool_exhausted">db_pool_exhausted</option>
            <option value="error_spike">error_spike</option>
            <option value="memory_leak">memory_leak</option>
          </select>
        </label>
        <label>Severity
          <select id="severity">
            <option value="HIGH">HIGH</option>
            <option value="CRITICAL">CRITICAL</option>
            <option value="MEDIUM">MEDIUM</option>
          </select>
        </label>
        <label>Summary
          <input id="summary" value="Simulated latency spike injected by control panel" />
        </label>
        <button onclick="inject()">Inject Fault &amp; Send to FALCON</button>
        <pre id="output">Ready...</pre>
      </div>
      <script>
        async function inject() {
          const out = document.getElementById('output');
          out.textContent = 'Sending...';
          const res = await fetch('/inject', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              service: document.getElementById('service').value,
              fault_type: document.getElementById('fault_type').value,
              severity: document.getElementById('severity').value,
              summary: document.getElementById('summary').value
            })
          });
          out.textContent = JSON.stringify(await res.json(), null, 2);
        }
      </script>
    </body>
    </html>
    """