import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/withAuth';
import { createServerSupabaseClient } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

interface Ctx {
  params: { id: string } | Promise<{ id: string }>;
}

async function resolveId(ctx: Ctx): Promise<string> {
  const p = await ctx.params;
  return p.id;
}

export const GET = withAuth(async (req: NextRequest, ctx: unknown) => {
  const cattleId = await resolveId(ctx as Ctx);
  const url = new URL(req.url);
  const days = Math.min(Math.max(parseInt(url.searchParams.get('days') ?? '90', 10), 7), 365);

  const supabase = createServerSupabaseClient();
  const from = new Date();
  from.setDate(from.getDate() - (days - 1));
  const fromStr = from.toISOString().slice(0, 10);

  const { data, error } = await supabase
    .from('milk_production')
    .select('production_date, shift, liters')
    .eq('cattle_id', cattleId)
    .gte('production_date', fromStr)
    .order('production_date', { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const byDay = new Map<string, { am: number; pm: number; total: number }>();
  for (const r of data ?? []) {
    const k = r.production_date as string;
    const cur = byDay.get(k) ?? { am: 0, pm: 0, total: 0 };
    if (r.shift === 'mañana') cur.am += Number(r.liters);
    else cur.pm += Number(r.liters);
    cur.total = cur.am + cur.pm;
    byDay.set(k, cur);
  }

  const series: Array<{ date: string; am: number; pm: number; total: number }> = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(from);
    d.setDate(d.getDate() + i);
    const k = d.toISOString().slice(0, 10);
    const e = byDay.get(k);
    series.push({
      date: k,
      am: e ? Math.round(e.am * 10) / 10 : 0,
      pm: e ? Math.round(e.pm * 10) / 10 : 0,
      total: e ? Math.round(e.total * 10) / 10 : 0,
    });
  }

  const totals = series.reduce(
    (acc, p) => {
      acc.sum += p.total;
      if (p.total > 0) {
        acc.entries += 1;
        if (p.total > acc.peak) acc.peak = p.total;
      }
      return acc;
    },
    { sum: 0, entries: 0, peak: 0 }
  );

  const avg = totals.entries > 0 ? Math.round((totals.sum / totals.entries) * 10) / 10 : 0;

  return NextResponse.json({
    series,
    summary: {
      avg_per_active_day: avg,
      peak: Math.round(totals.peak * 10) / 10,
      total: Math.round(totals.sum * 10) / 10,
      active_days: totals.entries,
      span_days: days,
    },
  });
});
