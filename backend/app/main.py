from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.ingest import router as ingest_router
from app.api.investigations import router as investigations_router
from app.database import test_connection
from app.version import ADAPTER_VERSION, SCHEMA_VERSION, WORKFLOW_VERSION, PROMPT_VERSION

app = FastAPI(
    title="FALCON API",
    description="Autonomous Incident Intelligence Platform",
    version=ADAPTER_VERSION,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "https://falcon4fedex.web.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ingest_router)
app.include_router(investigations_router)


@app.get("/")
def home():
    return {"message": "FALCON API is running"}


@app.get("/health")
def health():
    db_version = test_connection()
    return {
        "status": "ok",
        "service": "falcon-api",
        "adapter_version": ADAPTER_VERSION,
        "schema_version": SCHEMA_VERSION,
        "workflow_version": WORKFLOW_VERSION,
        "prompt_version": PROMPT_VERSION,
        "mode": "live-ingest",
        "fixture_mode": False,
        "live_evidence_connected": True,
        "llm_provider": "mock",
        "llm_model": "mock-deterministic",
        "investigation_timeout_seconds": 195,
        "database_version": db_version,
    }
