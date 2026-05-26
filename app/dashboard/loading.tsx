import { PageSkeleton } from '@/components/layout/PageSkeleton';

export default function Loading() {
  return (
    <div className="min-h-screen px-4 md:px-6 py-4 bg-[var(--bg-base)]">
      <PageSkeleton variant="dashboard" />
    </div>
  );
}
