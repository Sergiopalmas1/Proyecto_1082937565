-- 0004 — Animales (cattle) con genealogía dam/sire

CREATE TABLE IF NOT EXISTS cattle (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT,
  sex TEXT NOT NULL CHECK (sex IN ('macho', 'hembra')),
  birth_date DATE NOT NULL,
  breed TEXT,
  color TEXT,
  weight_kg NUMERIC,
  shed_id UUID REFERENCES sheds(id),
  status TEXT NOT NULL DEFAULT 'activo' CHECK (status IN ('activo', 'baja', 'vendido', 'muerto')),
  status_reason TEXT,
  status_date DATE,
  dam_id UUID REFERENCES cattle(id),
  sire_id UUID REFERENCES cattle(id),
  estimated_value NUMERIC,
  photo_path TEXT,
  notes TEXT,
  created_by UUID REFERENCES users(id),
  updated_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE cattle ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY service_role_all ON cattle FOR ALL TO service_role USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_cattle_code ON cattle (code);
CREATE INDEX IF NOT EXISTS idx_cattle_status ON cattle (status);
CREATE INDEX IF NOT EXISTS idx_cattle_shed_id ON cattle (shed_id);
CREATE INDEX IF NOT EXISTS idx_cattle_sex ON cattle (sex);
CREATE INDEX IF NOT EXISTS idx_cattle_dam_id ON cattle (dam_id);
CREATE INDEX IF NOT EXISTS idx_cattle_sire_id ON cattle (sire_id);
