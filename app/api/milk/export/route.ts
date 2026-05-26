import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/withAuth';
import { createServerSupabaseClient } from '@/lib/supabase';
import { buildMilkWorkbook, workbookToBuffer, type MilkExportRow } from '@/lib/excelExport';

export const dynamic = 'force-dynamic';

export const GET = withAuth(async (req: NextRequest) => {
  const url = new URL(req.url);
  const cattleId = url.searchParams.get('cattleId') ?? undefined;
  const startDate = url.searchParams.get('startDate') ?? undefined;
  const endDate = url.searchParams.get('endDate') ?? undefined;
  const shift = url.searchParams.get('shift') ?? undefined;

  const supabase = createServerSupabaseClient();
  let query = supabase
    .from('milk_production')
    .select('production_date, shift, liters, cattle:cattle(code, name), recorded_by_user:users!recorded_by(email)')
    .order('production_date', { ascending: false })
    .limit(10_000);

  if (cattleId) query = query.eq('cattle_id', cattleId);
  if (startDate) query = query.gte('production_date', startDate);
  if (endDate) query = query.lte('production_date', endDate);
  if (shift === 'mañana' || shift === 'tarde') query = query.eq('shift', shift);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  interface RawRow {
    production_date: string;
    shift: 'mañana' | 'tarde';
    liters: number;
    cattle: { code: string; name: string | null } | null;
    recorded_by_user: { email: string } | null;
  }

  const rows: MilkExportRow[] = ((data ?? []) as unknown as RawRow[]).map((r) => ({
    fecha: r.production_date,
    codigo: r.cattle?.code ?? '—',
    nombre: r.cattle?.name ?? null,
    turno: r.shift,
    litros: Number(r.liters),
    registrado_por: r.recorded_by_user?.email ?? null,
  }));

  const wb = buildMilkWorkbook(rows, { from: startDate, to: endDate });
  const buffer = workbookToBuffer(wb);

  const filename = `produccion-leche${startDate ? `_${startDate}` : ''}${endDate ? `_${endDate}` : ''}.xlsx`;
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
});
