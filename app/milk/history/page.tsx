'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, Download, Droplet, Calculator, ListChecks } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  KpiCard,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  useToast,
} from '@/components/ui';
import type { Cattle, MilkProductionWithCattle, SafeUser } from '@/lib/types';

interface CattleOption {
  id: string;
  code: string;
  name?: string;
}

interface FilterState {
  cattle_id: string;
  startDate: string;
  endDate: string;
  shift: '' | 'mañana' | 'tarde';
}

const INITIAL_FILTERS: FilterState = {
  cattle_id: '',
  startDate: '',
  endDate: '',
  shift: '',
};

function formatDate(iso: string): string {
  if (!iso) return '—';
  // production_date viene como YYYY-MM-DD; lo parseamos sin TZ
  const [y, m, d] = iso.split('-').map((v) => parseInt(v, 10));
  if (!y || !m || !d) return iso;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('es-CO', { year: 'numeric', month: 'short', day: '2-digit' });
}

function formatNumber(n: number, digits = 1): string {
  return n.toLocaleString('es-CO', { maximumFractionDigits: digits });
}

interface RecorderInfo {
  recorded_by?: string;
}

type ProductionRow = MilkProductionWithCattle & RecorderInfo;

export default function MilkHistoryPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [user, setUser] = useState<SafeUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [productions, setProductions] = useState<ProductionRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [cattleOptions, setCattleOptions] = useState<CattleOption[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then((d) => active && setUser(d.user))
      .catch(() => router.push('/login'))
      .finally(() => active && setAuthLoading(false));
    return () => {
      active = false;
    };
  }, [router]);

  // Cargar animales para el filtro
  const loadCattleOptions = useCallback(async () => {
    setOptionsLoading(true);
    try {
      const r = await fetch('/api/cattle');
      if (!r.ok) throw new Error('Error cargando animales');
      const d = await r.json();
      const list: Cattle[] = Array.isArray(d) ? d : d.cattle ?? [];
      setCattleOptions(
        list
          .filter((c) => c.sex === 'hembra')
          .map((c) => ({ id: c.id, code: c.code, name: c.name })),
      );
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Error cargando animales', 'error');
    } finally {
      setOptionsLoading(false);
    }
  }, [showToast]);

  const loadProductions = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.cattle_id) params.set('cattleId', filters.cattle_id);
      if (filters.startDate) params.set('startDate', filters.startDate);
      if (filters.endDate) params.set('endDate', filters.endDate);
      if (filters.shift) params.set('shift', filters.shift);
      params.set('limit', '500');

      const r = await fetch(`/api/milk?${params.toString()}`);
      if (!r.ok) {
        if (r.status === 401) {
          router.push('/login');
          return;
        }
        const j = await r.json().catch(() => ({}));
        throw new Error(j?.error ?? 'Error cargando histórico');
      }
      const d = await r.json();
      const rows: ProductionRow[] = Array.isArray(d) ? d : d.productions ?? [];
      setProductions(rows);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Error cargando histórico', 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, router, showToast]);

  useEffect(() => {
    if (user) {
      loadCattleOptions();
    }
  }, [user, loadCattleOptions]);

  useEffect(() => {
    if (user) loadProductions();
  }, [user, loadProductions]);

  const kpis = useMemo(() => {
    const totalRecords = productions.length;
    const totalLiters = productions.reduce((sum, p) => sum + (p.liters ?? 0), 0);
    const avgPerRecord = totalRecords > 0 ? totalLiters / totalRecords : 0;
    return { totalRecords, totalLiters, avgPerRecord };
  }, [productions]);

  function update<K extends keyof FilterState>(key: K, value: FilterState[K]) {
    setFilters((s) => ({ ...s, [key]: value }));
  }

  function resetFilters() {
    setFilters(INITIAL_FILTERS);
  }

  function handleExport() {
    const params = new URLSearchParams();
    if (filters.cattle_id) params.set('cattleId', filters.cattle_id);
    if (filters.startDate) params.set('startDate', filters.startDate);
    if (filters.endDate) params.set('endDate', filters.endDate);
    if (filters.shift) params.set('shift', filters.shift);
    window.open(`/api/milk/export?${params.toString()}`, '_blank');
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
      <div className="space-y-6">
        <div>
          <Link
            href="/milk"
            className="inline-flex items-center gap-1 text-xs text-[var(--ink-tertiary)] hover:text-[var(--ink-secondary)]"
          >
            <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            Volver a producción
          </Link>
        </div>

        <div className="flex flex-col gap-1 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">Histórico de producción</h1>
            <p className="text-sm text-[var(--ink-secondary)] mt-1">
              Consulta y filtra registros de ordeño por animal, fecha y turno.
            </p>
          </div>
          <Button
            variant="secondary"
            leftIcon={<Download className="w-3.5 h-3.5" />}
            onClick={handleExport}
            disabled={loading || productions.length === 0}
            title={productions.length === 0 ? 'Sin registros para exportar' : 'Descargar registros como XLSX'}
          >
            Exportar Excel
          </Button>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <KpiCard
            label="Total registros"
            value={formatNumber(kpis.totalRecords, 0)}
            icon={ListChecks}
          />
          <KpiCard
            label="Total litros"
            value={`${formatNumber(kpis.totalLiters, 1)} L`}
            icon={Droplet}
          />
          <KpiCard
            label="Promedio por registro"
            value={`${formatNumber(kpis.avgPerRecord, 2)} L`}
            icon={Calculator}
          />
        </div>

        {/* Filtros */}
        <Card className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
            <Field label="Animal">
              <select
                value={filters.cattle_id}
                onChange={(e) => update('cattle_id', e.target.value)}
                disabled={optionsLoading}
                className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)] disabled:opacity-60"
              >
                <option value="">{optionsLoading ? 'Cargando…' : 'Todas las hembras'}</option>
                {cattleOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code}
                    {c.name ? ` · ${c.name}` : ''}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Desde">
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => update('startDate', e.target.value)}
                className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
              />
            </Field>

            <Field label="Hasta">
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => update('endDate', e.target.value)}
                className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
              />
            </Field>

            <Field label="Turno">
              <select
                value={filters.shift}
                onChange={(e) => update('shift', e.target.value as FilterState['shift'])}
                className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--border-focus)]"
              >
                <option value="">Todos</option>
                <option value="mañana">Mañana</option>
                <option value="tarde">Tarde</option>
              </select>
            </Field>

            <div className="flex gap-2">
              <Button variant="secondary" onClick={loadProductions} disabled={loading}>
                Aplicar
              </Button>
              <Button variant="ghost" onClick={resetFilters} disabled={loading}>
                Limpiar
              </Button>
            </div>
          </div>
        </Card>

        {/* Tabla */}
        <Card noPadding>
          {loading ? (
            <Table loading loadingRows={8} loadingCols={5} />
          ) : productions.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="Sin registros"
                description="No hay producciones que coincidan con los filtros aplicados."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table density="compact">
                <TableHead sticky>
                  <TableRow>
                    <TableHeaderCell>Fecha</TableHeaderCell>
                    <TableHeaderCell>Animal</TableHeaderCell>
                    <TableHeaderCell>Turno</TableHeaderCell>
                    <TableHeaderCell numeric>Litros</TableHeaderCell>
                    <TableHeaderCell>Registrado por</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {productions.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="whitespace-nowrap">{formatDate(p.production_date)}</TableCell>
                      <TableCell>
                        <Link
                          href={`/cattle/${p.cattle?.id ?? ''}`}
                          className="inline-flex items-center gap-2 hover:text-[var(--info-default)]"
                        >
                          <span className="font-mono text-xs text-[var(--ink-tertiary)]">{p.cattle?.code ?? '—'}</span>
                          <span className="text-[var(--ink-primary)]">{p.cattle?.name ?? '—'}</span>
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Badge variant={p.shift === 'mañana' ? 'info' : 'accent'} size="sm">
                          {p.shift}
                        </Badge>
                      </TableCell>
                      <TableCell numeric>{formatNumber(p.liters, 1)} L</TableCell>
                      <TableCell muted>
                        <span className="font-mono text-xs">{p.recorded_by ?? '—'}</span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      </div>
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
