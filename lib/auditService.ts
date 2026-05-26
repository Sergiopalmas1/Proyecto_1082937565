import { createServerSupabaseClient } from '@/lib/supabase';
import type { SafeUser } from '@/lib/types';

export type AuditAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'status_change'
  | 'login'
  | 'logout'
  | 'password_change'
  | 'role_change'
  | 'photo_upload'
  | 'certificate_upload'
  | 'config_change';

export interface AuditEntry {
  actor: Pick<SafeUser, 'id' | 'email' | 'role'>;
  action: AuditAction;
  entity_type: string;
  entity_id?: string | null;
  diff?: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
}

/**
 * Variante legacy: acepta `table_name`, `user_id`, `record_id` (campos antiguos).
 * Mantenida para no romper call-sites existentes hasta que se refactoricen.
 */
export interface LegacyAuditEntry {
  user_id?: string;
  user_email?: string;
  user_role?: string;
  action: string;
  table_name?: string;
  entity_type?: string;
  record_id?: string;
  entity_id?: string;
  old_values?: unknown;
  new_values?: unknown;
  diff?: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
}

export interface AuditLogRow {
  id: number;
  occurred_at: string;
  actor_user_id: string | null;
  actor_email: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  diff: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
}

export interface AuditQuery {
  entity_type?: string;
  entity_id?: string;
  actor_user_id?: string;
  action?: AuditAction;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

async function resolveActor(input: Pick<SafeUser, 'id' | 'email' | 'role'> | string | undefined): Promise<{ id: string | null; email: string; role: string }> {
  if (!input) return { id: null, email: 'system', role: 'system' };
  if (typeof input === 'string') {
    const supabase = createServerSupabaseClient();
    const { data } = await supabase.from('users').select('id, email, role').eq('id', input).maybeSingle();
    if (data) return { id: data.id, email: data.email, role: data.role };
    return { id: input, email: 'unknown', role: 'unknown' };
  }
  return { id: input.id, email: input.email, role: input.role };
}

export async function recordAudit(entry: AuditEntry | LegacyAuditEntry): Promise<void> {
  const supabase = createServerSupabaseClient();

  // Normalizar entrada legacy
  const isLegacy = !('actor' in entry);
  let actor: { id: string | null; email: string; role: string };
  let entity_type: string;
  let entity_id: string | null;

  let normalizedDiff: Record<string, unknown> | null = entry.diff ?? null;
  if (isLegacy) {
    const e = entry as LegacyAuditEntry;
    actor = await resolveActor(e.user_id);
    if (e.user_email) actor.email = e.user_email;
    if (e.user_role) actor.role = e.user_role;
    entity_type = e.entity_type ?? e.table_name ?? 'unknown';
    entity_id = e.entity_id ?? e.record_id ?? null;
    if (e.old_values !== undefined || e.new_values !== undefined) {
      normalizedDiff = { before: e.old_values ?? null, after: e.new_values ?? null };
    }
  } else {
    const e = entry as AuditEntry;
    actor = { id: e.actor.id, email: e.actor.email, role: e.actor.role };
    entity_type = e.entity_type;
    entity_id = e.entity_id ?? null;
  }

  const { error } = await supabase.from('audit_log').insert({
    actor_user_id: actor.id,
    actor_email: actor.email,
    actor_role: actor.role,
    action: entry.action,
    entity_type,
    entity_id,
    diff: normalizedDiff,
    metadata: entry.metadata ?? null,
  });
  if (error) {
    console.error('[recordAudit] insert failed:', error);
  }
}

export async function queryAudit(q: AuditQuery): Promise<{ rows: AuditLogRow[]; total: number }> {
  const supabase = createServerSupabaseClient();
  const page = q.page ?? 1;
  const pageSize = Math.min(q.pageSize ?? 50, 200);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase.from('audit_log').select('*', { count: 'exact' }).order('occurred_at', { ascending: false });

  if (q.entity_type) query = query.eq('entity_type', q.entity_type);
  if (q.entity_id) query = query.eq('entity_id', q.entity_id);
  if (q.actor_user_id) query = query.eq('actor_user_id', q.actor_user_id);
  if (q.action) query = query.eq('action', q.action);
  if (q.from) query = query.gte('occurred_at', q.from);
  if (q.to) query = query.lte('occurred_at', q.to);

  query = query.range(from, to);

  const { data, error, count } = await query;
  if (error) throw error;

  return { rows: (data ?? []) as AuditLogRow[], total: count ?? 0 };
}

export class AuditService {
  static async auditCattleChange(
    cattleId: string,
    action: 'create' | 'update' | 'status_change' | 'delete',
    changes: Record<string, { from: unknown; to: unknown }>,
    actor: Pick<SafeUser, 'id' | 'email' | 'role'> | string
  ): Promise<void> {
    if (typeof actor === 'string') {
      await recordAudit({
        user_id: actor,
        action,
        entity_type: 'cattle',
        entity_id: cattleId,
        diff: changes,
      });
      return;
    }
    await recordAudit({
      actor,
      action,
      entity_type: 'cattle',
      entity_id: cattleId,
      diff: changes,
    });
  }

  static async getCattleAudit(cattleId: string) {
    const { rows } = await queryAudit({ entity_type: 'cattle', entity_id: cattleId, pageSize: 200 });
    return rows;
  }

  static async getGlobalAudit(limit: number = 100) {
    const { rows } = await queryAudit({ pageSize: limit });
    return rows;
  }
}
