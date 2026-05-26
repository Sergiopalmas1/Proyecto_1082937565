'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  Skeleton,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
} from '@/components/ui';
import type { SafeUser } from '@/lib/types';

interface AuditRow {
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

interface AuditResponse {
  rows: AuditRow[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

const ENTITY_TYPES = ['', 'cattle', 'sheds', 'milk', 'vaccinations', 'users', 'system', 'system_config'];
const ACTIONS = ['', 'create', 'update', 'delete', 'status_change', 'login', 'password_change', 'photo_upload', 'config_change'];

function actionBadgeVariant(action: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'accent' {
  if (action === 'create' || action === 'login') return 'success';
  if (action === 'update' || action === 'photo_upload' || action === 'config_change') return 'info';
  if (action === 'delete') return 'danger';
  if (action === 'status_change') return 'warning';
  return 'neutral';
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('es-CO', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export default function AuditPage() {
  const router = useRouter();
  const [user, setUser] = useState<SafeUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [data, setData] = useState<AuditResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AuditRow | null>(null);

  const [filters, setFilters] = useState({
    entity_type: '',
    action: '',
    from: '',
    to: '',
    page: 1,
    pageSize: 50,
  });

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then((d) => {
        if (!active) return;
        if (d.user?.role !== 'admin') {
          router.push('/dashboard');
          return;
        }
        setUser(d.user);
      })
      .catch(() => router.push('/login'))
      .finally(() => active && setAuthLoading(false));
    return () => {
      active = false;
    };
  }, [router]);

  const loadAudit = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (filters.entity_type) params.set('entity_type', filters.entity_type);
      if (filters.action) params.set('action', filters.action);
      if (filters.from) params.set('from', filters.from);
      if (filters.to) params.set('to', filters.to);
      params.set('page', String(filters.page));
      params.set('pageSize', String(filters.pageSize));

      const res = await fetch(`/api/audit?${params.toString()}`);
      if (!res.ok) throw new Error('Error cargando auditoría');
      const json = (await res.json()) as AuditResponse;
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    if (user) loadAudit();
  }, [user, loadAudit]);

  const pageInfo = useMemo(() => {
    if (!data) return '';
    const from = (data.page - 1) * data.pageSize + 1;
    const to = Math.min(from + data.rows.length - 1, data.total);
    return `${from.toLocaleString()}-${to.toLocaleString()} de ${data.total.toLocaleString()}`;
  }, [data]);

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-base)]">
        <Skeleton variant="rect" width="320px" height="48px" />
      </div>
    );
  }

  return (
    <AppLayout user={user}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">Auditoría</h1>
          <p className="text-sm text-[var(--ink-secondary)] mt-1">Registro inmutable de cambios y eventos del sistema.</p>
        </div>

        <Card className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
            <Field label="Entidad">
              <Select
                value={filters.entity_type}
                onChange={(v) => setFilters((s) => ({ ...s, entity_type: v, page: 1 }))}
                options={ENTITY_TYPES.map((e) => ({ value: e, label: e || 'Todas' }))}
              />
            </Field>
            <Field label="Acción">
              <Select
                value={filters.action}
                onChange={(v) => setFilters((s) => ({ ...s, action: v, page: 1 }))}
                options={ACTIONS.map((a) => ({ value: a, label: a || 'Todas' }))}
              />
            </Field>
            <Field label="Desde">
              <Input
                type="date"
                value={filters.from}
                onChange={(v) => setFilters((s) => ({ ...s, from: v, page: 1 }))}
              />
            </Field>
            <Field label="Hasta">
              <Input
                type="date"
                value={filters.to}
                onChange={(v) => setFilters((s) => ({ ...s, to: v, page: 1 }))}
              />
            </Field>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={loadAudit} disabled={loading}>
                Aplicar
              </Button>
              <Button
                variant="ghost"
                onClick={() => setFilters({ entity_type: '', action: '', from: '', to: '', page: 1, pageSize: 50 })}
                disabled={loading}
              >
                Limpiar
              </Button>
            </div>
          </div>
        </Card>

        <Card>
          {loading ? (
            <div className="p-4 space-y-2">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} variant="rect" height="48px" />
              ))}
            </div>
          ) : error ? (
            <div className="p-8 text-center text-[var(--danger)]">{error}</div>
          ) : !data || data.rows.length === 0 ? (
            <EmptyState
              title="Sin eventos"
              description="No hay registros que coincidan con los filtros."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table density="compact">
                  <TableHead>
                    <TableRow>
                      <TableHeaderCell>Cuándo</TableHeaderCell>
                      <TableHeaderCell>Quién</TableHeaderCell>
                      <TableHeaderCell>Acción</TableHeaderCell>
                      <TableHeaderCell>Entidad</TableHeaderCell>
                      <TableHeaderCell>ID</TableHeaderCell>
                      <TableHeaderCell>Detalle</TableHeaderCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {data.rows.map((row) => (
                      <TableRow key={row.id} onClick={() => setSelected(row)} className="cursor-pointer">
                        <TableCell className="font-mono text-xs whitespace-nowrap">{formatDateTime(row.occurred_at)}</TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="text-sm">{row.actor_email}</span>
                            <span className="text-xs text-[var(--ink-tertiary)]">{row.actor_role}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={actionBadgeVariant(row.action)}>{row.action}</Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs">{row.entity_type}</TableCell>
                        <TableCell className="font-mono text-xs text-[var(--ink-tertiary)] truncate max-w-[180px]">
                          {row.entity_id ?? '—'}
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="xs">
                            Ver diff →
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--border-default)]">
                <span className="text-xs text-[var(--ink-secondary)]">{pageInfo}</span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={filters.page <= 1 || loading}
                    onClick={() => setFilters((s) => ({ ...s, page: s.page - 1 }))}
                  >
                    ← Anterior
                  </Button>
                  <span className="text-xs text-[var(--ink-secondary)] tabular-nums px-2">
                    Página {data.page} / {data.pageCount || 1}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={filters.page >= data.pageCount || loading}
                    onClick={() => setFilters((s) => ({ ...s, page: s.page + 1 }))}
                  >
                    Siguiente →
                  </Button>
                </div>
              </div>
            </>
          )}
        </Card>
      </div>

      <Drawer open={!!selected} onClose={() => setSelected(null)} title="Detalle del evento" size="md">
        {selected && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <KV label="Cuándo" value={formatDateTime(selected.occurred_at)} />
              <KV label="Acción" value={selected.action} />
              <KV label="Actor" value={`${selected.actor_email} (${selected.actor_role})`} />
              <KV label="Entidad" value={`${selected.entity_type}${selected.entity_id ? ` · ${selected.entity_id}` : ''}`} />
            </div>
            {selected.diff && (
              <div>
                <div className="text-xs uppercase tracking-wide text-[var(--ink-tertiary)] mb-2">Diff</div>
                <pre className="text-xs bg-[var(--bg-subtle)] rounded-md p-3 overflow-x-auto font-mono whitespace-pre-wrap">
                  {JSON.stringify(selected.diff, null, 2)}
                </pre>
              </div>
            )}
            {selected.metadata && Object.keys(selected.metadata).length > 0 && (
              <div>
                <div className="text-xs uppercase tracking-wide text-[var(--ink-tertiary)] mb-2">Metadata</div>
                <pre className="text-xs bg-[var(--bg-subtle)] rounded-md p-3 overflow-x-auto font-mono whitespace-pre-wrap">
                  {JSON.stringify(selected.metadata, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </AppLayout>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs uppercase tracking-wide text-[var(--ink-tertiary)]">{label}</span>
      {children}
    </label>
  );
}

function Select({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-9 rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-2 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function Input({ value, onChange, type = 'text' }: { value: string; onChange: (v: string) => void; type?: string }) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-9 rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-2 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
    />
  );
}

function KV({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-[var(--ink-tertiary)]">{label}</div>
      <div className="text-sm text-[var(--ink-primary)] break-all">{value}</div>
    </div>
  );
}
