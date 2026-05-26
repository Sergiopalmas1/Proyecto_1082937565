import { NextRequest, NextResponse } from 'next/server';
import { withRole } from '@/lib/withAuth';
import { files } from '@/lib/files';
import { recordAudit } from '@/lib/auditService';
import { createServerSupabaseClient } from '@/lib/supabase';
import { SafeUser } from '@/lib/types';

export const dynamic = 'force-dynamic';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_SIZE = 10 * 1024 * 1024;

interface Ctx {
  params: { id: string } | Promise<{ id: string }>;
}

async function resolveId(ctx: Ctx): Promise<string> {
  const p = await ctx.params;
  return p.id;
}

export const POST = withRole(['admin', 'veterinario'])(
  async (req: NextRequest, ctx: unknown, user: SafeUser) => {
    const cattleId = await resolveId(ctx as Ctx);
    const formData = await req.formData();
    const file = formData.get('photo');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Archivo "photo" requerido' }, { status: 400 });
    }
    if (!ALLOWED_MIME.has(file.type)) {
      return NextResponse.json({ error: 'Solo JPEG, PNG o WEBP permitidos' }, { status: 400 });
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: 'Máximo 10 MB' }, { status: 400 });
    }

    const supabase = createServerSupabaseClient();
    const { data: existing } = await supabase.from('cattle').select('id, photo_path').eq('id', cattleId).single();
    if (!existing) return NextResponse.json({ error: 'Animal no encontrado' }, { status: 404 });

    const arrayBuffer = await file.arrayBuffer();
    const blob = new Blob([arrayBuffer], { type: file.type });
    const { path } = await files.uploadCattlePhoto(cattleId, blob, file.type);

    await supabase.from('cattle').update({ photo_path: path, updated_by: user.id, updated_at: new Date().toISOString() }).eq('id', cattleId);

    if (existing.photo_path && existing.photo_path !== path) {
      try {
        await files.remove(existing.photo_path);
      } catch (e) {
        console.warn('[photo] could not remove previous file:', e);
      }
    }

    await recordAudit({
      actor: { id: user.id, email: user.email, role: user.role },
      action: 'photo_upload',
      entity_type: 'cattle',
      entity_id: cattleId,
      diff: { photo_path: { from: existing.photo_path, to: path } },
    });

    const signedUrl = await files.signedUrl(path, 300);
    return NextResponse.json({ path, url: signedUrl });
  }
);

export const GET = withRole(['admin', 'veterinario', 'operario'])(async (_req: NextRequest, ctx: unknown) => {
  const cattleId = await resolveId(ctx as Ctx);
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase.from('cattle').select('photo_path').eq('id', cattleId).single();
  if (error || !data) return NextResponse.json({ error: 'Animal no encontrado' }, { status: 404 });
  if (!data.photo_path) return NextResponse.json({ url: null });

  const url = await files.signedUrl(data.photo_path, 300);
  return NextResponse.json({ url, path: data.photo_path });
});

export const DELETE = withRole(['admin'])(async (_req: NextRequest, ctx: unknown, user: SafeUser) => {
  const cattleId = await resolveId(ctx as Ctx);
  const supabase = createServerSupabaseClient();
  const { data } = await supabase.from('cattle').select('photo_path').eq('id', cattleId).single();
  if (!data?.photo_path) return NextResponse.json({ success: true });

  try {
    await files.remove(data.photo_path);
  } catch (e) {
    console.warn('[photo] remove failed:', e);
  }
  await supabase.from('cattle').update({ photo_path: null, updated_by: user.id }).eq('id', cattleId);

  await recordAudit({
    actor: { id: user.id, email: user.email, role: user.role },
    action: 'photo_upload',
    entity_type: 'cattle',
    entity_id: cattleId,
    diff: { photo_path: { from: data.photo_path, to: null } },
  });

  return NextResponse.json({ success: true });
});
