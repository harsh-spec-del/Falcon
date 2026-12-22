#!/bin/sh
set -e

echo "Waiting for database..."
python - <<'PY'
import os, time
import psycopg2

url = os.environ.get("DATABASE_URL")
# SQLAlchemy-style URL may be postgresql+psycopg://; psycopg2 needs postgresql://
if url and url.startswith("postgresql+psycopg://"):
    url = url.replace("postgresql+psycopg://", "postgresql://", 1)

for i in range(60):
    try:
        conn = psycopg2.connect(url)
        conn.close()
        print("Database is ready")
        break
    except Exception as e:
        print(f"DB not ready yet ({i+1}/60): {e}")
        time.sleep(2)
else:
    raise SystemExit("Database did not become ready in time")
PY

echo "Running Alembic migrations..."
alembic upgrade head

echo "Starting API..."
exec uvicorn app.main:app --host 0.0.0.0 --port 8000
