from fastapi import FastAPI, HTTPException
from app.database import test_connection

app = FastAPI(
    title="FALCON API",
    description="Autonomous Incident Intelligence Platform",
    version="0.1.0"
)


@app.get("/")
def home():
    return {"message": "FALCON API is running"}


@app.get("/health")
def health():
    try:
        db_version = test_connection()
        return {
            "status": "healthy",
            "database": "connected",
            "database_version": db_version
        }
    except Exception as error:
        raise HTTPException(
            status_code=503,
            detail=f"Database connection failed: {error}"
        )