'use client';

import { useEffect, useState } from 'react';
import { syncPending, listPending } from '@/lib/offlineMilk';

export function PwaRegister() {
  const [online, setOnline] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    // Registrar service worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch((err) => {
        console.warn('[PWA] No se pudo registrar el service worker:', err);
      });
    }

    setOnline(navigator.onLine);

    const refreshPending = () => {
      listPending().then((p) => setPendingCount(p.length)).catch(() => null);
    };

    const handleOnline = async () => {
      setOnline(true);
      await syncPending().catch(() => null);
      refreshPending();
    };
    const handleOffline = () => setOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    refreshPending();
    const interval = window.setInterval(refreshPending, 30000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.clearInterval(interval);
    };
  }, []);

  if (online && pendingCount === 0) return null;

  return (
    <div
      role="status"
      className={
        'fixed bottom-16 md:bottom-3 left-1/2 -translate-x-1/2 z-50 ' +
        'flex items-center gap-2 px-3 py-2 ' +
        'rounded-[var(--radius-md)] border border-[var(--border-default)] ' +
        'bg-[var(--surface)] shadow-[var(--shadow-md)] ' +
        'text-xs text-[var(--ink-primary)]'
      }
    >
      <span
        className={
          'inline-block w-2 h-2 rounded-full ' + (online ? 'bg-[var(--warning)]' : 'bg-[var(--danger)]')
        }
        aria-hidden
      />
      {!online && <span>Sin conexión — los registros se sincronizarán al volver.</span>}
      {online && pendingCount > 0 && (
        <>
          <span>{pendingCount} pendientes</span>
          <button
            type="button"
            onClick={async () => {
              await syncPending();
              const remaining = await listPending();
              setPendingCount(remaining.length);
            }}
            className="ml-1 text-[var(--info-default)] hover:underline"
          >
            Sincronizar
          </button>
        </>
      )}
    </div>
  );
}
