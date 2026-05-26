'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, Search } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  useToast,
} from '@/components/ui';
import { createVaccinationSchema, massVaccinationSchema } from '@/lib/validators';
import type {
  CreateVaccinationRequest,
  MassVaccinationRequest as ZodMassRequest,
} from '@/lib/validators';
import type { Cattle, MassVaccinationResult, SafeUser, VaccineType } from '@/lib/types';

interface CattleOption {
  id: string;
  code: string;
  name?: string;
  sex: 'macho' | 'hembra';
}

type TabId = 'individual' | 'mass';

interface IndividualState {
  cattle_id: string;
  vaccine_type_id: string;
  applied_date: string;
  dose: string;
  notes: string;
}

const INITIAL_INDIVIDUAL: IndividualState = {
  cattle_id: '',
  vaccine_type_id: '',
  applied_date: '',
  dose: '',
  notes: '',
};

interface MassState {
  vaccine_type_id: string;
  applied_date: string;
  dose: string;
  notes: string;
}

const INITIAL_MASS: MassState = {
  vaccine_type_id: '',
  applied_date: '',
  dose: '',
  notes: '',
};

export default function NewVaccinationPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [user, setUser] = useState<SafeUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [tab, setTab] = useState<TabId>('individual');

  const [cattleOptions, setCattleOptions] = useState<CattleOption[]>([]);
  const [vaccineTypes, setVaccineTypes] = useState<VaccineType[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(true);

  // Individual
  const [individual, setIndividual] = useState<IndividualState>(INITIAL_INDIVIDUAL);
  const [individualErrors, setIndividualErrors] = useState<Record<string, string>>({});
  const [submittingIndividual, setSubmittingIndividual] = useState(false);

  // Mass
  const [mass, setMass] = useState<MassState>(INITIAL_MASS);
  const [massErrors, setMassErrors] = useState<Record<string, string>>({});
  const [selectedCattleIds, setSelectedCattleIds] = useState<Set<string>>(new Set());
  const [filterText, setFilterText] = useState('');
  const [submittingMass, setSubmittingMass] = useState(false);
  const [lastMassResult, setLastMassResult] = useState<MassVaccinationResult | null>(null);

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

  const loadOptions = useCallback(async () => {
    setOptionsLoading(true);
    try {
      const [cRes, vRes] = await Promise.all([
        fetch('/api/cattle'),
        fetch('/api/vaccine-types'),
      ]);

      if (cRes.ok) {
        const cd = await cRes.json();
        const list: Cattle[] = Array.isArray(cd) ? cd : cd.cattle ?? [];
        setCattleOptions(
          list
            .filter((c) => c.status === 'activo')
            .map((c) => ({ id: c.id, code: c.code, name: c.name, sex: c.sex })),
        );
      }

      if (vRes.ok) {
        const vd = await vRes.json();
        const list: VaccineType[] = vd?.vaccine_types ?? [];
        setVaccineTypes(list.filter((v) => v.is_active));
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

  // Vacuna seleccionada para validaciones (allowed_sex)
  const selectedVaccineIndividual = useMemo(
    () => vaccineTypes.find((v) => v.id === individual.vaccine_type_id),
    [vaccineTypes, individual.vaccine_type_id],
  );
  const selectedVaccineMass = useMemo(
    () => vaccineTypes.find((v) => v.id === mass.vaccine_type_id),
    [vaccineTypes, mass.vaccine_type_id],
  );

  // ---------- Individual ----------
  function updateIndividual<K extends keyof IndividualState>(key: K, value: IndividualState[K]) {
    setIndividual((s) => ({ ...s, [key]: value }));
    if (individualErrors[key as string]) {
      setIndividualErrors((errs) => {
        const next = { ...errs };
        delete next[key as string];
        return next;
      });
    }
  }

  function buildIndividualPayload(): CreateVaccinationRequest {
    const payload: CreateVaccinationRequest = {
      cattle_id: individual.cattle_id,
      vaccine_type_id: individual.vaccine_type_id,
      applied_date: individual.applied_date,
    };
    if (individual.dose.trim()) payload.dose = individual.dose.trim();
    if (individual.notes.trim()) payload.notes = individual.notes.trim();
    return payload;
  }

  async function handleIndividualSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIndividualErrors({});

    const errors: Record<string, string> = {};
    if (!individual.cattle_id) errors.cattle_id = 'Selecciona un animal';
    if (!individual.vaccine_type_id) errors.vaccine_type_id = 'Selecciona el tipo de vacuna';
    if (!individual.applied_date) errors.applied_date = 'Fecha de aplicación requerida';

    if (Object.keys(errors).length > 0) {
      setIndividualErrors(errors);
      showToast('Revisa los campos requeridos', 'error');
      return;
    }

    const payload = buildIndividualPayload();
    const parsed = createVaccinationSchema.safeParse(payload);
    if (!parsed.success) {
      const zErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        zErrors[key] = issue.message;
      }
      setIndividualErrors(zErrors);
      showToast('Datos inválidos', 'error');
      return;
    }

    setSubmittingIndividual(true);
    try {
      const res = await fetch('/api/vaccinations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        showToast(json?.error ?? 'Error registrando vacunación', 'error');
        return;
      }

      showToast('Vacunación registrada exitosamente', 'success');
      setIndividual(INITIAL_INDIVIDUAL);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error registrando vacunación', 'error');
    } finally {
      setSubmittingIndividual(false);
    }
  }

  // ---------- Mass ----------
  function updateMass<K extends keyof MassState>(key: K, value: MassState[K]) {
    setMass((s) => ({ ...s, [key]: value }));
    if (massErrors[key as string]) {
      setMassErrors((errs) => {
        const next = { ...errs };
        delete next[key as string];
        return next;
      });
    }
  }

  // Filtra animales por sexo permitido por la vacuna seleccionada
  const massEligible = useMemo(() => {
    const allowed = selectedVaccineMass?.allowed_sex;
    return cattleOptions.filter((c) => (allowed ? c.sex === allowed : true));
  }, [cattleOptions, selectedVaccineMass]);

  const filteredMassEligible = useMemo(() => {
    if (!filterText.trim()) return massEligible;
    const q = filterText.trim().toLowerCase();
    return massEligible.filter(
      (c) => c.code.toLowerCase().includes(q) || (c.name?.toLowerCase().includes(q) ?? false),
    );
  }, [massEligible, filterText]);

  function toggleSelect(id: string) {
    setSelectedCattleIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAllVisible() {
    setSelectedCattleIds((prev) => {
      const next = new Set(prev);
      filteredMassEligible.forEach((c) => next.add(c.id));
      return next;
    });
  }

  function clearSelection() {
    setSelectedCattleIds(new Set());
  }

  function buildMassPayload(): ZodMassRequest {
    const payload: ZodMassRequest = {
      cattle_ids: Array.from(selectedCattleIds),
      vaccine_type_id: mass.vaccine_type_id,
      applied_date: mass.applied_date,
    };
    if (mass.dose.trim()) payload.dose = mass.dose.trim();
    if (mass.notes.trim()) payload.notes = mass.notes.trim();
    return payload;
  }

  async function handleMassSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMassErrors({});
    setLastMassResult(null);

    const errors: Record<string, string> = {};
    if (selectedCattleIds.size === 0) errors.cattle_ids = 'Selecciona al menos un animal';
    if (!mass.vaccine_type_id) errors.vaccine_type_id = 'Selecciona el tipo de vacuna';
    if (!mass.applied_date) errors.applied_date = 'Fecha de aplicación requerida';

    if (Object.keys(errors).length > 0) {
      setMassErrors(errors);
      showToast('Revisa los campos requeridos', 'error');
      return;
    }

    const payload = buildMassPayload();
    const parsed = massVaccinationSchema.safeParse(payload);
    if (!parsed.success) {
      const zErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        zErrors[key] = issue.message;
      }
      setMassErrors(zErrors);
      showToast('Datos inválidos', 'error');
      return;
    }

    setSubmittingMass(true);
    try {
      const res = await fetch('/api/vaccinations/mass', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        showToast(json?.error ?? 'Error en vacunación masiva', 'error');
        return;
      }

      const result: MassVaccinationResult = json?.result ?? json;
      setLastMassResult(result);

      const applied = result?.total_applied ?? result?.applied?.length ?? 0;
      const skipped = result?.skipped?.length ?? 0;
      showToast(
        `Aplicadas: ${applied}${skipped > 0 ? ` · Saltados: ${skipped}` : ''}`,
        applied > 0 ? 'success' : 'info',
      );

      // Reset parcial — mantener vacuna/fecha para registrar más
      setSelectedCattleIds(new Set());
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error en vacunación masiva', 'error');
    } finally {
      setSubmittingMass(false);
    }
  }

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-base)]">
        <Skeleton variant="rect" width="320px" height="48px" />
      </div>
    );
  }

  const individualEligible = cattleOptions.filter((c) =>
    selectedVaccineIndividual?.allowed_sex ? c.sex === selectedVaccineIndividual.allowed_sex : true,
  );

  return (
    <AppLayout user={user}>
      <div className="space-y-5 max-w-5xl">
        <div>
          <Link
            href="/vaccinations"
            className="inline-flex items-center gap-1 text-xs text-[var(--ink-tertiary)] hover:text-[var(--ink-secondary)]"
          >
            <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            Volver a vacunaciones
          </Link>
        </div>

        <header>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">Nueva vacunación</h1>
          <p className="text-sm text-[var(--ink-secondary)] mt-1">
            Registra una aplicación individual o aplica una misma vacuna a varios animales al mismo tiempo.
          </p>
        </header>

        <Tabs value={tab} onChange={(v) => setTab(v as TabId)}>
          <TabsList>
            <TabsTrigger value="individual">Individual</TabsTrigger>
            <TabsTrigger value="mass">Masiva</TabsTrigger>
          </TabsList>

          {/* INDIVIDUAL */}
          <TabsContent value="individual">
            <form onSubmit={handleIndividualSubmit} noValidate className="mt-4">
              <Card noPadding>
                <Card.Header>
                  <div>
                    <div className="text-sm font-medium text-[var(--ink-primary)]">Aplicación individual</div>
                    <div className="text-xs text-[var(--ink-secondary)] mt-0.5">
                      Selecciona un animal y registra los datos de la vacuna aplicada.
                    </div>
                  </div>
                </Card.Header>
                <Card.Body>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Field label="Animal" required error={individualErrors.cattle_id}>
                      <select
                        value={individual.cattle_id}
                        onChange={(e) => updateIndividual('cattle_id', e.target.value)}
                        disabled={optionsLoading}
                        className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)] disabled:opacity-60"
                      >
                        <option value="">{optionsLoading ? 'Cargando…' : 'Selecciona animal'}</option>
                        {individualEligible.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.code}
                            {c.name ? ` · ${c.name}` : ''} · {c.sex}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="Tipo de vacuna" required error={individualErrors.vaccine_type_id}>
                      <select
                        value={individual.vaccine_type_id}
                        onChange={(e) => updateIndividual('vaccine_type_id', e.target.value)}
                        disabled={optionsLoading}
                        className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)] disabled:opacity-60"
                      >
                        <option value="">{optionsLoading ? 'Cargando…' : 'Selecciona vacuna'}</option>
                        {vaccineTypes.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name}
                            {v.is_mandatory ? ' · obligatoria' : ''}
                            {v.allowed_sex ? ` · ${v.allowed_sex}` : ''}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="Fecha de aplicación" required error={individualErrors.applied_date}>
                      <input
                        type="date"
                        value={individual.applied_date}
                        onChange={(e) => updateIndividual('applied_date', e.target.value)}
                        required
                        className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
                      />
                    </Field>

                    <Field label="Dosis" error={individualErrors.dose}>
                      <input
                        type="text"
                        value={individual.dose}
                        onChange={(e) => updateIndividual('dose', e.target.value)}
                        placeholder="Ej: 5 ml o 1ra dosis"
                        maxLength={30}
                        className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
                      />
                    </Field>

                    <Field label="Notas" error={individualErrors.notes} className="md:col-span-2">
                      <textarea
                        value={individual.notes}
                        onChange={(e) => updateIndividual('notes', e.target.value)}
                        rows={3}
                        maxLength={1000}
                        placeholder="Observaciones…"
                        className="w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)] resize-y"
                      />
                    </Field>
                  </div>
                </Card.Body>
                <Card.Footer>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => router.back()}
                    disabled={submittingIndividual}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" loading={submittingIndividual} disabled={submittingIndividual}>
                    Registrar vacunación
                  </Button>
                </Card.Footer>
              </Card>
            </form>
          </TabsContent>

          {/* MASIVA */}
          <TabsContent value="mass">
            <form onSubmit={handleMassSubmit} noValidate className="mt-4 space-y-4">
              <Card noPadding>
                <Card.Header>
                  <div>
                    <div className="text-sm font-medium text-[var(--ink-primary)]">Datos de la vacunación masiva</div>
                    <div className="text-xs text-[var(--ink-secondary)] mt-0.5">
                      Se aplicará a todos los animales seleccionados que cumplan las reglas.
                    </div>
                  </div>
                </Card.Header>
                <Card.Body>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Field label="Tipo de vacuna" required error={massErrors.vaccine_type_id}>
                      <select
                        value={mass.vaccine_type_id}
                        onChange={(e) => updateMass('vaccine_type_id', e.target.value)}
                        disabled={optionsLoading}
                        className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)] disabled:opacity-60"
                      >
                        <option value="">{optionsLoading ? 'Cargando…' : 'Selecciona vacuna'}</option>
                        {vaccineTypes.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name}
                            {v.is_mandatory ? ' · obligatoria' : ''}
                            {v.allowed_sex ? ` · ${v.allowed_sex}` : ''}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="Fecha de aplicación" required error={massErrors.applied_date}>
                      <input
                        type="date"
                        value={mass.applied_date}
                        onChange={(e) => updateMass('applied_date', e.target.value)}
                        required
                        className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
                      />
                    </Field>

                    <Field label="Dosis" error={massErrors.dose}>
                      <input
                        type="text"
                        value={mass.dose}
                        onChange={(e) => updateMass('dose', e.target.value)}
                        placeholder="Ej: 5 ml"
                        maxLength={30}
                        className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
                      />
                    </Field>

                    <Field label="Notas" error={massErrors.notes}>
                      <input
                        type="text"
                        value={mass.notes}
                        onChange={(e) => updateMass('notes', e.target.value)}
                        placeholder="Observaciones…"
                        maxLength={1000}
                        className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
                      />
                    </Field>
                  </div>
                </Card.Body>
              </Card>

              <Card noPadding>
                <Card.Header>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--ink-primary)]">
                      Seleccionar animales
                      {selectedVaccineMass?.allowed_sex && (
                        <Badge variant="info" size="sm" className="ml-2">
                          Solo {selectedVaccineMass.allowed_sex}
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs text-[var(--ink-secondary)] mt-0.5">
                      {selectedCattleIds.size} seleccionado{selectedCattleIds.size === 1 ? '' : 's'} ·{' '}
                      {filteredMassEligible.length} visible{filteredMassEligible.length === 1 ? '' : 's'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={clearSelection}
                      disabled={selectedCattleIds.size === 0}
                    >
                      Limpiar
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={selectAllVisible}
                      disabled={filteredMassEligible.length === 0}
                    >
                      Seleccionar visibles
                    </Button>
                  </div>
                </Card.Header>
                <Card.Body>
                  <div className="mb-3 relative">
                    <Search
                      className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-tertiary)]"
                      strokeWidth={1.5}
                    />
                    <input
                      type="search"
                      value={filterText}
                      onChange={(e) => setFilterText(e.target.value)}
                      placeholder="Filtrar por código o nombre…"
                      className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] pl-8 pr-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
                    />
                  </div>

                  {massErrors.cattle_ids && (
                    <div className="mb-2 text-xs text-[var(--danger)]">{massErrors.cattle_ids}</div>
                  )}

                  {optionsLoading ? (
                    <div className="space-y-2">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <Skeleton key={i} variant="rect" height="32px" />
                      ))}
                    </div>
                  ) : filteredMassEligible.length === 0 ? (
                    <EmptyState
                      title="Sin animales"
                      description={
                        selectedVaccineMass?.allowed_sex
                          ? `No hay animales ${selectedVaccineMass.allowed_sex}s activos que coincidan.`
                          : 'No hay animales activos que coincidan con la búsqueda.'
                      }
                    />
                  ) : (
                    <ul className="max-h-[360px] overflow-auto divide-y divide-[var(--border-default)] rounded-md border border-[var(--border-default)]">
                      {filteredMassEligible.map((c) => {
                        const checked = selectedCattleIds.has(c.id);
                        return (
                          <li key={c.id}>
                            <label
                              className={
                                'flex items-center gap-3 px-3 py-2 cursor-pointer text-sm ' +
                                'hover:bg-[var(--surface-hover)] transition-colors ' +
                                (checked ? 'bg-[var(--accent-subtle)]' : '')
                              }
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSelect(c.id)}
                                className="accent-[var(--accent-default)]"
                              />
                              <span className="font-mono text-xs text-[var(--ink-tertiary)] w-16">{c.code}</span>
                              <span className="text-[var(--ink-primary)] flex-1 truncate">
                                {c.name ?? '—'}
                              </span>
                              <Badge variant={c.sex === 'hembra' ? 'success' : 'info'} size="sm">
                                {c.sex}
                              </Badge>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </Card.Body>
                <Card.Footer>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => router.back()}
                    disabled={submittingMass}
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="submit"
                    loading={submittingMass}
                    disabled={submittingMass || selectedCattleIds.size === 0}
                  >
                    Aplicar a {selectedCattleIds.size} animal{selectedCattleIds.size === 1 ? '' : 'es'}
                  </Button>
                </Card.Footer>
              </Card>

              {/* Resultado última corrida */}
              {lastMassResult && (
                <Card noPadding>
                  <Card.Header>
                    <div>
                      <div className="text-sm font-medium text-[var(--ink-primary)]">Resultado</div>
                      <div className="text-xs text-[var(--ink-secondary)] mt-0.5">
                        {lastMassResult.total_applied} aplicadas de {lastMassResult.total_requested} solicitadas.
                      </div>
                    </div>
                  </Card.Header>
                  <Card.Body>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <Stat label="Solicitadas" value={lastMassResult.total_requested ?? 0} />
                      <Stat label="Aplicadas" value={lastMassResult.total_applied ?? 0} tone="success" />
                      <Stat
                        label="Saltadas"
                        value={lastMassResult.skipped?.length ?? 0}
                        tone={lastMassResult.skipped?.length ? 'warning' : 'neutral'}
                      />
                    </div>

                    {lastMassResult.skipped && lastMassResult.skipped.length > 0 && (
                      <div className="mt-4">
                        <h3 className="text-xs uppercase tracking-wide text-[var(--ink-tertiary)] mb-2">
                          Animales saltados
                        </h3>
                        <ul className="space-y-1.5">
                          {lastMassResult.skipped.map((s) => (
                            <li
                              key={`${s.cattle_id}-${s.reason}`}
                              className="flex items-start gap-2 text-sm"
                            >
                              <Badge variant="warning" size="sm">
                                {s.cattle_code}
                              </Badge>
                              <span className="text-[var(--ink-secondary)]">{s.reason}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </Card.Body>
                </Card>
              )}
            </form>
          </TabsContent>
        </Tabs>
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

function Stat({
  label,
  value,
  tone = 'neutral',
}: {
  label: string;
  value: number;
  tone?: 'success' | 'warning' | 'neutral';
}) {
  const toneCls =
    tone === 'success'
      ? 'text-[var(--success)]'
      : tone === 'warning'
      ? 'text-[var(--warning)]'
      : 'text-[var(--ink-primary)]';
  return (
    <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3">
      <div className="text-xs uppercase tracking-wide text-[var(--ink-tertiary)]">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${toneCls}`}>{value}</div>
    </div>
  );
}
