'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AppLayout } from '@/components/layout/AppLayout';
import { Badge, Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { MilkTrendChart, type MilkTrendPoint } from '@/components/charts';
import { Beef, Droplet, Syringe, TrendingDown, ChevronRight, AlertTriangle } from 'lucide-react';
import { KpiCard } from '@/components/ui';
import type { SafeUser } from '@/lib/types';

interface DashboardData {
  user: { id: string; name: string; role: string };
  counts?: { total_cattle: number; active_cattle: number; total_sheds: number };
  milk?: { today: number; last7d: number; last30d: number; trend: MilkTrendPoint[] };
  alerts?: { vaccination: number; production_drop: number; reproductive: number };
  pending?: { milk_production: number; observations: number };
  top_producers?: Array<{ cattle_id: string; code: string; name: string | null; avg_liters: number }>;
  upcoming_vaccinations?: Array<{ cattle_id: string; cattle_code: string; cattle_name?: string; vaccine_type_name: string; next_dose_date: string; days_until_due: number }>;
  activity?: Array<{ id: number; occurred_at: string; actor_email: string; actor_role: string; action: string; entity_type: string; entity_id: string | null }>;
}

function formatNumber(n: number): string {
  return n.toLocaleString('es-CO', { maximumFractionDigits: 1 });
}

function formatRelativeDate(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMin = Math.round((now.getTime() - d.getTime()) / 60000);
  if (diffMin < 1) return 'ahora';
  if (diffMin < 60) return `hace ${diffMin}m`;
  const diffH = Math.round(diffMin / 60);
  if (diffH < 24) return `hace ${diffH}h`;
  const diffD = Math.round(diffH / 24);
  if (diffD < 7) return `hace ${diffD}d`;
  return d.toLocaleDateString('es-CO', { month: 'short', day: '2-digit' });
}

function roleLabel(role: string): string {
  return role === 'admin' ? 'Administrador' : role === 'veterinario' ? 'Veterinario' : 'Operario';
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<SafeUser | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const r = await fetch('/api/auth/me');
        if (!r.ok) throw new Error('auth');
        const u = await r.json();
        if (!active) return;
        setUser(u.user);

        const d = await fetch('/api/dashboard');
        if (d.ok) {
          const j = await d.json();
          if (active) setData(j.data);
        }
      } catch {
        router.push('/login');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-[var(--bg-base)] p-6">
        <div className="max-w-7xl mx-auto space-y-4">
          <Skeleton variant="text" width="240px" />
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} variant="card" height="120px" />
            ))}
          </div>
          <Skeleton variant="rect" height="320px" />
        </div>
      </div>
    );
  }

  return (
    <AppLayout user={user}>
      <div className="space-y-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
            Hola, {user.name.split(' ')[0]}
          </h1>
          <p className="text-sm text-[var(--ink-secondary)]">
            {roleLabel(user.role)} ·{' '}
            {new Date().toLocaleDateString('es-CO', { weekday: 'long', day: '2-digit', month: 'long' })}
          </p>
        </header>

        {user.role === 'admin' && <AdminView data={data} />}
        {user.role === 'veterinario' && <VetView data={data} />}
        {user.role === 'operario' && <OperarioView data={data} />}
      </div>
    </AppLayout>
  );
}

function AdminView({ data }: { data: DashboardData | null }) {
  if (!data) return null;
  const sparklineData = (data.milk?.trend ?? []).map((p) => p.total);
  const last7trend = sparklineData.slice(-7);
  const prev7trend = sparklineData.slice(-14, -7);
  const prev7sum = prev7trend.reduce((a, b) => a + b, 0);
  const last7sum = last7trend.reduce((a, b) => a + b, 0);
  const weekTrendPct = prev7sum > 0 ? ((last7sum - prev7sum) / prev7sum) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="Animales activos"
          value={`${formatNumber(data.counts?.active_cattle ?? 0)} / ${formatNumber(data.counts?.total_cattle ?? 0)}`}
          icon={Beef}
        />
        <KpiCard
          label="Producción 7 días"
          value={`${formatNumber(data.milk?.last7d ?? 0)} L`}
          icon={Droplet}
          trend={weekTrendPct}
          trendLabel="vs semana anterior"
          sparkline={last7trend.length > 0 ? last7trend : undefined}
        />
        <KpiCard
          label="Vacunas próximas"
          value={`${formatNumber(data.alerts?.vaccination ?? 0)}`}
          icon={Syringe}
        />
        <KpiCard
          label="Caídas de producción"
          value={`${formatNumber(data.alerts?.production_drop ?? 0)}`}
          icon={TrendingDown}
          inverseTrend
        />
      </div>

      {/* Chart + panel pendientes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card noPadding className="lg:col-span-2">
          <Card.Header>
            <div>
              <div className="text-sm font-medium text-[var(--ink-primary)]">Producción últimos 30 días</div>
              <div className="text-xs text-[var(--ink-secondary)] mt-0.5">
                {formatNumber(data.milk?.last30d ?? 0)} L acumulados · hoy {formatNumber(data.milk?.today ?? 0)} L
              </div>
            </div>
            <Badge variant="accent" size="sm">L/día</Badge>
          </Card.Header>
          <Card.Body>
            {(data.milk?.trend ?? []).length === 0 ? (
              <EmptyState title="Sin datos" description="Registra producción láctea para ver tendencias aquí." />
            ) : (
              <MilkTrendChart data={data.milk?.trend ?? []} height={240} />
            )}
          </Card.Body>
        </Card>

        <Card noPadding>
          <Card.Header>
            <div>
              <div className="text-sm font-medium text-[var(--ink-primary)]">Próximas acciones</div>
              <div className="text-xs text-[var(--ink-secondary)] mt-0.5">Hoy y próximos 7 días</div>
            </div>
          </Card.Header>
          <Card.Body>
            <ul className="space-y-2">
              <PendingRow
                icon={<Droplet className="w-4 h-4 text-[var(--info-default)]" strokeWidth={1.5} />}
                label="Hembras sin registro hoy"
                value={data.pending?.milk_production ?? 0}
                href="/milk"
              />
              <PendingRow
                icon={<Syringe className="w-4 h-4 text-[var(--warning)]" strokeWidth={1.5} />}
                label="Vacunas pendientes en 7d"
                value={data.pending?.observations ?? 0}
                href="/vaccinations"
              />
              <PendingRow
                icon={<AlertTriangle className="w-4 h-4 text-[var(--danger)]" strokeWidth={1.5} />}
                label="Eventos reproductivos"
                value={data.alerts?.reproductive ?? 0}
                href="/reproduction"
              />
            </ul>
          </Card.Body>
        </Card>
      </div>

      {/* Top producers + activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card noPadding>
          <Card.Header>
            <div>
              <div className="text-sm font-medium text-[var(--ink-primary)]">Top productoras 30 días</div>
              <div className="text-xs text-[var(--ink-secondary)] mt-0.5">Promedio L/día</div>
            </div>
            <Link href="/cattle" className="text-xs text-[var(--info-default)] hover:underline">
              Ver todos →
            </Link>
          </Card.Header>
          <Card.Body>
            {(data.top_producers ?? []).length === 0 ? (
              <EmptyState title="Sin datos" description="Las top productoras aparecerán al registrar leche." />
            ) : (
              <ul className="space-y-1">
                {data.top_producers!.map((p, i) => (
                  <li key={p.cattle_id} className="flex items-center justify-between py-1.5 text-sm">
                    <Link href={`/cattle/${p.cattle_id}`} className="flex items-center gap-2 hover:text-[var(--info-default)]">
                      <span className="text-xs font-mono w-6 text-[var(--ink-tertiary)]">#{i + 1}</span>
                      <span className="font-mono text-xs text-[var(--ink-tertiary)]">{p.code}</span>
                      <span className="text-[var(--ink-primary)]">{p.name ?? '—'}</span>
                    </Link>
                    <span className="text-sm font-medium tabular-nums text-[var(--ink-primary)]">
                      {p.avg_liters.toFixed(1)} L
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card.Body>
        </Card>

        <Card noPadding>
          <Card.Header>
            <div>
              <div className="text-sm font-medium text-[var(--ink-primary)]">Actividad reciente</div>
              <div className="text-xs text-[var(--ink-secondary)] mt-0.5">Últimos eventos del sistema</div>
            </div>
            <Link href="/admin/audit" className="text-xs text-[var(--info-default)] hover:underline">
              Auditoría →
            </Link>
          </Card.Header>
          <Card.Body>
            {(data.activity ?? []).length === 0 ? (
              <EmptyState title="Sin actividad" description="No hay eventos registrados todavía." />
            ) : (
              <ul className="space-y-2">
                {data.activity!.map((a) => (
                  <li key={a.id} className="flex items-start gap-2 text-sm">
                    <ActionDot action={a.action} />
                    <div className="flex-1 min-w-0">
                      <div className="text-[var(--ink-primary)] truncate">
                        <span className="font-medium">{a.action}</span>
                        <span className="text-[var(--ink-tertiary)]"> · {a.entity_type}</span>
                      </div>
                      <div className="text-xs text-[var(--ink-tertiary)]">
                        {a.actor_email} · {formatRelativeDate(a.occurred_at)}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card.Body>
        </Card>
      </div>
    </div>
  );
}

function VetView({ data }: { data: DashboardData | null }) {
  if (!data) return null;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <KpiCard label="Alertas de vacunación" value={`${data.alerts?.vaccination ?? 0}`} icon={Syringe} />
        <KpiCard label="Eventos reproductivos" value={`${data.alerts?.reproductive ?? 0}`} icon={AlertTriangle} />
      </div>

      <Card noPadding>
        <Card.Header>
          <div>
            <div className="text-sm font-medium text-[var(--ink-primary)]">Próximas vacunaciones</div>
            <div className="text-xs text-[var(--ink-secondary)] mt-0.5">Animales con próxima dosis en ≤7 días</div>
          </div>
        </Card.Header>
        <Card.Body>
          {(data.upcoming_vaccinations ?? []).length === 0 ? (
            <EmptyState title="Sin vacunas próximas" description="No hay dosis programadas en esta semana." />
          ) : (
            <ul className="space-y-1">
              {data.upcoming_vaccinations!.map((v) => (
                <li key={`${v.cattle_id}-${v.next_dose_date}`} className="flex items-center justify-between py-1.5 text-sm">
                  <Link href={`/cattle/${v.cattle_id}`} className="flex items-center gap-2 hover:text-[var(--info-default)]">
                    <span className="font-mono text-xs text-[var(--ink-tertiary)]">{v.cattle_code}</span>
                    <span className="text-[var(--ink-primary)]">{v.cattle_name ?? '—'}</span>
                    <span className="text-xs text-[var(--ink-tertiary)]">· {v.vaccine_type_name}</span>
                  </Link>
                  <Badge variant={v.days_until_due <= 0 ? 'danger' : v.days_until_due <= 3 ? 'warning' : 'info'} size="sm">
                    {v.days_until_due <= 0 ? 'vencida' : `en ${v.days_until_due}d`}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card.Body>
      </Card>
    </div>
  );
}

function OperarioView({ data }: { data: DashboardData | null }) {
  if (!data) return null;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <KpiCard label="Hembras sin registro hoy" value={`${data.pending?.milk_production ?? 0}`} icon={Droplet} />
        <KpiCard label="Vacunas a observar" value={`${data.pending?.observations ?? 0}`} icon={Syringe} />
      </div>
      <Card>
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-md bg-[var(--accent-subtle)] flex items-center justify-center">
            <Droplet className="w-4 h-4 text-[var(--accent-default)]" strokeWidth={1.5} />
          </div>
          <div className="flex-1">
            <div className="text-sm font-medium text-[var(--ink-primary)]">Registra el ordeño del día</div>
            <p className="text-xs text-[var(--ink-secondary)] mt-1">
              Desde Producción puedes capturar la mañana y la tarde por animal. Funciona también sin conexión.
            </p>
          </div>
          <Link href="/milk">
            <Button size="sm">Ir a Producción →</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}

function PendingRow({ icon, label, value, href }: { icon: React.ReactNode; label: string; value: number; href: string }) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-3 p-2 rounded-md hover:bg-[var(--surface-hover)] transition-colors"
      >
        <span className="flex items-center justify-center w-7 h-7 rounded-md bg-[var(--bg-subtle)]">{icon}</span>
        <span className="flex-1 text-sm text-[var(--ink-primary)]">{label}</span>
        <span className="text-sm font-semibold tabular-nums text-[var(--ink-primary)]">{value}</span>
        <ChevronRight className="w-3.5 h-3.5 text-[var(--ink-tertiary)]" strokeWidth={1.5} />
      </Link>
    </li>
  );
}

function ActionDot({ action }: { action: string }) {
  const color =
    action === 'delete'
      ? 'bg-[var(--danger)]'
      : action === 'create' || action === 'login'
      ? 'bg-[var(--success)]'
      : action === 'update' || action === 'photo_upload'
      ? 'bg-[var(--info-default)]'
      : 'bg-[var(--ink-tertiary)]';
  return <span className={`mt-1.5 inline-block w-1.5 h-1.5 rounded-full ${color}`} aria-hidden />;
}
