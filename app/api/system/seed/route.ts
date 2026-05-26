import { NextRequest, NextResponse } from 'next/server';
import { withRole } from '@/lib/withAuth';
import { seedDemoData, purgeDemoData } from '@/lib/seed';
import { recordAudit } from '@/lib/auditService';
import { SafeUser } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const POST = withRole(['admin'])(async (_req: NextRequest, _ctx: unknown, user: SafeUser) => {
  try {
    const report = await seedDemoData({ id: user.id, email: user.email, role: user.role });
    await recordAudit({
      actor: { id: user.id, email: user.email, role: user.role },
      action: 'config_change',
      entity_type: 'system',
      entity_id: 'seed',
      diff: report as unknown as Record<string, unknown>,
    });
    return NextResponse.json({ success: true, report });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
});

export const DELETE = withRole(['admin'])(async (_req: NextRequest, _ctx: unknown, user: SafeUser) => {
  try {
    const result = await purgeDemoData();
    await recordAudit({
      actor: { id: user.id, email: user.email, role: user.role },
      action: 'delete',
      entity_type: 'system',
      entity_id: 'seed_purge',
      diff: result.deleted as Record<string, unknown>,
    });
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
});
