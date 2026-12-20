from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from app.database import test_connection
from app.api.ingest import router as ingest_router
import os
import psycopg2
from datetime import datetime, timezone
from psycopg2.extras import RealDictCursor, Json

def get_db_connection():
    return psycopg2.connect(
        host=os.getenv("POSTGRES_HOST", "localhost"),
        port=int(os.getenv("POSTGRES_PORT", "5432")),
        dbname=os.getenv("POSTGRES_DB", "falcon"),
        user=os.getenv("POSTGRES_USER", "falcon_admin"),
        password=os.getenv("POSTGRES_PASSWORD", "change_this_password"),
    )
app = FastAPI(
    title="FALCON API",
    description="Autonomous Incident Intelligence Platform",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ingest_router)



@app.get("/")
def home():
    return {"message": "FALCON API is running"}


@app.get("/health")
def health():
    try:
        db_version = test_connection()
        return {
            "status": "ok",
            "database": "connected",
            "database_version": db_version,
            "llm_provider": "mock",
            "investigation_timeout_seconds": 195,
        }
    except Exception as error:
        raise HTTPException(
            status_code=503,
            detail=f"Database connection failed: {error}",
        )
@app.get("/api/v1/scenarios")
def get_scenarios():
    conn = get_db_connection()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(
                """
                SELECT
                    s.id,
                    s.title,
                    s.description,
                    s.signal_timestamp,
                    s.llm_mode,
                    s.fixture_record_count,
                    s.fixture_services,
                    s.fixture_window_start,
                    s.fixture_window_end,
                    COALESCE(
                        json_agg(
                            json_build_object(
                                'source_type', ss.source_type,
                                'source_name', ss.source_name
                            )
                        ) FILTER (WHERE ss.id IS NOT NULL),
                        '[]'::json
                    ) AS available_sources
                FROM scenarios s
                LEFT JOIN scenario_sources ss ON ss.scenario_id = s.id
                GROUP BY s.id
                ORDER BY s.created_at ASC;
                """
            )
            rows = cur.fetchall()
            return {"scenarios": [dict(row) for row in rows]}
    finally:
        conn.close()
from pydantic import BaseModel

class DemoRequest(BaseModel):
    scenario_id: str

@app.post("/api/v1/investigations/demo")
def run_demo_investigation(req: DemoRequest):
    now = datetime.now(timezone.utc)
    signal_id = f"sig-{req.scenario_id}-001"
    investigation_id = f"inv-{req.scenario_id}-001"
@app.get("/api/v1/investigations")
def list_investigations():
    conn = get_db_connection()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(
                """
                SELECT
                    investigation_id,
                    signal_id,
                    status,
                    incident_summary,
                    incident_classification,
                    incident_classification_confidence,
                    affected_services,
                    triage_payload AS triage,
                    root_cause_analysis,
                    report_markdown,
                    created_at
                FROM investigations
                ORDER BY created_at DESC;
                """
            )
            rows = cur.fetchall()
            return {"investigations": [dict(row) for row in rows]}
    finally:
        conn.close()
    triage = {
        "severity": "HIGH",
        "priority": "P1",
        "category": "availability",
        "sufficient_information": True,
        "is_duplicate_signal": False,
        "early_exit": False,
        "early_exit_reason": None,
        "missing_signal_fields": [],
    }
    root_cause_analysis = {
        "summary": "Misconfigured connection pool timeout introduced in the latest config rollout.",
        "causal_chain": [
            {
                "step": 1,
                "description": "Config rollout reduced DB pool timeout to 50ms",
                "service": "payment-api",
            }
        ],
    }
    incident_summary = (
        "Elevated HTTP 5xx error rate detected on payment-api following a recent config rollout."
    )
    report_markdown = (
        "# Investigation Report\n\n"
        "Elevated 5xx error rate on `payment-api` was caused by a config rollout reducing the DB pool timeout."
    )
    affected_services = ["payment-api"]
    model_usage = {"provider": "mock", "calls": []}
    safety = {"read_only": True, "pii_redacted": True}

    conn = get_db_connection()
    try:
        with conn.cursor() as cur:
            # 1. Ensure the referenced signal exists
            cur.execute(
                """
                INSERT INTO signals (
                    signal_id, signal_type, affected_service, severity,
                    timestamp, summary, source_system, environment,
                    attributes, related_signal_ids, created_at
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (signal_id) DO NOTHING;
                """,
                (
                    signal_id,
                    "elevated_5xx",
                    "payment-api",
                    "HIGH",
                    now,
                    incident_summary,
                    "prometheus",
                    "demo",
                    Json({"scenario_id": req.scenario_id}),
                    Json([]),
                    now,
                ),
            )

            # 2. Save (or update) the investigation
            cur.execute(
                """
                INSERT INTO investigations (
                    investigation_id, signal_id, correlation_id,
                    schema_version, workflow_version, prompt_version,
                    status, incident_classification, incident_classification_confidence,
                    diagnosis_evidence_strength, incident_summary, affected_services,
                    started_at, completed_at, total_latency_ms,
                    request_payload, triage_payload, plan_payload,
                    investigation_timeline, evidence_validation, root_cause_analysis,
                    recommendations, risks_and_limitations, stage_traces,
                    model_usage, safety, partial_errors, metadata,
                    report_markdown, created_at
                )
                VALUES (
                    %s, %s, %s,
                    %s, %s, %s,
                    %s, %s, %s,
                    %s, %s, %s,
                    %s, %s, %s,
                    %s, %s, %s,
                    %s, %s, %s,
                    %s, %s, %s,
                    %s, %s, %s, %s,
                    %s, %s
                )
                ON CONFLICT (investigation_id) DO UPDATE SET
                    status = EXCLUDED.status,
                    incident_summary = EXCLUDED.incident_summary,
                    triage_payload = EXCLUDED.triage_payload,
                    root_cause_analysis = EXCLUDED.root_cause_analysis,
                    report_markdown = EXCLUDED.report_markdown,
                    completed_at = EXCLUDED.completed_at;
                """,
                (
                    investigation_id,
                    signal_id,
                    None,
                    "1.0",
                    "1.0",
                    "demo-v1",
                    "COMPLETED",
                    "availability",
                    "HIGH",
                    "STRONG",
                    incident_summary,
                    Json(affected_services),
                    now,
                    now,
                    120.0,
                    Json({"scenario_id": req.scenario_id}),
                    Json(triage),
                    Json(None),
                    Json([]),
                    Json(None),
                    Json(root_cause_analysis),
                    Json([]),
                    Json([]),
                    Json([]),
                    Json(model_usage),
                    Json(safety),
                    Json([]),
                    Json({"mode": "demo"}),
                    report_markdown,
                    now,
                ),
            )
            conn.commit()
    finally:
        conn.close()

    return {
        "result": {
            "investigation_id": investigation_id,
            "status": "COMPLETED",
            "incident_summary": incident_summary,
            "triage": triage,
            "root_cause_analysis": root_cause_analysis,
            "model_usage": model_usage,
            "safety": safety,
            "affected_services": affected_services,
            "evidence_collected": [],
            "evidence_gaps": [],
            "hypotheses": [],
            "hypothesis_evaluations": [],
            "recommendations": [],
            "risks_and_limitations": [],
            "stage_traces": [],
            "tool_calls": [],
            "partial_errors": [],
            "investigation_timeline": [],
        },
        "report_markdown": report_markdown,
    }
@app.get("/api/v1/investigations/{investigation_id}")
def get_investigation(investigation_id: str):
    conn = get_db_connection()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            # 1. Core investigation record
            cur.execute(
                """
                SELECT
                    investigation_id,
                    signal_id,
                    correlation_id,
                    status,
                    schema_version,
                    workflow_version,
                    prompt_version,
                    incident_classification,
                    incident_classification_confidence,
                    diagnosis_evidence_strength,
                    incident_summary,
                    affected_services,
                    triage_payload AS triage,
                    root_cause_analysis,
                    recommendations,
                    risks_and_limitations,
                    stage_traces,
                    model_usage,
                    safety,
                    partial_errors,
                    investigation_timeline,
                    report_markdown,
                    created_at
                FROM investigations
                WHERE investigation_id = %s;
                """,
                (investigation_id,),
            )
            row = cur.fetchone()
            if not row:
                raise HTTPException(
                    status_code=404,
                    detail=f"Investigation '{investigation_id}' not found",
                )

            data = dict(row)

            # 2. Linked hypotheses
            cur.execute(
                """
                SELECT
                    hypothesis_id,
                    description,
                    proposed_technical_mechanism,
                    affected_component,
                    supporting_evidence_ids,
                    contradicting_evidence_ids,
                    expected_observations,
                    missing_evidence,
                    alternative_explanations,
                    mechanism_plausibility,
                    temporal_correlation_only_risk,
                    evaluation
                FROM hypotheses
                WHERE investigation_id = %s
                ORDER BY id ASC;
                """,
                (investigation_id,),
            )
            data["hypotheses"] = [dict(h) for h in cur.fetchall()]

            # 3. Linked evidence items
            cur.execute(
                """
                SELECT
                    evidence_id,
                    operation_id,
                    source_name,
                    source_type,
                    service,
                    timestamp_start,
                    timestamp_end,
                    retrieved_at,
                    redacted_content,
                    structured_observation,
                    freshness,
                    completeness,
                    is_valid,
                    validation_issues
                FROM evidence_items
                WHERE investigation_id = %s
                ORDER BY retrieved_at ASC;
                """,
                (investigation_id,),
            )
            data["evidence_collected"] = [dict(e) for e in cur.fetchall()]

            # 4. Linked tool calls
            cur.execute(
                """
                SELECT
                    operation_id,
                    source_type,
                    source_name,
                    started_at,
                    latency_ms,
                    attempts,
                    succeeded,
                    items_returned,
                    error_type,
                    error_message
                FROM tool_calls
                WHERE investigation_id = %s
                ORDER BY id ASC;
                """,
                (investigation_id,),
            )
            data["tool_calls"] = [dict(t) for t in cur.fetchall()]

            return data
    finally:
        conn.close()