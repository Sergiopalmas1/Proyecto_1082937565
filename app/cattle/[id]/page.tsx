'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Beef, Camera, Edit3, MapPin, Cake, Weight, ChevronLeft, Syringe, Activity, Upload } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  KpiCard,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  useToast,
} from '@/components/ui';
import { MilkChart, type MilkPoint } from '@/components/charts';
import type { CattleWithDetails, SafeUser } from '@/lib/types';

interface VaccinationItem {
  id: string;
  vaccine_name: string;
  applied_date: string;
  next_dose_date: string | null;
  dose: string | null;
  notes: string | null;
  vaccine_type: { id: string; name: string; periodicity_days: number };
}

interface ReproductiveEvent {
  id: string;
  event_type: string;
  event_date: string;
  expected_birth: string | null;
  notes: string | null;
}

interface MilkTrend {
  series: MilkPoint[];
  summary: { avg_per_active_day: number; peak: number; total: number; active_days: number; span_days: number };
}

interface GenealogyNode {
  cattle: CattleWithDetails;
  parents: GenealogyNode[];
  offspring: GenealogyNode[];
}

function ageString(birthDate: string): string {
  const b = new Date(birthDate);
  const now = new Date();
  let years = now.getFullYear() - b.getFullYear();
  let months = now.getMonth() - b.getMonth();
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years === 0) return `${months} ${months === 1 ? 'mes' : 'meses'}`;
  return `${years} ${years === 1 ? 'año' : 'años'} ${months}m`;
}

function formatDate(s: string): string {
  return new Date(s).toLocaleDateString('es-CO', { year: 'numeric', month: 'short', day: '2-digit' });
}

function statusVariant(status?: string): 'success' | 'warning' | 'danger' | 'neutral' {
  if (status === 'activo') return 'success';
  if (status === 'baja') return 'warning';
  if (status === 'vendido' || status === 'muerto') return 'danger';
  return 'neutral';
}

export default function CattleDetailPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  const { showToast } = useToast();

  const [user, setUser] = useState<SafeUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [cattle, setCattle] = useState<CattleWithDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [tab, setTab] = useState<'general' | 'health' | 'repro' | 'milk' | 'tree'>('general');
  const [milk, setMilk] = useState<MilkTrend | null>(null);
  const [vaccinations, setVaccinations] = useState<VaccinationItem[]>([]);
  const [reproEvents, setReproEvents] = useState<ReproductiveEvent[]>([]);
  const [tree, setTree] = useState<GenealogyNode | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const loadCattle = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const r = await fetch(`/api/cattle/${id}`);
      if (!r.ok) throw new Error('Animal no encontrado');
      setCattle(await r.json());

      // photo
      fetch(`/api/cattle/${id}/photo`)
        .then((rr) => rr.ok ? rr.json() : null)
        .then((d) => d && setPhotoUrl(d.url))
        .catch(() => null);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Error', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    if (user) loadCattle();
  }, [user, loadCattle]);

  // Lazy load por tab
  useEffect(() => {
    if (!cattle || !user) return;

    if (tab === 'milk' && !milk) {
      fetch(`/api/cattle/${id}/milk-trend?days=90`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d && setMilk(d))
        .catch(() => null);
    }

    if (tab === 'health' && vaccinations.length === 0 && (user.role === 'admin' || user.role === 'veterinario')) {
      fetch(`/api/vaccinations?cattle_id=${id}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d?.vaccinations && setVaccinations(d.vaccinations))
        .catch(() => null);
    }

    if (tab === 'repro' && reproEvents.length === 0 && (user.role === 'admin' || user.role === 'veterinario')) {
      fetch(`/api/reproduction?cattle_id=${id}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d?.timeline && setReproEvents(d.timeline))
        .catch(() => null);
    }

    if (tab === 'tree' && !tree) {
      fetch(`/api/cattle/${id}/genealogy`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d && setTree(d))
        .catch(() => null);
    }
  }, [tab, cattle, user, id, milk, vaccinations.length, reproEvents.length, tree]);

  const handlePhotoUpload = async (file: File) => {
    if (!cattle) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('photo', file);
      const r = await fetch(`/api/cattle/${id}/photo`, { method: 'POST', body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? 'Error subiendo foto');
      setPhotoUrl(j.url);
      showToast('Foto actualizada', 'success');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Error', 'error');
    } finally {
      setUploading(false);
    }
  };

  const lastMilkDay = useMemo(() => {
    if (!milk) return null;
    for (let i = milk.series.length - 1; i >= 0; i--) {
      if (milk.series[i].total > 0) return milk.series[i];
    }
    return null;
  }, [milk]);

  if (authLoading || !user) {
    return (
      <div className="min-h-screen bg-[var(--bg-base)] p-6 max-w-7xl mx-auto">
        <Skeleton variant="rect" height="240px" />
      </div>
    );
  }

  if (loading) {
    return (
      <AppLayout user={user}>
        <div className="space-y-4">
          <Skeleton variant="rect" height="220px" />
          <Skeleton variant="rect" height="80px" />
          <Skeleton variant="rect" height="320px" />
        </div>
      </AppLayout>
    );
  }

  if (!cattle) {
    return (
      <AppLayout user={user}>
        <EmptyState title="Animal no encontrado" description="Tal vez fue eliminado o el código es incorrecto." />
      </AppLayout>
    );
  }

  const canEdit = user.role === 'admin';
  const canSeeHealth = user.role === 'admin' || user.role === 'veterinario';

  return (
    <AppLayout user={user}>
      <div className="space-y-5">
        {/* Back */}
        <div>
          <Link
            href="/cattle"
            className="inline-flex items-center gap-1 text-xs text-[var(--ink-tertiary)] hover:text-[var(--ink-secondary)]"
          >
            <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            Volver a animales
          </Link>
        </div>

        {/* Hero */}
        <Card>
          <div className="flex flex-col md:flex-row gap-5">
            <div className="relative w-full md:w-48 h-48 rounded-[var(--radius-md)] overflow-hidden bg-[var(--bg-subtle)] border border-[var(--border-default)] flex items-center justify-center shrink-0">
              {photoUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={photoUrl} alt={cattle.name ?? cattle.code} className="w-full h-full object-cover" />
              ) : (
                <Beef className="w-16 h-16 text-[var(--ink-tertiary)]" strokeWidth={1.2} />
              )}
              {canSeeHealth && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="absolute bottom-2 right-2 inline-flex items-center gap-1 h-7 px-2 rounded-md bg-[var(--surface)] border border-[var(--border-default)] text-xs hover:bg-[var(--surface-hover)]"
                >
                  {uploading ? <Upload className="w-3 h-3 animate-pulse" /> : <Camera className="w-3 h-3" strokeWidth={1.5} />}
                  {photoUrl ? 'Cambiar' : 'Subir foto'}
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handlePhotoUpload(f);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
              />
            </div>

            <div className="flex-1 min-w-0 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-tertiary)]">
                      {cattle.code}
                    </span>
                    <Badge variant={statusVariant(cattle.status)} dot>
                      {cattle.status}
                    </Badge>
                  </div>
                  <h1 className="text-2xl font-semibold text-[var(--ink-primary)]">{cattle.name ?? 'Sin nombre'}</h1>
                  <p className="text-sm text-[var(--ink-secondary)] mt-1">
                    {cattle.sex === 'hembra' ? '♀' : '♂'} {cattle.sex}
                    {cattle.breed ? ` · ${cattle.breed}` : ''}
                    {cattle.color ? ` · ${cattle.color}` : ''}
                  </p>
                </div>

                {canEdit && (
                  <div className="flex gap-2">
                    <Link href={`/cattle/${id}/edit`}>
                      <Button size="sm" variant="secondary" leftIcon={<Edit3 className="w-3.5 h-3.5" />}>
                        Editar
                      </Button>
                    </Link>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-2">
                <Fact icon={<Cake className="w-4 h-4 text-[var(--ink-tertiary)]" strokeWidth={1.5} />} label="Edad">
                  {ageString(cattle.birth_date)}
                </Fact>
                <Fact icon={<Weight className="w-4 h-4 text-[var(--ink-tertiary)]" strokeWidth={1.5} />} label="Peso">
                  {cattle.weight_kg ? `${cattle.weight_kg} kg` : '—'}
                </Fact>
                <Fact icon={<MapPin className="w-4 h-4 text-[var(--ink-tertiary)]" strokeWidth={1.5} />} label="Bodega">
                  {cattle.shed?.name ?? '—'}
                </Fact>
                <Fact icon={<Activity className="w-4 h-4 text-[var(--ink-tertiary)]" strokeWidth={1.5} />} label="Nacimiento">
                  {formatDate(cattle.birth_date)}
                </Fact>
              </div>
            </div>
          </div>
        </Card>

        {/* Tabs */}
        <Tabs value={tab} onChange={(v) => setTab(v as typeof tab)}>
          <TabsList>
            <TabsTrigger value="general">General</TabsTrigger>
            {canSeeHealth && <TabsTrigger value="health">Salud</TabsTrigger>}
            {canSeeHealth && <TabsTrigger value="repro">Reproducción</TabsTrigger>}
            <TabsTrigger value="milk">Producción</TabsTrigger>
            <TabsTrigger value="tree">Genealogía</TabsTrigger>
          </TabsList>

          <TabsContent value="general">
            <GeneralTab cattle={cattle} />
          </TabsContent>

          {canSeeHealth && (
            <TabsContent value="health">
              <HealthTab vaccinations={vaccinations} />
            </TabsContent>
          )}

          {canSeeHealth && (
            <TabsContent value="repro">
              <ReproTab events={reproEvents} sex={cattle.sex} />
            </TabsContent>
          )}

          <TabsContent value="milk">
            <MilkTab milk={milk} lastDay={lastMilkDay} />
          </TabsContent>

          <TabsContent value="tree">
            <GenealogyTab tree={tree} currentId={id} />
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}

function Fact({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      {icon}
      <div>
        <div className="text-xs uppercase tracking-wide text-[var(--ink-tertiary)]">{label}</div>
        <div className="text-sm text-[var(--ink-primary)]">{children}</div>
      </div>
    </div>
  );
}

function GeneralTab({ cattle }: { cattle: CattleWithDetails }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4">
      <Card className="lg:col-span-2">
        <div className="space-y-4">
          <Section title="Demográficos">
            <DL>
              <DT>Código</DT>
              <DD className="font-mono">{cattle.code}</DD>
              <DT>Nombre</DT>
              <DD>{cattle.name ?? '—'}</DD>
              <DT>Sexo</DT>
              <DD className="capitalize">{cattle.sex}</DD>
              <DT>Raza</DT>
              <DD>{cattle.breed ?? '—'}</DD>
              <DT>Color</DT>
              <DD>{cattle.color ?? '—'}</DD>
              <DT>Peso</DT>
              <DD>{cattle.weight_kg ? `${cattle.weight_kg} kg` : '—'}</DD>
              <DT>Valor estimado</DT>
              <DD>{cattle.estimated_value ? `$${cattle.estimated_value.toLocaleString('es-CO')}` : '—'}</DD>
              <DT>Bodega</DT>
              <DD>{cattle.shed?.name ?? '—'}</DD>
            </DL>
          </Section>

          {cattle.notes && (
            <Section title="Notas">
              <p className="text-sm text-[var(--ink-secondary)] whitespace-pre-wrap">{cattle.notes}</p>
            </Section>
          )}
        </div>
      </Card>

      <Card>
        <Section title="Padres">
          <div className="space-y-3 mt-2">
            <Parent role="Madre" parent={cattle.dam} />
            <Parent role="Padre" parent={cattle.sire} />
          </div>
        </Section>
        {cattle.status !== 'activo' && (
          <div className="mt-4 pt-4 border-t border-[var(--border-default)]">
            <Section title="Cambio de estado">
              <DL>
                <DT>Estado</DT>
                <DD className="capitalize">{cattle.status}</DD>
                {cattle.status_date && (
                  <>
                    <DT>Fecha</DT>
                    <DD>{formatDate(cattle.status_date)}</DD>
                  </>
                )}
                {cattle.status_reason && (
                  <>
                    <DT>Razón</DT>
                    <DD>{cattle.status_reason}</DD>
                  </>
                )}
              </DL>
            </Section>
          </div>
        )}
      </Card>
    </div>
  );
}

function HealthTab({ vaccinations }: { vaccinations: VaccinationItem[] }) {
  if (vaccinations.length === 0) {
    return (
      <Card className="mt-4">
        <EmptyState
          title="Sin registros de vacunación"
          description="Cuando se aplique una vacuna a este animal, aparecerá en esta línea de tiempo."
        />
      </Card>
    );
  }

  const sorted = [...vaccinations].sort((a, b) => b.applied_date.localeCompare(a.applied_date));

  return (
    <Card className="mt-4">
      <Section title="Historial de vacunación">
        <ol className="relative border-l border-[var(--border-default)] ml-3 mt-3 space-y-4">
          {sorted.map((v) => {
            const nextDue = v.next_dose_date ? new Date(v.next_dose_date) : null;
            const overdue = nextDue && nextDue < new Date();
            return (
              <li key={v.id} className="ml-4">
                <span className="absolute -left-1.5 mt-1.5 w-3 h-3 rounded-full bg-[var(--accent-default)] border-2 border-[var(--surface)]" />
                <div className="flex items-center gap-2 flex-wrap">
                  <Syringe className="w-3.5 h-3.5 text-[var(--ink-tertiary)]" strokeWidth={1.5} />
                  <span className="text-sm font-medium text-[var(--ink-primary)]">{v.vaccine_name}</span>
                  <Badge variant="neutral" size="sm">
                    {formatDate(v.applied_date)}
                  </Badge>
                  {v.dose && (
                    <Badge variant="info" size="sm">
                      Dosis {v.dose}
                    </Badge>
                  )}
                  {nextDue && (
                    <Badge variant={overdue ? 'danger' : 'warning'} size="sm">
                      Próxima: {formatDate(v.next_dose_date!)}
                    </Badge>
                  )}
                </div>
                {v.notes && <p className="text-xs text-[var(--ink-secondary)] mt-1">{v.notes}</p>}
              </li>
            );
          })}
        </ol>
      </Section>
    </Card>
  );
}

function ReproTab({ events, sex }: { events: ReproductiveEvent[]; sex: string }) {
  if (sex !== 'hembra') {
    return (
      <Card className="mt-4">
        <EmptyState title="No aplica" description="Los eventos reproductivos se registran únicamente en hembras." />
      </Card>
    );
  }
  if (events.length === 0) {
    return (
      <Card className="mt-4">
        <EmptyState title="Sin eventos reproductivos" description="Registra el primer evento (celo, preñez, parto) desde el módulo de reproducción." />
      </Card>
    );
  }

  const sorted = [...events].sort((a, b) => b.event_date.localeCompare(a.event_date));

  const eventVariant = (t: string): 'success' | 'warning' | 'info' | 'neutral' | 'accent' =>
    t === 'parto' ? 'success' : t === 'preñez' ? 'warning' : t === 'celo' ? 'info' : 'neutral';

  return (
    <Card className="mt-4">
      <Section title="Timeline reproductivo">
        <ol className="relative border-l border-[var(--border-default)] ml-3 mt-3 space-y-4">
          {sorted.map((e) => (
            <li key={e.id} className="ml-4">
              <span className="absolute -left-1.5 mt-1.5 w-3 h-3 rounded-full bg-[var(--info-default)] border-2 border-[var(--surface)]" />
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant={eventVariant(e.event_type)} size="sm">
                  {e.event_type}
                </Badge>
                <span className="text-sm text-[var(--ink-primary)]">{formatDate(e.event_date)}</span>
                {e.expected_birth && (
                  <Badge variant="accent" size="sm">
                    Parto esperado: {formatDate(e.expected_birth)}
                  </Badge>
                )}
              </div>
              {e.notes && <p className="text-xs text-[var(--ink-secondary)] mt-1">{e.notes}</p>}
            </li>
          ))}
        </ol>
      </Section>
    </Card>
  );
}

function MilkTab({ milk, lastDay }: { milk: MilkTrend | null; lastDay: MilkPoint | null }) {
  if (!milk) {
    return (
      <div className="mt-4">
        <Skeleton variant="card" height="320px" />
      </div>
    );
  }

  return (
    <div className="space-y-4 mt-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Promedio activo" value={`${milk.summary.avg_per_active_day} L`} />
        <KpiCard label="Pico 90 días" value={`${milk.summary.peak} L`} />
        <KpiCard label="Total 90 días" value={`${milk.summary.total} L`} />
        <KpiCard label="Días activos" value={`${milk.summary.active_days}`} />
      </div>

      <Card noPadding>
        <Card.Header>
          <div>
            <div className="text-sm font-medium text-[var(--ink-primary)]">Producción diaria (90 días)</div>
            <div className="text-xs text-[var(--ink-secondary)] mt-0.5">
              {lastDay ? `Último: ${formatDate(lastDay.date)} — ${lastDay.total} L` : 'Sin registros recientes'}
            </div>
          </div>
        </Card.Header>
        <Card.Body>
          {milk.summary.active_days === 0 ? (
            <EmptyState title="Sin registros" description="Aún no hay producción registrada para este animal." />
          ) : (
            <MilkChart data={milk.series} height={260} />
          )}
        </Card.Body>
      </Card>
    </div>
  );
}

function GenealogyTab({ tree, currentId }: { tree: GenealogyNode | null; currentId: string }) {
  if (!tree) {
    return (
      <div className="mt-4">
        <Skeleton variant="card" height="240px" />
      </div>
    );
  }

  return (
    <div className="mt-4 grid grid-cols-1 lg:grid-cols-3 gap-4">
      <Card className="lg:col-span-2">
        <Section title="Árbol genealógico">
          <div className="mt-4 space-y-6">
            {/* Padres */}
            <div>
              <div className="text-xs uppercase tracking-wide text-[var(--ink-tertiary)] mb-2">Padres</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {tree.parents.length === 0 ? (
                  <p className="text-sm text-[var(--ink-secondary)]">Sin padres registrados.</p>
                ) : (
                  tree.parents.map((p) => <CattleNode key={p.cattle.id} node={p} />)
                )}
              </div>
            </div>

            <div className="border-l-2 border-[var(--border-default)] ml-4 pl-4">
              <div className="text-xs uppercase tracking-wide text-[var(--ink-tertiary)] mb-2">Este animal</div>
              <div className="text-sm">
                <span className="font-mono text-xs text-[var(--ink-tertiary)]">{tree.cattle.code}</span>{' '}
                <span className="font-medium text-[var(--ink-primary)]">{tree.cattle.name ?? '—'}</span>
              </div>
            </div>

            {/* Hijos */}
            <div>
              <div className="text-xs uppercase tracking-wide text-[var(--ink-tertiary)] mb-2">
                Descendencia ({tree.offspring.length})
              </div>
              {tree.offspring.length === 0 ? (
                <p className="text-sm text-[var(--ink-secondary)]">Sin descendencia registrada.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {tree.offspring.map((o) => (
                    <Link
                      key={o.cattle.id}
                      href={`/cattle/${o.cattle.id}`}
                      className="block p-2 rounded-md hover:bg-[var(--surface-hover)] transition-colors text-sm"
                    >
                      <span className="font-mono text-xs text-[var(--ink-tertiary)]">{o.cattle.code}</span>{' '}
                      <span className="text-[var(--ink-primary)]">{o.cattle.name ?? '—'}</span>
                      <span className="text-xs text-[var(--ink-tertiary)]"> · {o.cattle.sex}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Section>
      </Card>

      <Card>
        <Section title="Estadísticas">
          <DL>
            <DT>Padres registrados</DT>
            <DD>{tree.parents.length}</DD>
            <DT>Descendencia directa</DT>
            <DD>{tree.offspring.length}</DD>
          </DL>
          <p className="text-xs text-[var(--ink-tertiary)] mt-3">
            La validación anti-ciclos (RN-04) garantiza que un animal no pueda ser su propio ancestro.
          </p>
        </Section>
        {/* Asegura currentId es realmente usado para futuras expansiones */}
        <input type="hidden" value={currentId} />
      </Card>
    </div>
  );
}

function CattleNode({ node }: { node: GenealogyNode }) {
  return (
    <Link
      href={`/cattle/${node.cattle.id}`}
      className="block p-3 border border-[var(--border-default)] rounded-md hover:bg-[var(--surface-hover)] transition-colors"
    >
      <div className="flex items-center gap-2 mb-1">
        <span className="font-mono text-xs text-[var(--ink-tertiary)]">{node.cattle.code}</span>
        <Badge variant="neutral" size="sm">
          {node.cattle.sex === 'hembra' ? '♀' : '♂'}
        </Badge>
      </div>
      <div className="text-sm text-[var(--ink-primary)]">{node.cattle.name ?? '—'}</div>
      {node.cattle.breed && <div className="text-xs text-[var(--ink-tertiary)]">{node.cattle.breed}</div>}
    </Link>
  );
}

function Parent({ role, parent }: { role: string; parent: CattleWithDetails | undefined }) {
  if (!parent) {
    return (
      <div>
        <div className="text-xs uppercase tracking-wide text-[var(--ink-tertiary)]">{role}</div>
        <div className="text-sm text-[var(--ink-secondary)]">No registrado</div>
      </div>
    );
  }
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-[var(--ink-tertiary)]">{role}</div>
      <Link href={`/cattle/${parent.id}`} className="text-sm text-[var(--info-default)] hover:underline">
        <span className="font-mono text-xs text-[var(--ink-tertiary)]">{parent.code}</span>{' '}
        <span className="text-[var(--ink-primary)]">{parent.name ?? '—'}</span>
      </Link>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-xs uppercase tracking-wide text-[var(--ink-tertiary)] mb-2">{title}</h2>
      {children}
    </div>
  );
}

function DL({ children }: { children: React.ReactNode }) {
  return <dl className="grid grid-cols-[auto,1fr] gap-x-4 gap-y-1.5 text-sm">{children}</dl>;
}

function DT({ children }: { children: React.ReactNode }) {
  return <dt className="text-[var(--ink-tertiary)]">{children}</dt>;
}

function DD({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <dd className={`text-[var(--ink-primary)] ${className}`}>{children}</dd>;
}
