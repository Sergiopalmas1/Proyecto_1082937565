-- 0010 — Buckets de Supabase Storage (privados, URL firmada bajo demanda)
-- Se crean idempotentemente; las políticas RLS las maneja Supabase Storage por defecto.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('cattle-photos', 'cattle-photos', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('vaccination-certificates', 'vaccination-certificates', false, 20971520, ARRAY['application/pdf', 'image/jpeg', 'image/png']),
  ('documents', 'documents', false, 52428800, NULL)
ON CONFLICT (id) DO NOTHING;
