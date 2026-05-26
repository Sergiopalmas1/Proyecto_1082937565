-- 0009 — Configuración del sistema (modo seed/live, flags globales)

CREATE TABLE IF NOT EXISTS system_config (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by UUID REFERENCES users(id)
);

ALTER TABLE system_config ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY service_role_all ON system_config FOR ALL TO service_role USING (true) WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Modo por defecto: live
INSERT INTO system_config (key, value)
VALUES ('mode', '"live"'::jsonb)
ON CONFLICT (key) DO NOTHING;
