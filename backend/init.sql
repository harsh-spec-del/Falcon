CREATE TABLE IF NOT EXISTS scenarios (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    signal_timestamp TIMESTAMPTZ NOT NULL,
    llm_mode TEXT NOT NULL DEFAULT 'mock',
    fixture_record_count INTEGER NOT NULL DEFAULT 0,
    fixture_services TEXT[] NOT NULL DEFAULT '{}',
    fixture_window_start TIMESTAMPTZ NOT NULL,
    fixture_window_end TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS scenario_sources (
    id SERIAL PRIMARY KEY,
    scenario_id TEXT NOT NULL REFERENCES scenarios(id) ON DELETE CASCADE,
    source_type TEXT NOT NULL,
    source_name TEXT NOT NULL,
    UNIQUE (scenario_id, source_type, source_name)
);

CREATE TABLE IF NOT EXISTS investigations (
    investigation_id TEXT PRIMARY KEY,
    scenario_id TEXT NOT NULL REFERENCES scenarios(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('COMPLETED', 'EARLY_EXIT', 'PARTIAL', 'FAILED', 'CANCELLED')),
    incident_summary TEXT NOT NULL,
    triage JSONB NOT NULL,
    root_cause_analysis JSONB NOT NULL,
    hypotheses JSONB NOT NULL DEFAULT '[]',
    evidence_collected JSONB NOT NULL DEFAULT '[]',
    recommendations JSONB NOT NULL DEFAULT '[]',
    evidence_gaps JSONB NOT NULL DEFAULT '[]',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO scenarios (
    id, title, description, signal_timestamp, llm_mode,
    fixture_record_count, fixture_services, fixture_window_start, fixture_window_end
)
VALUES (
    'elevated_5xx_demo',
    'Elevated 5xx Error Rate (Payment API)',
    'Simulated spike in HTTP 5xx responses triggered after a config rollout.',
    '2026-12-19T04:58:00Z',
    'mock',
    42,
    ARRAY['payment-api', 'checkout-service'],
    '2026-12-19T04:45:00Z',
    '2026-12-19T05:05:00Z'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO scenario_sources (scenario_id, source_type, source_name)
VALUES
    ('elevated_5xx_demo', 'metrics', 'prometheus'),
    ('elevated_5xx_demo', 'logs', 'loki'),
    ('elevated_5xx_demo', 'deployments', 'ci-cd')
ON CONFLICT (scenario_id, source_type, source_name) DO NOTHING;