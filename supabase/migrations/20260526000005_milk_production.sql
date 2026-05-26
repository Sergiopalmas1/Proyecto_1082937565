-- 0005 — Producción láctea + alertas de caída (RN-12)

CREATE TABLE IF NOT EXISTS milk_production (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cattle_id UUID NOT NULL REFERENCES cattle(id) ON DELETE CASCADE,
  production_date DATE NOT NULL,
  shift TEXT NOT NULL CHECK (shift IN ('mañana', 'tarde')),
  liters NUMERIC NOT NULL CHECK (liters >= 0 AND liters <= 60),
  recorded_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (cattle_id, production_date, shift)
);

ALTER TABLE milk_production ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY service_role_all ON milk_production FOR ALL TO service_role USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_milk_production_cattle_id ON milk_production (cattle_id);
CREATE INDEX IF NOT EXISTS idx_milk_production_date ON milk_production (production_date DESC);
CREATE INDEX IF NOT EXISTS idx_milk_production_cattle_date ON milk_production (cattle_id, production_date DESC);

CREATE TABLE IF NOT EXISTS production_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cattle_id UUID NOT NULL REFERENCES cattle(id) ON DELETE CASCADE,
  production_id UUID REFERENCES milk_production(id),
  alert_type TEXT NOT NULL DEFAULT 'production_drop' CHECK (alert_type IN ('production_drop')),
  current_liters NUMERIC NOT NULL,
  average_liters NUMERIC NOT NULL,
  drop_percentage NUMERIC NOT NULL,
  is_resolved BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE production_alerts ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY service_role_all ON production_alerts FOR ALL TO service_role USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_production_alerts_cattle_id ON production_alerts (cattle_id);
CREATE INDEX IF NOT EXISTS idx_production_alerts_is_resolved ON production_alerts (is_resolved);
