'use client';

import Link from 'next/link';
import { AlertTriangle, RotateCcw, LayoutDashboard } from 'lucide-react';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-base)] px-4 py-20">
      <div className="max-w-lg w-full rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--surface)] p-8 shadow-[var(--shadow-md)]">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-[var(--radius-md)] bg-[var(--danger-subtle)] flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-[var(--danger)]" strokeWidth={1.75} />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-[var(--ink-primary)]">Algo salió mal</h1>
            <p className="text-sm text-[var(--ink-secondary)]">Ocurrió un error inesperado en la página.</p>
          </div>
        </div>

        {error.message && (
          <pre className="text-left text-xs font-mono text-[var(--ink-tertiary)] bg-[var(--bg-subtle)] border border-[var(--border-default)] p-3 rounded-[var(--radius-md)] overflow-auto mb-5 max-h-40">
            {error.message}
            {error.digest && (
              <>
                {'\n\n'}digest: {error.digest}
              </>
            )}
          </pre>
        )}

        <div className="flex flex-col sm:flex-row gap-2 sm:justify-end">
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center gap-2 h-9 px-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-sm text-[var(--ink-primary)] transition-colors"
          >
            <LayoutDashboard className="w-3.5 h-3.5" strokeWidth={1.5} />
            Volver al dashboard
          </Link>
          <button
            onClick={() => reset()}
            className="inline-flex items-center justify-center gap-2 h-9 px-3 rounded-[var(--radius-md)] bg-[var(--accent-default)] hover:bg-[var(--accent-hover)] text-sm font-medium text-[var(--ink-on-accent)] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
            Reintentar
          </button>
        </div>
      </div>
    </div>
  );
}
