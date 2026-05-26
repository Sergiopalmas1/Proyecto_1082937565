-- 0003 — Bodegas / ubicaciones

CREATE TABLE IF NOT EXISTS sheds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'otro' CHECK (type IN ('pastizal', 'establo', 'corral', 'enfermería', 'parto', 'otro')),
  surface_m2 NUMERIC,
  max_capacity INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE sheds ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY service_role_all ON sheds FOR ALL TO service_role USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_sheds_is_active ON sheds (is_active);
