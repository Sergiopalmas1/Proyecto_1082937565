import { Skeleton } from '@/components/ui/Skeleton';

export type PageSkeletonVariant = 'dashboard' | 'list' | 'detail' | 'form' | 'simple';

interface Props {
  variant?: PageSkeletonVariant;
  rows?: number;
}

/**
 * Esqueleto de página reutilizable. Respeta el sistema de diseño Tech-agro:
 * tokens CSS, sin colores hex inline, espaciado consistente con el resto
 * de páginas (`space-y-6`, paddings de AppLayout).
 */
export function PageSkeleton({ variant = 'simple', rows = 8 }: Props) {
  switch (variant) {
    case 'dashboard':
      return (
        <div className="space-y-6">
          <div className="space-y-2">
            <Skeleton variant="text" width="180px" />
            <Skeleton variant="text" width="240px" />
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Skeleton variant="card" height="100px" />
            <Skeleton variant="card" height="100px" />
            <Skeleton variant="card" height="100px" />
            <Skeleton variant="card" height="100px" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Skeleton variant="rect" height="320px" className="lg:col-span-2" />
            <Skeleton variant="rect" height="320px" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Skeleton variant="rect" height="240px" />
            <Skeleton variant="rect" height="240px" />
          </div>
        </div>
      );

    case 'list':
      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <Skeleton variant="text" width="200px" />
              <Skeleton variant="text" width="320px" />
            </div>
            <Skeleton variant="rect" width="140px" height="36px" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Skeleton variant="rect" height="40px" />
            <Skeleton variant="rect" height="40px" />
            <Skeleton variant="rect" height="40px" />
          </div>

          <div className="border border-[var(--border-default)] rounded-[var(--radius-lg)] overflow-hidden bg-[var(--surface)]">
            <div className="px-4 py-3 border-b border-[var(--border-default)] bg-[var(--bg-subtle)]">
              <Skeleton variant="text" width="100%" />
            </div>
            <div className="divide-y divide-[var(--border-default)]">
              {Array.from({ length: rows }).map((_, i) => (
                <div key={i} className="px-4 py-3">
                  <Skeleton variant="text" width="100%" />
                </div>
              ))}
            </div>
          </div>
        </div>
      );

    case 'detail':
      return (
        <div className="space-y-5">
          <Skeleton variant="text" width="160px" />
          <div className="border border-[var(--border-default)] rounded-[var(--radius-lg)] p-5 bg-[var(--surface)]">
            <div className="flex flex-col md:flex-row gap-5">
              <Skeleton variant="rect" width="192px" height="192px" />
              <div className="flex-1 space-y-3">
                <Skeleton variant="text" width="40%" />
                <Skeleton variant="text" width="60%" />
                <Skeleton variant="text" width="50%" />
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
                  <Skeleton variant="text" />
                  <Skeleton variant="text" />
                  <Skeleton variant="text" />
                  <Skeleton variant="text" />
                </div>
              </div>
            </div>
          </div>
          <Skeleton variant="rect" height="40px" />
          <Skeleton variant="rect" height="320px" />
        </div>
      );

    case 'form':
      return (
        <div className="space-y-5 max-w-3xl">
          <Skeleton variant="text" width="180px" />
          <div className="space-y-2">
            <Skeleton variant="text" width="240px" />
            <Skeleton variant="text" width="60%" />
          </div>
          <div className="space-y-4">
            <Skeleton variant="rect" height="180px" />
            <Skeleton variant="rect" height="180px" />
            <Skeleton variant="rect" height="120px" />
            <div className="flex justify-end gap-2">
              <Skeleton variant="rect" width="100px" height="36px" />
              <Skeleton variant="rect" width="140px" height="36px" />
            </div>
          </div>
        </div>
      );

    case 'simple':
    default:
      return (
        <div className="space-y-4">
          <Skeleton variant="text" width="200px" />
          <Skeleton variant="rect" height="80px" />
          <Skeleton variant="rect" height="240px" />
        </div>
      );
  }
}
