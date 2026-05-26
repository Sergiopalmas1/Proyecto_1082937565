import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/withAuth';
import { SafeUser } from '@/lib/types';
import { createServerSupabaseClient } from '@/lib/supabase';
import { ReproductionService } from '@/lib/reproductionService';
import { getVaccinationAlerts } from '@/lib/vaccinationService';

export const dynamic = 'force-dynamic';

interface MilkTrendPoint {
  date: string;
  total: number;
  avg: number;
}

interface TopProducer {
  cattle_id: string;
  code: string;
  name: string | null;
  avg_liters: number;
}

async function getMilkTrend(supabase: ReturnType<typeof createServerSupabaseClient>): Promise<MilkTrendPoint[]> {
  const from = new Date();
  from.setDate(from.getDate() - 29);
  const fromStr = from.toISOString().slice(0, 10);

  const { data } = await supabase
    .from('milk_production')
    .select('production_date, liters')
    .gte('production_date', fromStr)
    .order('production_date', { ascending: true });

  if (!data) return [];

  const dayTotals = new Map<string, { total: number; entries: number }>();
  for (const row of data) {
    const k = row.production_date;
    const cur = dayTotals.get(k) ?? { total: 0, entries: 0 };
    cur.total += Number(row.liters);
    cur.entries += 1;
    dayTotals.set(k, cur);
  }

  const series: MilkTrendPoint[] = [];
  for (let i = 0; i < 30; i++) {
    const d = new Date(from);
    d.setDate(d.getDate() + i);
    const k = d.toISOString().slice(0, 10);
    const entry = dayTotals.get(k);
    series.push({
      date: k,
      total: entry ? Math.round(entry.total * 10) / 10 : 0,
      avg: entry && entry.entries > 0 ? Math.round((entry.total / entry.entries) * 10) / 10 : 0,
    });
  }
  return series;
}

async function getTopProducers(supabase: ReturnType<typeof createServerSupabaseClient>): Promise<TopProducer[]> {
  const from = new Date();
  from.setDate(from.getDate() - 29);
  const fromStr = from.toISOString().slice(0, 10);

  const { data } = await supabase
    .from('milk_production')
    .select('cattle_id, liters, cattle:cattle(id, code, name)')
    .gte('production_date', fromStr);

  if (!data) return [];

  const acc = new Map<string, { code: string; name: string | null; sum: number; count: number }>();
  for (const row of data as unknown as Array<{ cattle_id: string; liters: number; cattle: { code: string; name: string | null } | null }>) {
    if (!row.cattle) continue;
    const cur = acc.get(row.cattle_id) ?? { code: row.cattle.code, name: row.cattle.name, sum: 0, count: 0 };
    cur.sum += Number(row.liters);
    cur.count += 1;
    acc.set(row.cattle_id, cur);
  }

  return [...acc.entries()]
    .map(([cattle_id, v]) => ({
      cattle_id,
      code: v.code,
      name: v.name,
      avg_liters: Math.round((v.sum / Math.max(v.count, 1)) * 10) / 10,
    }))
    .sort((a, b) => b.avg_liters - a.avg_liters)
    .slice(0, 5);
}

async function getPendingMilk(supabase: ReturnType<typeof createServerSupabaseClient>): Promise<number> {
  const today = new Date().toISOString().slice(0, 10);
  const [{ count: activeFemales }, { data: todayEntries }] = await Promise.all([
    supabase.from('cattle').select('id', { count: 'exact', head: true }).eq('status', 'activo').eq('sex', 'hembra'),
    supabase.from('milk_production').select('cattle_id').eq('production_date', today),
  ]);
  const recordedToday = new Set((todayEntries ?? []).map((r) => r.cattle_id));
  return Math.max((activeFemales ?? 0) - recordedToday.size, 0);
}

async function getRecentActivity(supabase: ReturnType<typeof createServerSupabaseClient>) {
  const { data } = await supabase
    .from('audit_log')
    .select('id, occurred_at, actor_email, actor_role, action, entity_type, entity_id')
    .order('occurred_at', { ascending: false })
    .limit(8);
  return data ?? [];
}

export const GET = withAuth(async (_req: NextRequest, _ctx: unknown, user: SafeUser) => {
  const supabase = createServerSupabaseClient();

  if (user.role === 'admin') {
    const [
      cattleCount,
      activeCattleCount,
      shedsCount,
      productionAlerts,
      vaccinationAlerts,
      reproductiveCount,
      milkTrend,
      topProducers,
      pendingMilk,
      activity,
    ] = await Promise.all([
      supabase.from('cattle').select('id', { count: 'exact', head: true }),
      supabase.from('cattle').select('id', { count: 'exact', head: true }).eq('status', 'activo'),
      supabase.from('sheds').select('id', { count: 'exact', head: true }),
      supabase.from('production_alerts').select('id', { count: 'exact', head: true }).eq('is_resolved', false),
      getVaccinationAlerts(),
      ReproductionService.getReproductiveAlertCount(),
      getMilkTrend(supabase),
      getTopProducers(supabase),
      getPendingMilk(supabase),
      getRecentActivity(supabase),
    ]);

    const totalMilkToday = milkTrend[milkTrend.length - 1]?.total ?? 0;
    const totalMilk7d = milkTrend.slice(-7).reduce((a, b) => a + b.total, 0);
    const totalMilk30d = milkTrend.reduce((a, b) => a + b.total, 0);

    return NextResponse.json({
      success: true,
      data: {
        user: { id: user.id, name: user.name, role: user.role },
        counts: {
          total_cattle: cattleCount.count ?? 0,
          active_cattle: activeCattleCount.count ?? 0,
          total_sheds: shedsCount.count ?? 0,
        },
        milk: {
          today: totalMilkToday,
          last7d: Math.round(totalMilk7d * 10) / 10,
          last30d: Math.round(totalMilk30d * 10) / 10,
          trend: milkTrend,
        },
        alerts: {
          vaccination: vaccinationAlerts.length,
          production_drop: productionAlerts.count ?? 0,
          reproductive: reproductiveCount,
        },
        pending: {
          milk_production: pendingMilk,
          observations: vaccinationAlerts.filter((a) => a.days_until_due <= 7).length,
        },
        top_producers: topProducers,
        upcoming_vaccinations: vaccinationAlerts.slice(0, 5),
        activity,
      },
    });
  }

  if (user.role === 'veterinario') {
    const vaccinationAlerts = await getVaccinationAlerts();
    const reproductiveCount = await ReproductionService.getReproductiveAlertCount();
    return NextResponse.json({
      success: true,
      data: {
        user: { id: user.id, name: user.name, role: user.role },
        alerts: { vaccination: vaccinationAlerts.length, reproductive: reproductiveCount },
        upcoming_vaccinations: vaccinationAlerts.slice(0, 5),
      },
    });
  }

  // operario
  const pendingMilk = await getPendingMilk(supabase);
  const vaccinationAlerts = await getVaccinationAlerts();
  return NextResponse.json({
    success: true,
    data: {
      user: { id: user.id, name: user.name, role: user.role },
      pending: {
        milk_production: pendingMilk,
        observations: vaccinationAlerts.filter((a) => a.days_until_due <= 7).length,
      },
    },
  });
});
