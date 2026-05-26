-- 0006 — Tipos de vacuna + aplicaciones

CREATE TABLE IF NOT EXISTS vaccine_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  periodicity_days INTEGER NOT NULL DEFAULT 0,
  is_mandatory BOOLEAN NOT NULL DEFAULT false,
  allowed_sex TEXT CHECK (allowed_sex IS NULL OR allowed_sex IN ('macho', 'hembra')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE vaccine_types ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY service_role_all ON vaccine_types FOR ALL TO service_role USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_vaccine_types_is_active ON vaccine_types (is_active);

CREATE TABLE IF NOT EXISTS vaccinations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cattle_id UUID NOT NULL REFERENCES cattle(id) ON DELETE CASCADE,
  vaccine_type_id UUID NOT NULL REFERENCES vaccine_types(id),
  vaccine_name TEXT NOT NULL,
  applied_date DATE NOT NULL,
  dose TEXT,
  next_dose_date DATE,
  applied_by UUID REFERENCES users(id),
  certificate_path TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE vaccinations ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY service_role_all ON vaccinations FOR ALL TO service_role USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_vaccinations_cattle_id ON vaccinations (cattle_id);
CREATE INDEX IF NOT EXISTS idx_vaccinations_vaccine_type_id ON vaccinations (vaccine_type_id);
CREATE INDEX IF NOT EXISTS idx_vaccinations_applied_date ON vaccinations (applied_date DESC);
CREATE INDEX IF NOT EXISTS idx_vaccinations_next_dose_date ON vaccinations (next_dose_date);
