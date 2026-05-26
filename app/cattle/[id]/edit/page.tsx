'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button, Card, Skeleton, useToast } from '@/components/ui';
import { updateCattleSchema } from '@/lib/validators';
import type { UpdateCattleRequest } from '@/lib/validators';
import type { CattleWithDetails, SafeUser, Shed } from '@/lib/types';

interface ShedOption {
  id: string;
  name: string;
  type?: string;
}

interface FormState {
  name: string;
  breed: string;
  color: string;
  weight_kg: string;
  shed_id: string;
  estimated_value: string;
  notes: string;
}

export default function EditCattlePage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  const { showToast } = useToast();

  const [user, setUser] = useState<SafeUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [cattle, setCattle] = useState<CattleWithDetails | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [sheds, setSheds] = useState<ShedOption[]>([]);
  const [loading, setLoading] = useState(true);

  // Auth
  useEffect(() => {
    let active = true;
    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then((d) => {
        if (!active) return;
        const role = d.user?.role;
        if (role !== 'admin' && role !== 'veterinario') {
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

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [cattleRes, shedsRes] = await Promise.all([fetch(`/api/cattle/${id}`), fetch('/api/sheds')]);

      if (!cattleRes.ok) throw new Error('Animal no encontrado');
      const c = (await cattleRes.json()) as CattleWithDetails;
      setCattle(c);
      setForm({
        name: c.name ?? '',
        breed: c.breed ?? '',
        color: c.color ?? '',
        weight_kg: c.weight_kg != null ? String(c.weight_kg) : '',
        shed_id: c.shed_id ?? '',
        estimated_value: c.estimated_value != null ? String(c.estimated_value) : '',
        notes: c.notes ?? '',
      });

      if (shedsRes.ok) {
        const sd = await shedsRes.json();
        const list: Shed[] = Array.isArray(sd) ? sd : sd.sheds ?? [];
        setSheds(list.map((s) => ({ id: s.id, name: s.name, type: s.type })));
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Error', 'error');
      router.push('/cattle');
    } finally {
      setLoading(false);
    }
  }, [id, router, showToast]);

  useEffect(() => {
    if (user) loadData();
  }, [user, loadData]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((s) => (s ? { ...s, [key]: value } : s));
    if (fieldErrors[key as string]) {
      setFieldErrors((errs) => {
        const next = { ...errs };
        delete next[key as string];
        return next;
      });
    }
  }

  function buildPayload(): UpdateCattleRequest {
    if (!form || !cattle) return {};
    const payload: UpdateCattleRequest = {};
    const trimmed = form.name.trim();
    if (trimmed !== (cattle.name ?? '')) payload.name = trimmed || undefined;
    if (form.breed.trim() !== (cattle.breed ?? '')) payload.breed = form.breed.trim() || undefined;
    if (form.color.trim() !== (cattle.color ?? '')) payload.color = form.color.trim() || undefined;
    if (form.weight_kg !== (cattle.weight_kg != null ? String(cattle.weight_kg) : '')) {
      const w = parseFloat(form.weight_kg);
      if (!Number.isNaN(w)) payload.weight_kg = w;
    }
    if (form.shed_id !== (cattle.shed_id ?? '')) {
      payload.shed_id = form.shed_id || undefined;
    }
    if (form.estimated_value !== (cattle.estimated_value != null ? String(cattle.estimated_value) : '')) {
      const v = parseFloat(form.estimated_value);
      if (!Number.isNaN(v)) payload.estimated_value = v;
    }
    if (form.notes.trim() !== (cattle.notes ?? '')) payload.notes = form.notes.trim() || undefined;
    return payload;
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFieldErrors({});

    const payload = buildPayload();
    if (Object.keys(payload).length === 0) {
      showToast('No hay cambios para guardar', 'info');
      return;
    }

    const parsed = updateCattleSchema.safeParse(payload);
    if (!parsed.success) {
      const z: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        z[key] = issue.message;
      }
      setFieldErrors(z);
      showToast('Datos inválidos', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/cattle/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json?.error ?? 'Error guardando', 'error');
        return;
      }
      showToast('Animal actualizado', 'success');
      router.push(`/cattle/${id}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error guardando', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-base)]">
        <Skeleton variant="rect" width="320px" height="48px" />
      </div>
    );
  }

  if (loading || !cattle || !form) {
    return (
      <AppLayout user={user}>
        <div className="space-y-3">
          <Skeleton variant="rect" height="64px" />
          <Skeleton variant="rect" height="200px" />
          <Skeleton variant="rect" height="240px" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout user={user}>
      <div className="space-y-5 max-w-3xl">
        <div>
          <Link
            href={`/cattle/${id}`}
            className="inline-flex items-center gap-1 text-xs text-[var(--ink-tertiary)] hover:text-[var(--ink-secondary)]"
          >
            <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            Volver a la ficha
          </Link>
        </div>

        <header>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
            Editar {cattle.name ?? cattle.code}
          </h1>
          <p className="text-sm text-[var(--ink-secondary)] mt-1">
            <span className="font-mono text-xs">{cattle.code}</span> · solo se editan datos mutables. Para cambiar
            sexo, fecha de nacimiento o genealogía, contacta un administrador.
          </p>
        </header>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Card noPadding>
            <Card.Header>
              <div>
                <div className="text-sm font-medium text-[var(--ink-primary)]">Identificación</div>
                <div className="text-xs text-[var(--ink-secondary)] mt-0.5">Nombre y datos físicos.</div>
              </div>
            </Card.Header>
            <Card.Body>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Nombre" error={fieldErrors.name}>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => update('name', e.target.value)}
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
                  />
                </Field>
                <Field label="Raza" error={fieldErrors.breed}>
                  <input
                    type="text"
                    value={form.breed}
                    onChange={(e) => update('breed', e.target.value)}
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
                  />
                </Field>
                <Field label="Color" error={fieldErrors.color}>
                  <input
                    type="text"
                    value={form.color}
                    onChange={(e) => update('color', e.target.value)}
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
                  />
                </Field>
                <Field label="Peso (kg)" error={fieldErrors.weight_kg}>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min="0"
                    value={form.weight_kg}
                    onChange={(e) => update('weight_kg', e.target.value)}
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] tabular-nums focus:outline-none focus:border-[var(--border-focus)]"
                  />
                </Field>
                <Field label="Valor estimado" error={fieldErrors.estimated_value}>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={form.estimated_value}
                    onChange={(e) => update('estimated_value', e.target.value)}
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] tabular-nums focus:outline-none focus:border-[var(--border-focus)]"
                  />
                </Field>
                <Field label="Bodega" error={fieldErrors.shed_id}>
                  <select
                    value={form.shed_id}
                    onChange={(e) => update('shed_id', e.target.value)}
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
                  >
                    <option value="">Sin asignar</option>
                    {sheds.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                        {s.type ? ` · ${s.type}` : ''}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </Card.Body>
          </Card>

          <Card noPadding>
            <Card.Header>
              <div>
                <div className="text-sm font-medium text-[var(--ink-primary)]">Notas</div>
                <div className="text-xs text-[var(--ink-secondary)] mt-0.5">Observaciones libres.</div>
              </div>
            </Card.Header>
            <Card.Body>
              <textarea
                value={form.notes}
                onChange={(e) => update('notes', e.target.value)}
                rows={4}
                maxLength={1000}
                className="w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
                placeholder="Observaciones del animal..."
              />
              <div className="mt-1 text-xs text-[var(--ink-tertiary)] text-right">{form.notes.length}/1000</div>
            </Card.Body>
          </Card>

          <div className="flex items-center justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => router.back()} disabled={submitting}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              Guardar cambios
            </Button>
          </div>
        </form>
      </div>
    </AppLayout>
  );
}

function Field({
  label,
  required,
  error,
  children,
  className = '',
}: {
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      <span className="text-xs font-medium text-[var(--ink-tertiary)] uppercase tracking-wide">
        {label}
        {required && <span className="text-[var(--danger)] ml-0.5">*</span>}
      </span>
      {children}
      {error && <span className="text-xs text-[var(--danger)]">{error}</span>}
    </label>
  );
}
