/**
 * Seed de datos demo para SIGBOVINO.
 *
 * Idempotente: detecta si la finca ya tiene >5 animales y no hace nada.
 * Pensado para arrancar un demo del dashboard rápidamente.
 */

import { createServerSupabaseClient } from '@/lib/supabase';
import type { SafeUser } from '@/lib/types';

interface SeedReport {
  alreadySeeded: boolean;
  sheds: number;
  cattle: number;
  vaccineTypes: number;
  milkRecords: number;
  vaccinations: number;
  reproductiveEvents: number;
}

const SHED_NAMES = [
  { name: 'Establo Norte', type: 'establo', max_capacity: 40 },
  { name: 'Pastizal Sur', type: 'pastizal', max_capacity: 80 },
  { name: 'Corral Lechero', type: 'corral', max_capacity: 25 },
  { name: 'Sala de Parto', type: 'parto', max_capacity: 8 },
];

const COW_NAMES = [
  'Lucero', 'Estrella', 'Manchas', 'Linda', 'Princesa', 'Florinda',
  'Lola', 'Rosita', 'Camila', 'Magnolia', 'Sofía', 'Aurora',
  'Margarita', 'Bonita', 'Trinidad',
];

const BULL_NAMES = ['Toño', 'Sansón', 'Bravo', 'Rayo'];

const BREEDS = ['Holstein', 'Jersey', 'Pardo Suizo', 'Cebú'];
const COLORS = ['Blanco y negro', 'Castaño', 'Negro', 'Pinto', 'Bayo'];

const VACCINE_TYPES = [
  { name: 'Fiebre aftosa', periodicity_days: 180, is_mandatory: true },
  { name: 'Brucelosis', periodicity_days: 365, is_mandatory: true, allowed_sex: 'hembra' },
  { name: 'Carbón sintomático', periodicity_days: 365, is_mandatory: false },
  { name: 'IBR/DVB', periodicity_days: 180, is_mandatory: false },
];

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randLiters(mean: number): number {
  // Variación realista: pico mañana ~ mean, tarde ~ 0.7*mean, ruido ±2L
  const noise = (Math.random() - 0.5) * 4;
  return Math.max(0, Math.round((mean + noise) * 10) / 10);
}

export async function seedDemoData(actor: Pick<SafeUser, 'id' | 'email' | 'role'>): Promise<SeedReport> {
  const supabase = createServerSupabaseClient();

  // Idempotencia: si ya hay >5 animales, no seedeamos
  const { count: existingCattle } = await supabase.from('cattle').select('id', { count: 'exact', head: true });
  if ((existingCattle ?? 0) > 5) {
    return {
      alreadySeeded: true,
      sheds: 0,
      cattle: existingCattle ?? 0,
      vaccineTypes: 0,
      milkRecords: 0,
      vaccinations: 0,
      reproductiveEvents: 0,
    };
  }

  // 1. Bodegas
  let shedsCreated = 0;
  const shedIds: string[] = [];
  for (const s of SHED_NAMES) {
    const { data: existing } = await supabase.from('sheds').select('id').eq('name', s.name).maybeSingle();
    if (existing) {
      shedIds.push(existing.id);
      continue;
    }
    const { data } = await supabase
      .from('sheds')
      .insert({ name: s.name, type: s.type, max_capacity: s.max_capacity, is_active: true })
      .select('id')
      .single();
    if (data) {
      shedIds.push(data.id);
      shedsCreated += 1;
    }
  }

  // 2. Tipos de vacuna
  let vaccineTypesCreated = 0;
  const vaccineTypeIds: { id: string; name: string; periodicity_days: number }[] = [];
  for (const v of VACCINE_TYPES) {
    const { data: existing } = await supabase.from('vaccine_types').select('id, name, periodicity_days').eq('name', v.name).maybeSingle();
    if (existing) {
      vaccineTypeIds.push(existing);
      continue;
    }
    const { data } = await supabase
      .from('vaccine_types')
      .insert({
        name: v.name,
        periodicity_days: v.periodicity_days,
        is_mandatory: v.is_mandatory,
        allowed_sex: v.allowed_sex ?? null,
        is_active: true,
      })
      .select('id, name, periodicity_days')
      .single();
    if (data) {
      vaccineTypeIds.push(data);
      vaccineTypesCreated += 1;
    }
  }

  // 3. Animales (15 hembras + 4 machos)
  const cattleRecords: Array<{ id: string; code: string; sex: 'macho' | 'hembra'; birth_date: string }> = [];
  let codeCounter = 1000;

  for (const name of COW_NAMES) {
    const code = `BV-${codeCounter++}`;
    const birth = daysAgo(randInt(365, 365 * 6));
    const { data } = await supabase
      .from('cattle')
      .insert({
        code,
        name,
        sex: 'hembra',
        birth_date: isoDate(birth),
        breed: pick(BREEDS),
        color: pick(COLORS),
        weight_kg: randInt(380, 580),
        shed_id: shedIds[randInt(0, shedIds.length - 1)] ?? null,
        status: 'activo',
        estimated_value: randInt(2_500_000, 4_500_000),
        created_by: actor.id,
      })
      .select('id, code, sex, birth_date')
      .single();
    if (data) cattleRecords.push({ id: data.id, code: data.code, sex: 'hembra', birth_date: data.birth_date });
  }

  for (const name of BULL_NAMES) {
    const code = `BV-${codeCounter++}`;
    const birth = daysAgo(randInt(700, 365 * 7));
    const { data } = await supabase
      .from('cattle')
      .insert({
        code,
        name,
        sex: 'macho',
        birth_date: isoDate(birth),
        breed: pick(BREEDS),
        color: pick(COLORS),
        weight_kg: randInt(650, 950),
        shed_id: shedIds[0] ?? null,
        status: 'activo',
        estimated_value: randInt(5_500_000, 8_500_000),
        created_by: actor.id,
      })
      .select('id, code, sex, birth_date')
      .single();
    if (data) cattleRecords.push({ id: data.id, code: data.code, sex: 'macho', birth_date: data.birth_date });
  }

  // 4. Producción de leche — 30 días, hembras (no todas todos los días)
  const females = cattleRecords.filter((c) => c.sex === 'hembra');
  const milkInserts: Array<{ cattle_id: string; production_date: string; shift: 'mañana' | 'tarde'; liters: number; recorded_by: string }> = [];

  for (let day = 29; day >= 0; day--) {
    const date = isoDate(daysAgo(day));
    for (const f of females) {
      // 92% de probabilidad de registro por hembra por día
      if (Math.random() > 0.92) continue;
      const mean = randInt(14, 22);
      milkInserts.push({
        cattle_id: f.id,
        production_date: date,
        shift: 'mañana',
        liters: randLiters(mean),
        recorded_by: actor.id,
      });
      if (Math.random() > 0.15) {
        milkInserts.push({
          cattle_id: f.id,
          production_date: date,
          shift: 'tarde',
          liters: randLiters(mean * 0.7),
          recorded_by: actor.id,
        });
      }
    }
  }

  let milkRecordsCreated = 0;
  if (milkInserts.length > 0) {
    // Inserciones por lotes de 200 para evitar timeouts
    for (let i = 0; i < milkInserts.length; i += 200) {
      const chunk = milkInserts.slice(i, i + 200);
      const { error } = await supabase.from('milk_production').insert(chunk);
      if (!error) milkRecordsCreated += chunk.length;
    }
  }

  // 5. Vacunaciones — al menos una vacuna por animal
  let vaccinationsCreated = 0;
  for (const animal of cattleRecords) {
    for (const vt of vaccineTypeIds.slice(0, 2)) {
      const appliedDaysAgo = randInt(10, vt.periodicity_days - 5);
      const appliedDate = daysAgo(appliedDaysAgo);
      const nextDose = new Date(appliedDate);
      nextDose.setDate(nextDose.getDate() + vt.periodicity_days);

      const { error } = await supabase.from('vaccinations').insert({
        cattle_id: animal.id,
        vaccine_type_id: vt.id,
        vaccine_name: vt.name,
        applied_date: isoDate(appliedDate),
        next_dose_date: isoDate(nextDose),
        dose: '5 ml',
        applied_by: actor.id,
      });
      if (!error) vaccinationsCreated += 1;
    }
  }

  // 6. Eventos reproductivos — algunas hembras gestantes
  let reproEventsCreated = 0;
  const reproFemales = females.slice(0, Math.min(5, females.length));
  for (const f of reproFemales) {
    const daysSinceServicio = randInt(60, 250);
    const eventDate = daysAgo(daysSinceServicio);
    const expectedBirth = new Date(eventDate);
    expectedBirth.setDate(expectedBirth.getDate() + 283);

    const { error } = await supabase.from('reproductive_events').insert({
      cattle_id: f.id,
      event_type: 'preñez',
      event_date: isoDate(eventDate),
      expected_birth: isoDate(expectedBirth),
      notes: 'Confirmada por palpación',
      registered_by: actor.id,
    });
    if (!error) reproEventsCreated += 1;
  }

  return {
    alreadySeeded: false,
    sheds: shedsCreated,
    cattle: cattleRecords.length,
    vaccineTypes: vaccineTypesCreated,
    milkRecords: milkRecordsCreated,
    vaccinations: vaccinationsCreated,
    reproductiveEvents: reproEventsCreated,
  };
}

export async function purgeDemoData(): Promise<{ deleted: Record<string, number> }> {
  const supabase = createServerSupabaseClient();
  const deleted: Record<string, number> = {};

  // Borrado en orden para respetar FKs
  for (const table of ['production_alerts', 'milk_production', 'vaccinations', 'reproductive_events', 'cattle_audit', 'cattle', 'sheds', 'vaccine_types']) {
    const { count } = await supabase.from(table).select('id', { count: 'exact', head: true });
    if (count && count > 0) {
      await supabase.from(table).delete().not('id', 'is', null);
      deleted[table] = count;
    }
  }
  return { deleted };
}
