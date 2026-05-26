'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button, Card, Skeleton, useToast } from '@/components/ui';
import { createCattleSchema } from '@/lib/validators';
import type { CreateCattleRequest } from '@/lib/validators';
import type { Cattle, SafeUser, Shed } from '@/lib/types';

interface CattleOption {
  id: string;
  code: string;
  name?: string;
  sex: 'macho' | 'hembra';
}

interface ShedOption {
  id: string;
  name: string;
  type?: string;
}

interface FormState {
  code: string;
  name: string;
  sex: 'hembra' | 'macho';
  birth_date: string;
  breed: string;
  color: string;
  weight_kg: string;
  shed_id: string;
  dam_id: string;
  sire_id: string;
  estimated_value: string;
  notes: string;
}

const INITIAL_STATE: FormState = {
  code: '',
  name: '',
  sex: 'hembra',
  birth_date: '',
  breed: '',
  color: '',
  weight_kg: '',
  shed_id: '',
  dam_id: '',
  sire_id: '',
  estimated_value: '',
  notes: '',
};

export default function NewCattlePage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [user, setUser] = useState<SafeUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [form, setForm] = useState<FormState>(INITIAL_STATE);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [sheds, setSheds] = useState<ShedOption[]>([]);
  const [cattleList, setCattleList] = useState<CattleOption[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(true);

  // Auth + permisos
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

  // Cargar opciones (sheds + cattle para padres)
  const loadOptions = useCallback(async () => {
    setOptionsLoading(true);
    try {
      const [shedsRes, cattleRes] = await Promise.all([
        fetch('/api/sheds'),
        fetch('/api/cattle'),
      ]);

      if (shedsRes.ok) {
        const sd = await shedsRes.json();
        const list: Shed[] = Array.isArray(sd) ? sd : sd.sheds ?? [];
        setSheds(list.map((s) => ({ id: s.id, name: s.name, type: s.type })));
      }

      if (cattleRes.ok) {
        const cd = await cattleRes.json();
        const list: Cattle[] = Array.isArray(cd) ? cd : cd.cattle ?? [];
        setCattleList(
          list.map((c) => ({ id: c.id, code: c.code, name: c.name, sex: c.sex })),
        );
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Error cargando opciones', 'error');
    } finally {
      setOptionsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (user) loadOptions();
  }, [user, loadOptions]);

  const dams = useMemo(() => cattleList.filter((c) => c.sex === 'hembra'), [cattleList]);
  const sires = useMemo(() => cattleList.filter((c) => c.sex === 'macho'), [cattleList]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((s) => ({ ...s, [key]: value }));
    if (fieldErrors[key as string]) {
      setFieldErrors((errs) => {
        const next = { ...errs };
        delete next[key as string];
        return next;
      });
    }
  }

  function buildPayload(): CreateCattleRequest {
    const payload: CreateCattleRequest = {
      code: form.code.trim(),
      sex: form.sex,
      birth_date: form.birth_date,
    };
    if (form.name.trim()) payload.name = form.name.trim();
    if (form.breed.trim()) payload.breed = form.breed.trim();
    if (form.color.trim()) payload.color = form.color.trim();
    if (form.weight_kg) {
      const w = parseFloat(form.weight_kg);
      if (!Number.isNaN(w)) payload.weight_kg = w;
    }
    if (form.shed_id) payload.shed_id = form.shed_id;
    if (form.dam_id) payload.dam_id = form.dam_id;
    if (form.sire_id) payload.sire_id = form.sire_id;
    if (form.estimated_value) {
      const v = parseFloat(form.estimated_value);
      if (!Number.isNaN(v)) payload.estimated_value = v;
    }
    if (form.notes.trim()) payload.notes = form.notes.trim();
    return payload;
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFieldErrors({});

    // Pre-checks de cliente
    const errors: Record<string, string> = {};
    if (!form.code.trim()) errors.code = 'Código requerido';
    if (!form.birth_date) errors.birth_date = 'Fecha de nacimiento requerida';
    if (!form.sex) errors.sex = 'Sexo requerido';

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      showToast('Revisa los campos requeridos', 'error');
      return;
    }

    const payload = buildPayload();

    // Zod
    const parsed = createCattleSchema.safeParse(payload);
    if (!parsed.success) {
      const zErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        zErrors[key] = issue.message;
      }
      setFieldErrors(zErrors);
      showToast('Datos inválidos', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/cattle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });

      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        const msg = json?.error ?? 'Error creando animal';
        showToast(msg, 'error');
        return;
      }

      showToast('Animal creado exitosamente', 'success');
      const created = json as Cattle;
      if (created?.id) {
        router.push(`/cattle/${created.id}`);
      } else {
        router.push('/cattle');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error creando animal', 'error');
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

  return (
    <AppLayout user={user}>
      <div className="space-y-5 max-w-4xl">
        <div>
          <Link
            href="/cattle"
            className="inline-flex items-center gap-1 text-xs text-[var(--ink-tertiary)] hover:text-[var(--ink-secondary)]"
          >
            <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            Volver a animales
          </Link>
        </div>

        <header>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">Nuevo animal</h1>
          <p className="text-sm text-[var(--ink-secondary)] mt-1">
            Registra un animal en el inventario. Los campos marcados con * son obligatorios.
          </p>
        </header>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Identificación */}
          <Card noPadding>
            <Card.Header>
              <div>
                <div className="text-sm font-medium text-[var(--ink-primary)]">Identificación</div>
                <div className="text-xs text-[var(--ink-secondary)] mt-0.5">Código, nombre, sexo y nacimiento.</div>
              </div>
            </Card.Header>
            <Card.Body>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Código" required error={fieldErrors.code}>
                  <input
                    type="text"
                    value={form.code}
                    onChange={(e) => update('code', e.target.value)}
                    placeholder="Ej: V001"
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
                    required
                  />
                </Field>

                <Field label="Nombre" error={fieldErrors.name}>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => update('name', e.target.value)}
                    placeholder="Nombre opcional"
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
                  />
                </Field>

                <Field label="Sexo" required error={fieldErrors.sex}>
                  <div className="flex items-center gap-4 h-9">
                    <label className="inline-flex items-center gap-2 text-sm text-[var(--ink-primary)] cursor-pointer">
                      <input
                        type="radio"
                        name="sex"
                        value="hembra"
                        checked={form.sex === 'hembra'}
                        onChange={() => update('sex', 'hembra')}
                        className="accent-[var(--accent-default)]"
                      />
                      Hembra
                    </label>
                    <label className="inline-flex items-center gap-2 text-sm text-[var(--ink-primary)] cursor-pointer">
                      <input
                        type="radio"
                        name="sex"
                        value="macho"
                        checked={form.sex === 'macho'}
                        onChange={() => update('sex', 'macho')}
                        className="accent-[var(--accent-default)]"
                      />
                      Macho
                    </label>
                  </div>
                </Field>

                <Field label="Fecha de nacimiento" required error={fieldErrors.birth_date}>
                  <input
                    type="date"
                    value={form.birth_date}
                    onChange={(e) => update('birth_date', e.target.value)}
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
                    required
                  />
                </Field>
              </div>
            </Card.Body>
          </Card>

          {/* Datos físicos */}
          <Card noPadding>
            <Card.Header>
              <div>
                <div className="text-sm font-medium text-[var(--ink-primary)]">Datos físicos</div>
                <div className="text-xs text-[var(--ink-secondary)] mt-0.5">Raza, color, peso, bodega y valor estimado.</div>
              </div>
            </Card.Header>
            <Card.Body>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Raza" error={fieldErrors.breed}>
                  <input
                    type="text"
                    value={form.breed}
                    onChange={(e) => update('breed', e.target.value)}
                    placeholder="Ej: Holstein"
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
                  />
                </Field>

                <Field label="Color" error={fieldErrors.color}>
                  <input
                    type="text"
                    value={form.color}
                    onChange={(e) => update('color', e.target.value)}
                    placeholder="Ej: Blanco y negro"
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
                    placeholder="Ej: 450.5"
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
                    placeholder="Ej: 2500000"
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] tabular-nums focus:outline-none focus:border-[var(--border-focus)]"
                  />
                </Field>

                <Field label="Bodega" error={fieldErrors.shed_id} className="md:col-span-2">
                  <select
                    value={form.shed_id}
                    onChange={(e) => update('shed_id', e.target.value)}
                    disabled={optionsLoading}
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)] disabled:opacity-60"
                  >
                    <option value="">{optionsLoading ? 'Cargando bodegas…' : 'Sin asignar'}</option>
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

          {/* Genealogía */}
          <Card noPadding>
            <Card.Header>
              <div>
                <div className="text-sm font-medium text-[var(--ink-primary)]">Genealogía</div>
                <div className="text-xs text-[var(--ink-secondary)] mt-0.5">Madre (hembra) y padre (macho), opcional.</div>
              </div>
            </Card.Header>
            <Card.Body>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Madre" error={fieldErrors.dam_id}>
                  <select
                    value={form.dam_id}
                    onChange={(e) => update('dam_id', e.target.value)}
                    disabled={optionsLoading}
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)] disabled:opacity-60"
                  >
                    <option value="">{optionsLoading ? 'Cargando…' : 'Sin asignar'}</option>
                    {dams.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code}
                        {c.name ? ` · ${c.name}` : ''}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Padre" error={fieldErrors.sire_id}>
                  <select
                    value={form.sire_id}
                    onChange={(e) => update('sire_id', e.target.value)}
                    disabled={optionsLoading}
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)] disabled:opacity-60"
                  >
                    <option value="">{optionsLoading ? 'Cargando…' : 'Sin asignar'}</option>
                    {sires.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code}
                        {c.name ? ` · ${c.name}` : ''}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </Card.Body>
          </Card>

          {/* Notas */}
          <Card noPadding>
            <Card.Header>
              <div>
                <div className="text-sm font-medium text-[var(--ink-primary)]">Notas</div>
                <div className="text-xs text-[var(--ink-secondary)] mt-0.5">Observaciones internas. Máx. 1000 caracteres.</div>
              </div>
            </Card.Header>
            <Card.Body>
              <Field label="Notas" error={fieldErrors.notes}>
                <textarea
                  value={form.notes}
                  onChange={(e) => update('notes', e.target.value)}
                  rows={4}
                  maxLength={1000}
                  placeholder="Observaciones adicionales…"
                  className="w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)] resize-y"
                />
                <div className="mt-1 text-[11px] text-[var(--ink-tertiary)] tabular-nums">
                  {form.notes.length}/1000
                </div>
              </Field>
            </Card.Body>
          </Card>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => router.back()}
              disabled={submitting}
            >
              Cancelar
            </Button>
            <Button type="submit" loading={submitting} disabled={submitting}>
              Crear animal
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
  className = '',
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      <span className="text-xs uppercase tracking-wide text-[var(--ink-tertiary)]">
        {label}
        {required && <span className="ml-0.5 text-[var(--danger)]">*</span>}
      </span>
      {children}
      {error && <span className="text-xs text-[var(--danger)] mt-0.5">{error}</span>}
    </label>
  );
}
