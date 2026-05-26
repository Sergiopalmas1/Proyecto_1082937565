'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Skeleton,
  useToast,
} from '@/components/ui';
import type { SafeUser } from '@/lib/types';

interface Diagnose {
  connected: boolean;
  tables: Record<string, number>;
  appliedMigrations: string[];
  pendingMigrations: string[];
  buckets: string[];
  mode: 'seed' | 'live';
  error?: string;
}

interface MigrationResult {
  name: string;
  status: 'applied' | 'skipped' | 'error';
  error?: string;
  durationMs?: number;
}

export default function DbSetupPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [user, setUser] = useState<SafeUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [diag, setDiag] = useState<Diagnose | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [confirmBootstrap, setConfirmBootstrap] = useState(false);
  const [confirmModeSwitch, setConfirmModeSwitch] = useState(false);
  const [lastResults, setLastResults] = useState<MigrationResult[] | null>(null);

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

  const loadDiagnose = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/system/diagnose');
      if (!res.ok) throw new Error('Error consultando estado');
      const json = (await res.json()) as Diagnose;
      setDiag(json);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Error', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (user) loadDiagnose();
  }, [user, loadDiagnose]);

  const runBootstrap = async () => {
    setConfirmBootstrap(false);
    setRunning(true);
    try {
      const res = await fetch('/api/system/bootstrap', { method: 'POST' });
      const json = await res.json();
      setLastResults(json.results);
      if (json.success) {
        showToast('Migraciones aplicadas', 'success');
      } else {
        showToast('Algunas migraciones fallaron', 'error');
      }
      await loadDiagnose();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Error', 'error');
    } finally {
      setRunning(false);
    }
  };

  const toggleMode = async () => {
    if (!diag) return;
    setConfirmModeSwitch(false);
    const newMode = diag.mode === 'live' ? 'seed' : 'live';
    try {
      const res = await fetch('/api/system/mode', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: newMode }),
      });
      if (!res.ok) throw new Error('Error cambiando modo');
      showToast(`Modo cambiado a ${newMode}`, 'success');
      await loadDiagnose();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Error', 'error');
    }
  };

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
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">Configuración de Base de Datos</h1>
          <p className="text-sm text-[var(--ink-secondary)] mt-1">Migraciones, estado de conexión y modo del sistema.</p>
        </div>

        {loading || !diag ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Skeleton variant="card" height="120px" />
            <Skeleton variant="card" height="120px" />
            <Skeleton variant="card" height="120px" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <StatusCard
                label="Conexión"
                value={diag.connected ? 'Activa' : 'Sin conexión'}
                tone={diag.connected ? 'success' : 'danger'}
              />
              <StatusCard label="Tablas" value={String(Object.keys(diag.tables).length)} tone="info" />
              <StatusCard
                label="Migraciones aplicadas"
                value={`${diag.appliedMigrations.length} / ${diag.appliedMigrations.length + diag.pendingMigrations.length}`}
                tone={diag.pendingMigrations.length === 0 ? 'success' : 'warning'}
              />
              <StatusCard label="Modo" value={diag.mode} tone={diag.mode === 'live' ? 'success' : 'warning'} />
            </div>

            <Card noPadding>
              <Card.Header>
                <div>
                  <div className="text-sm font-medium text-[var(--ink-primary)]">Migraciones</div>
                  <div className="text-xs text-[var(--ink-secondary)] mt-0.5">Aplicar las migrations pendientes para llevar el esquema al día.</div>
                </div>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" onClick={loadDiagnose} disabled={running}>
                    Refrescar
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setConfirmBootstrap(true)}
                    loading={running}
                    disabled={diag.pendingMigrations.length === 0 && !running}
                  >
                    Aplicar migrations ({diag.pendingMigrations.length})
                  </Button>
                </div>
              </Card.Header>
              <Card.Body>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <h3 className="text-xs uppercase tracking-wide text-[var(--ink-tertiary)] mb-2">Aplicadas</h3>
                    <ul className="space-y-1">
                      {diag.appliedMigrations.map((m) => (
                        <li key={m} className="flex items-center gap-2 text-sm font-mono">
                          <Badge variant="success" size="sm" dot>ok</Badge>
                          <span>{m}</span>
                        </li>
                      ))}
                      {diag.appliedMigrations.length === 0 && (
                        <li className="text-sm text-[var(--ink-tertiary)]">Ninguna</li>
                      )}
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-xs uppercase tracking-wide text-[var(--ink-tertiary)] mb-2">Pendientes</h3>
                    <ul className="space-y-1">
                      {diag.pendingMigrations.map((m) => (
                        <li key={m} className="flex items-center gap-2 text-sm font-mono">
                          <Badge variant="warning" size="sm" dot>pendiente</Badge>
                          <span>{m}</span>
                        </li>
                      ))}
                      {diag.pendingMigrations.length === 0 && (
                        <li className="text-sm text-[var(--ink-tertiary)]">Sin pendientes ✓</li>
                      )}
                    </ul>
                  </div>
                </div>

                {lastResults && (
                  <div className="mt-4 pt-4 border-t border-[var(--border-default)]">
                    <h3 className="text-xs uppercase tracking-wide text-[var(--ink-tertiary)] mb-2">Última corrida</h3>
                    <ul className="space-y-1">
                      {lastResults.map((r) => (
                        <li key={r.name} className="flex items-center justify-between text-sm font-mono">
                          <span>{r.name}</span>
                          <span className="flex items-center gap-2">
                            {r.status === 'applied' && (
                              <Badge variant="success" size="sm">
                                Aplicada {r.durationMs}ms
                              </Badge>
                            )}
                            {r.status === 'skipped' && (
                              <Badge variant="neutral" size="sm">
                                Skipped
                              </Badge>
                            )}
                            {r.status === 'error' && (
                              <Badge variant="danger" size="sm">
                                Error: {r.error}
                              </Badge>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Card.Body>
            </Card>

            <Card noPadding>
              <Card.Header>
                <div>
                  <div className="text-sm font-medium text-[var(--ink-primary)]">Tablas en BD</div>
                  <div className="text-xs text-[var(--ink-secondary)] mt-0.5">Conteo de filas por tabla.</div>
                </div>
              </Card.Header>
              <Card.Body>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {Object.entries(diag.tables).map(([name, count]) => (
                    <div key={name} className="flex items-center justify-between p-2 rounded-md bg-[var(--bg-subtle)]">
                      <span className="text-xs font-mono text-[var(--ink-primary)] truncate">{name}</span>
                      <span className="text-sm tabular-nums font-medium text-[var(--ink-primary)]">{count}</span>
                    </div>
                  ))}
                </div>
              </Card.Body>
            </Card>

            <Card noPadding>
              <Card.Header>
                <div>
                  <div className="text-sm font-medium text-[var(--ink-primary)]">Storage</div>
                  <div className="text-xs text-[var(--ink-secondary)] mt-0.5">Buckets disponibles en Supabase Storage.</div>
                </div>
              </Card.Header>
              <Card.Body>
                <div className="flex flex-wrap gap-2">
                  {diag.buckets.length === 0 ? (
                    <span className="text-sm text-[var(--ink-tertiary)]">Sin buckets visibles.</span>
                  ) : (
                    diag.buckets.map((b) => (
                      <Badge key={b} variant="info" size="md">
                        {b}
                      </Badge>
                    ))
                  )}
                </div>
              </Card.Body>
            </Card>

            <Card noPadding>
              <Card.Header>
                <div>
                  <div className="text-sm font-medium text-[var(--ink-primary)]">Modo del sistema</div>
                  <div className="text-xs text-[var(--ink-secondary)] mt-0.5">
                    Actualmente en modo <strong>{diag.mode}</strong>. Seed = datos de ejemplo / Live = producción.
                  </div>
                </div>
                <Button variant="secondary" size="sm" onClick={() => setConfirmModeSwitch(true)}>
                  Cambiar a {diag.mode === 'live' ? 'seed' : 'live'}
                </Button>
              </Card.Header>
            </Card>
          </>
        )}
      </div>

      <ConfirmDialog
        open={confirmBootstrap}
        onClose={() => setConfirmBootstrap(false)}
        onConfirm={runBootstrap}
        title="¿Aplicar migrations pendientes?"
        description="Se ejecutarán las migraciones SQL pendientes contra la base de datos. Es seguro re-ejecutar — son idempotentes."
        confirmLabel="Aplicar"
        cancelLabel="Cancelar"
      />

      <ConfirmDialog
        open={confirmModeSwitch}
        onClose={() => setConfirmModeSwitch(false)}
        onConfirm={toggleMode}
        title="¿Cambiar modo del sistema?"
        description={`Cambiar de ${diag?.mode} a ${diag?.mode === 'live' ? 'seed' : 'live'} afecta el comportamiento global. ¿Continuar?`}
        confirmLabel="Cambiar"
        cancelLabel="Cancelar"
        variant="danger"
      />
    </AppLayout>
  );
}

function StatusCard({ label, value, tone }: { label: string; value: string; tone: 'success' | 'warning' | 'danger' | 'info' }) {
  return (
    <Card className="p-4">
      <div className="text-xs uppercase tracking-wide text-[var(--ink-tertiary)]">{label}</div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="text-2xl font-semibold tabular-nums text-[var(--ink-primary)]">{value}</span>
        <Badge variant={tone} size="sm" dot>·</Badge>
      </div>
    </Card>
  );
}
