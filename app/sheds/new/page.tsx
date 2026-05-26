'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button, Card, Skeleton, useToast } from '@/components/ui';
import { createShedSchema } from '@/lib/validators';
import type { CreateShedRequest } from '@/lib/validators';
import type { SafeUser, ShedType } from '@/lib/types';

const SHED_TYPES: { value: ShedType; label: string }[] = [
  { value: 'pastizal', label: 'Pastizal' },
  { value: 'establo', label: 'Establo' },
  { value: 'corral', label: 'Corral' },
  { value: 'enfermería', label: 'Enfermería' },
  { value: 'parto', label: 'Parto' },
  { value: 'otro', label: 'Otro' },
];

interface FormState {
  name: string;
  type: ShedType;
  surface_m2: string;
  max_capacity: string;
}

const INITIAL_STATE: FormState = {
  name: '',
  type: 'pastizal',
  surface_m2: '',
  max_capacity: '',
};

export default function NewShedPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [user, setUser] = useState<SafeUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [form, setForm] = useState<FormState>(INITIAL_STATE);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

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

  function buildPayload(): CreateShedRequest {
    const payload: CreateShedRequest = {
      name: form.name.trim(),
      type: form.type,
      max_capacity: parseInt(form.max_capacity, 10),
    };
    if (form.surface_m2) {
      const s = parseFloat(form.surface_m2);
      if (!Number.isNaN(s)) payload.surface_m2 = s;
    }
    return payload;
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFieldErrors({});

    const errors: Record<string, string> = {};
    if (!form.name.trim()) errors.name = 'Nombre requerido';
    if (!form.max_capacity) errors.max_capacity = 'Capacidad máxima requerida';
    const capacityNum = parseInt(form.max_capacity, 10);
    if (form.max_capacity && (Number.isNaN(capacityNum) || capacityNum <= 0)) {
      errors.max_capacity = 'Capacidad debe ser un entero positivo';
    }
    if (form.surface_m2) {
      const s = parseFloat(form.surface_m2);
      if (Number.isNaN(s) || s <= 0) errors.surface_m2 = 'Superficie debe ser positiva';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      showToast('Revisa los campos requeridos', 'error');
      return;
    }

    const payload = buildPayload();
    const parsed = createShedSchema.safeParse(payload);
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
      const res = await fetch('/api/sheds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        showToast(json?.error ?? 'Error creando bodega', 'error');
        return;
      }

      showToast('Bodega creada exitosamente', 'success');
      router.push('/sheds');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error creando bodega', 'error');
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
      <div className="space-y-5 max-w-2xl">
        <div>
          <Link
            href="/sheds"
            className="inline-flex items-center gap-1 text-xs text-[var(--ink-tertiary)] hover:text-[var(--ink-secondary)]"
          >
            <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            Volver a bodegas
          </Link>
        </div>

        <header>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">Nueva bodega</h1>
          <p className="text-sm text-[var(--ink-secondary)] mt-1">
            Crea un pastizal, establo, corral u otra ubicación donde se alojan los animales.
          </p>
        </header>

        <form onSubmit={handleSubmit} noValidate>
          <Card noPadding>
            <Card.Header>
              <div>
                <div className="text-sm font-medium text-[var(--ink-primary)]">Datos de la bodega</div>
                <div className="text-xs text-[var(--ink-secondary)] mt-0.5">Identificación, tipo y capacidad.</div>
              </div>
            </Card.Header>
            <Card.Body>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Nombre" required error={fieldErrors.name} className="md:col-span-2">
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => update('name', e.target.value)}
                    placeholder="Ej: Potrero Norte"
                    required
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
                  />
                </Field>

                <Field label="Tipo" required error={fieldErrors.type}>
                  <select
                    value={form.type}
                    onChange={(e) => update('type', e.target.value as ShedType)}
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
                  >
                    {SHED_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Capacidad máxima" required error={fieldErrors.max_capacity}>
                  <input
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min="1"
                    value={form.max_capacity}
                    onChange={(e) => update('max_capacity', e.target.value)}
                    placeholder="Ej: 50"
                    required
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] tabular-nums focus:outline-none focus:border-[var(--border-focus)]"
                  />
                </Field>

                <Field label="Superficie (m²)" error={fieldErrors.surface_m2} className="md:col-span-2">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={form.surface_m2}
                    onChange={(e) => update('surface_m2', e.target.value)}
                    placeholder="Opcional"
                    className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] tabular-nums focus:outline-none focus:border-[var(--border-focus)]"
                  />
                </Field>
              </div>
            </Card.Body>
            <Card.Footer>
              <Button
                type="button"
                variant="ghost"
                onClick={() => router.back()}
                disabled={submitting}
              >
                Cancelar
              </Button>
              <Button type="submit" loading={submitting} disabled={submitting}>
                Crear bodega
              </Button>
            </Card.Footer>
          </Card>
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
