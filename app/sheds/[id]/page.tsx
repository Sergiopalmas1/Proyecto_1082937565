'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, Home, Users, Maximize, ChevronRight } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  KpiCard,
  Skeleton,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
  useToast,
} from '@/components/ui';
import type { Cattle, CattleWithDetails, SafeUser, ShedWithCount } from '@/lib/types';

const SHED_TYPE_VARIANTS: Record<string, 'accent' | 'success' | 'info' | 'warning' | 'neutral'> = {
  pastizal: 'success',
  establo: 'info',
  corral: 'warning',
  enfermería: 'danger' as 'warning',
  parto: 'accent',
  otro: 'neutral',
};

export default function ShedDetailPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  const { showToast } = useToast();

  const [user, setUser] = useState<SafeUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [shed, setShed] = useState<ShedWithCount | null>(null);
  const [animals, setAnimals] = useState<CattleWithDetails[]>([]);
  const [loading, setLoading] = useState(true);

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

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [shedRes, cattleRes] = await Promise.all([fetch(`/api/sheds/${id}`), fetch('/api/cattle')]);
      if (!shedRes.ok) throw new Error('Bodega no encontrada');
      const shedJson = await shedRes.json();
      setShed(shedJson.shed ?? shedJson);

      if (cattleRes.ok) {
        const cd = await cattleRes.json();
        const list: Cattle[] = Array.isArray(cd) ? cd : (cd.cattle ?? []);
        setAnimals(list.filter((c) => c.shed_id === id) as CattleWithDetails[]);
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Error', 'error');
      router.push('/sheds');
    } finally {
      setLoading(false);
    }
  }, [id, router, showToast]);

  useEffect(() => {
    if (user) loadData();
  }, [user, loadData]);

  const stats = useMemo(() => {
    if (!shed) return null;
    const occupation = shed.max_capacity > 0 ? Math.round((animals.length / shed.max_capacity) * 100) : 0;
    const females = animals.filter((a) => a.sex === 'hembra').length;
    const males = animals.length - females;
    return { occupation, females, males };
  }, [shed, animals]);

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-base)]">
        <Skeleton variant="rect" width="320px" height="48px" />
      </div>
    );
  }

  if (loading || !shed || !stats) {
    return (
      <AppLayout user={user}>
        <div className="space-y-4">
          <Skeleton variant="rect" height="180px" />
          <Skeleton variant="rect" height="120px" />
          <Skeleton variant="rect" height="320px" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout user={user}>
      <div className="space-y-5">
        <div>
          <Link
            href="/sheds"
            className="inline-flex items-center gap-1 text-xs text-[var(--ink-tertiary)] hover:text-[var(--ink-secondary)]"
          >
            <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            Volver a bodegas
          </Link>
        </div>

        <Card>
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-[var(--radius-md)] bg-[var(--bg-subtle)] flex items-center justify-center">
                <Home className="w-6 h-6 text-[var(--accent-default)]" strokeWidth={1.5} />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">{shed.name}</h1>
                  <Badge variant={SHED_TYPE_VARIANTS[shed.type] ?? 'neutral'} size="sm">
                    {shed.type}
                  </Badge>
                  {!shed.is_active && (
                    <Badge variant="warning" size="sm">
                      inactiva
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-[var(--ink-secondary)]">
                  Capacidad máxima {shed.max_capacity} animal{shed.max_capacity === 1 ? '' : 'es'}
                  {shed.surface_m2 ? ` · ${shed.surface_m2} m²` : ''}
                </p>
              </div>
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard
            label="Ocupación"
            value={`${animals.length} / ${shed.max_capacity}`}
            icon={Users}
            trend={stats.occupation}
            trendLabel={`% de capacidad`}
            inverseTrend
          />
          <KpiCard label="Hembras" value={stats.females} />
          <KpiCard label="Machos" value={stats.males} />
          <KpiCard
            label="Superficie"
            value={shed.surface_m2 ? `${shed.surface_m2} m²` : '—'}
            icon={Maximize}
          />
        </div>

        <Card noPadding>
          <Card.Header>
            <div>
              <div className="text-sm font-medium text-[var(--ink-primary)]">Animales en esta bodega</div>
              <div className="text-xs text-[var(--ink-secondary)] mt-0.5">
                {animals.length === 0 ? 'Sin animales asignados.' : `${animals.length} animal${animals.length === 1 ? '' : 'es'}.`}
              </div>
            </div>
          </Card.Header>
          {animals.length === 0 ? (
            <EmptyState
              title="Sin animales aquí"
              description="Aún no hay animales asignados a esta bodega. Puedes asignar uno desde la ficha de cada animal."
            />
          ) : (
            <div className="overflow-x-auto">
              <Table density="compact">
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Código</TableHeaderCell>
                    <TableHeaderCell>Nombre</TableHeaderCell>
                    <TableHeaderCell>Sexo</TableHeaderCell>
                    <TableHeaderCell>Raza</TableHeaderCell>
                    <TableHeaderCell>Estado</TableHeaderCell>
                    <TableHeaderCell numeric>Peso (kg)</TableHeaderCell>
                    <TableHeaderCell><span className="sr-only">Acciones</span></TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {animals.map((a) => (
                    <TableRow
                      key={a.id}
                      onClick={() => router.push(`/cattle/${a.id}`)}
                      className="cursor-pointer"
                    >
                      <TableCell className="font-mono text-xs">{a.code}</TableCell>
                      <TableCell>{a.name ?? '—'}</TableCell>
                      <TableCell>{a.sex === 'hembra' ? '♀ hembra' : '♂ macho'}</TableCell>
                      <TableCell>{a.breed ?? '—'}</TableCell>
                      <TableCell>
                        <Badge variant={a.status === 'activo' ? 'success' : a.status === 'baja' ? 'warning' : 'danger'} size="sm">
                          {a.status}
                        </Badge>
                      </TableCell>
                      <TableCell numeric>{a.weight_kg ?? '—'}</TableCell>
                      <TableCell>
                        <ChevronRight className="w-3.5 h-3.5 text-[var(--ink-tertiary)]" strokeWidth={1.5} />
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
