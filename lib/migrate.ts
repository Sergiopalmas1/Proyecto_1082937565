import fs from 'fs/promises';
import path from 'path';
import postgres from 'postgres';
import { createHash } from 'crypto';

export type MigrationResult =
  | { name: string; status: 'applied'; durationMs: number }
  | { name: string; status: 'skipped'; reason: 'already-applied' }
  | { name: string; status: 'error'; error: string };

const MIGRATIONS_DIR = path.join(process.cwd(), 'supabase', 'migrations');

function getConnString(): string {
  const url =
    process.env.SUPABASE_SIGBOVINO_POSTGRES_URL_NON_POOLING ||
    process.env.SUPABASE_SIGBOVINO_POSTGRES_URL;
  if (!url) throw new Error('SUPABASE_SIGBOVINO_POSTGRES_URL no configurada');
  return url;
}

async function ensureMigrationsTable(sql: postgres.Sql): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS _migrations (
      id BIGSERIAL PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      checksum TEXT
    )
  `;
}

async function listAppliedMigrations(sql: postgres.Sql): Promise<Set<string>> {
  const rows = await sql<{ name: string }[]>`SELECT name FROM _migrations`;
  return new Set(rows.map((r) => r.name));
}

async function listMigrationFiles(): Promise<string[]> {
  const files = await fs.readdir(MIGRATIONS_DIR);
  return files.filter((f) => f.endsWith('.sql')).sort();
}

export async function runMigrations(): Promise<MigrationResult[]> {
  const sql = postgres(getConnString(), { ssl: 'require', max: 1, prepare: false });
  const results: MigrationResult[] = [];

  try {
    await ensureMigrationsTable(sql);
    const applied = await listAppliedMigrations(sql);
    const files = await listMigrationFiles();

    for (const file of files) {
      if (applied.has(file)) {
        results.push({ name: file, status: 'skipped', reason: 'already-applied' });
        continue;
      }
      const filePath = path.join(MIGRATIONS_DIR, file);
      const content = await fs.readFile(filePath, 'utf-8');
      const checksum = createHash('sha256').update(content).digest('hex');
      const t0 = Date.now();
      try {
        await sql.unsafe(content);
        await sql`INSERT INTO _migrations (name, checksum) VALUES (${file}, ${checksum})`;
        results.push({ name: file, status: 'applied', durationMs: Date.now() - t0 });
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        results.push({ name: file, status: 'error', error: msg });
        break;
      }
    }

    return results;
  } finally {
    await sql.end();
  }
}

export async function diagnoseDatabase(): Promise<{
  connected: boolean;
  tables: Record<string, number>;
  appliedMigrations: string[];
  pendingMigrations: string[];
  buckets: string[];
  error?: string;
}> {
  const sql = postgres(getConnString(), { ssl: 'require', max: 1, prepare: false });
  try {
    const tableRows = await sql<{ table_name: string }[]>`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' ORDER BY table_name
    `;
    const tables: Record<string, number> = {};
    for (const t of tableRows) {
      try {
        const r = await sql.unsafe(`SELECT COUNT(*)::int AS n FROM "${t.table_name}"`);
        tables[t.table_name] = (r[0] as unknown as { n: number }).n;
      } catch {
        tables[t.table_name] = -1;
      }
    }

    let appliedMigrations: string[] = [];
    try {
      const m = await sql<{ name: string }[]>`SELECT name FROM _migrations ORDER BY name`;
      appliedMigrations = m.map((r) => r.name);
    } catch {
      // tabla aún no existe
    }

    const allFiles = await listMigrationFiles();
    const pendingMigrations = allFiles.filter((f) => !appliedMigrations.includes(f));

    let buckets: string[] = [];
    try {
      const b = await sql<{ name: string }[]>`SELECT name FROM storage.buckets ORDER BY name`;
      buckets = b.map((r) => r.name);
    } catch {
      // sin acceso o sin extensión
    }

    return { connected: true, tables, appliedMigrations, pendingMigrations, buckets };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {
      connected: false,
      tables: {},
      appliedMigrations: [],
      pendingMigrations: [],
      buckets: [],
      error: msg,
    };
  } finally {
    await sql.end();
  }
}

export async function getSystemMode(): Promise<'seed' | 'live'> {
  const sql = postgres(getConnString(), { ssl: 'require', max: 1, prepare: false });
  try {
    const rows = await sql<{ value: unknown }[]>`
      SELECT value FROM system_config WHERE key = 'mode'
    `;
    if (rows.length === 0) return 'live';
    const v = rows[0].value;
    return v === 'seed' ? 'seed' : 'live';
  } catch {
    return 'live';
  } finally {
    await sql.end();
  }
}

export async function setSystemMode(mode: 'seed' | 'live', updatedBy?: string): Promise<void> {
  const sql = postgres(getConnString(), { ssl: 'require', max: 1, prepare: false });
  try {
    await sql`
      INSERT INTO system_config (key, value, updated_by, updated_at)
      VALUES ('mode', ${JSON.stringify(mode)}::jsonb, ${updatedBy ?? null}, now())
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()
    `;
  } finally {
    await sql.end();
  }
}
