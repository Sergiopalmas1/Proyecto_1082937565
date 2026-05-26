import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { withRole } from '@/lib/withAuth';
import { queryAudit, type AuditAction } from '@/lib/auditService';

export const dynamic = 'force-dynamic';

const VALID_ACTIONS = [
  'create',
  'update',
  'delete',
  'status_change',
  'login',
  'logout',
  'password_change',
  'role_change',
  'photo_upload',
  'certificate_upload',
  'config_change',
] as const;

const querySchema = z.object({
  entity_type: z.string().min(1).max(50).optional(),
  entity_id: z.string().min(1).max(100).optional(),
  actor_user_id: z.string().uuid().optional(),
  action: z.enum(VALID_ACTIONS).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});

export const GET = withRole(['admin'])(async (req: NextRequest) => {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const parsed = querySchema.safeParse(params);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Parámetros inválidos', issues: parsed.error.issues }, { status: 400 });
  }

  const { rows, total } = await queryAudit({
    entity_type: parsed.data.entity_type,
    entity_id: parsed.data.entity_id,
    actor_user_id: parsed.data.actor_user_id,
    action: parsed.data.action as AuditAction | undefined,
    from: parsed.data.from,
    to: parsed.data.to,
    page: parsed.data.page,
    pageSize: parsed.data.pageSize,
  });

  return NextResponse.json({
    rows,
    total,
    page: parsed.data.page,
    pageSize: parsed.data.pageSize,
    pageCount: Math.ceil(total / parsed.data.pageSize),
  });
});
