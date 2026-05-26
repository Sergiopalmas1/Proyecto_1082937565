import { NextRequest, NextResponse } from 'next/server';
import { withRole } from '@/lib/withAuth';
import { runMigrations } from '@/lib/migrate';
import { recordAudit } from '@/lib/auditService';
import { SafeUser } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const POST = withRole(['admin'])(async (_req: NextRequest, _ctx: unknown, user: SafeUser) => {
  try {
    const results = await runMigrations();
    const applied = results.filter((r) => r.status === 'applied');

    await recordAudit({
      actor: { id: user.id, email: user.email, role: user.role },
      action: 'config_change',
      entity_type: 'system',
      entity_id: 'bootstrap',
      diff: { migrations_applied: applied.map((r) => r.name) },
    });

    const allOk = results.every((r) => r.status !== 'error');
    return NextResponse.json({ success: allOk, results }, { status: allOk ? 200 : 500 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
});
