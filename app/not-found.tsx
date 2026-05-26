import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-base)] px-4 py-20">
      <div className="max-w-md w-full text-center">
        <div className="font-mono text-7xl font-semibold text-[var(--accent-default)] tabular-nums mb-2">404</div>
        <h1 className="text-xl font-semibold text-[var(--ink-primary)] mb-2">Página no encontrada</h1>
        <p className="text-sm text-[var(--ink-secondary)] mb-6">
          La ruta que buscas no existe o fue movida. Puede que el animal o recurso al que querías llegar haya sido eliminado.
        </p>
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-[var(--radius-md)] bg-[var(--accent-default)] hover:bg-[var(--accent-hover)] text-sm font-medium text-[var(--ink-on-accent)] transition-colors"
        >
          Volver al dashboard
        </Link>
      </div>
    </div>
  );
}
