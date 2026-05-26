-- 0007 — Eventos reproductivos (celo, preñez, parto, lactancia, vacía)

CREATE TABLE IF NOT EXISTS reproductive_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cattle_id UUID NOT NULL REFERENCES cattle(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('celo', 'preñez', 'parto', 'lactancia', 'vacía')),
  event_date DATE NOT NULL,
  expected_birth DATE,
  notes TEXT,
  registered_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE reproductive_events ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY service_role_all ON reproductive_events FOR ALL TO service_role USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_reproductive_events_cattle_id ON reproductive_events (cattle_id);
CREATE INDEX IF NOT EXISTS idx_reproductive_events_event_type ON reproductive_events (event_type);
CREATE INDEX IF NOT EXISTS idx_reproductive_events_event_date ON reproductive_events (event_date DESC);
