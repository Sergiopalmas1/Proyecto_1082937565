import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { withRole } from '@/lib/withAuth';
import { getSystemMode, setSystemMode } from '@/lib/migrate';
import { recordAudit } from '@/lib/auditService';
import { SafeUser } from '@/lib/types';

export const dynamic = 'force-dynamic';

const modeSchema = z.object({ mode: z.enum(['seed', 'live']) });

export const GET = withRole(['admin'])(async () => {
  const mode = await getSystemMode();
  return NextResponse.json({ mode });
});

export const PUT = withRole(['admin'])(async (req: NextRequest, _ctx: unknown, user: SafeUser) => {
  const body = await req.json();
  const parsed = modeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'mode debe ser seed o live' }, { status: 400 });
  }

  const previous = await getSystemMode();
  await setSystemMode(parsed.data.mode, user.id);

  await recordAudit({
    actor: { id: user.id, email: user.email, role: user.role },
    action: 'config_change',
    entity_type: 'system_config',
    entity_id: 'mode',
    diff: { mode: { from: previous, to: parsed.data.mode } },
  });

  return NextResponse.json({ mode: parsed.data.mode });
});
