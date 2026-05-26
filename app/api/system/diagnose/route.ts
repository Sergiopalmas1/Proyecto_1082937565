import { NextRequest, NextResponse } from 'next/server';
import { withRole } from '@/lib/withAuth';
import { diagnoseDatabase, getSystemMode } from '@/lib/migrate';

export const dynamic = 'force-dynamic';

export const GET = withRole(['admin'])(async (_req: NextRequest) => {
  const [diag, mode] = await Promise.all([diagnoseDatabase(), getSystemMode()]);
  return NextResponse.json({ ...diag, mode });
});
