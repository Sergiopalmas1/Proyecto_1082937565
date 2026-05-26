/**
 * Captura offline de producción láctea usando IndexedDB.
 * Diseño minimalista: una sola store de pendings.
 */

const DB_NAME = 'sigbovino';
const DB_VERSION = 1;
const STORE = 'milk_pending';

export interface PendingMilkEntry {
  id?: number;
  cattle_id: string;
  production_date: string; // YYYY-MM-DD
  shift: 'mañana' | 'tarde';
  liters: number;
  created_at: string; // ISO timestamp
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function queueMilk(entry: PendingMilkEntry): Promise<number> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const req = store.add({ ...entry, created_at: entry.created_at ?? new Date().toISOString() });
    req.onsuccess = () => resolve(req.result as number);
    req.onerror = () => reject(req.error);
  });
}

export async function listPending(): Promise<PendingMilkEntry[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const store = tx.objectStore(STORE);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as PendingMilkEntry[]);
    req.onerror = () => reject(req.error);
  });
}

export async function removePending(id: number): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function syncPending(): Promise<{ synced: number; failed: number; remaining: number }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const remaining = await listPending();
    return { synced: 0, failed: 0, remaining: remaining.length };
  }

  const pending = await listPending();
  let synced = 0;
  let failed = 0;

  for (const p of pending) {
    try {
      const res = await fetch('/api/milk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          cattle_id: p.cattle_id,
          production_date: p.production_date,
          shift: p.shift,
          liters: p.liters,
        }),
      });
      if (res.ok) {
        if (p.id !== undefined) await removePending(p.id);
        synced += 1;
      } else {
        failed += 1;
      }
    } catch {
      failed += 1;
    }
  }

  const remaining = await listPending();
  return { synced, failed, remaining: remaining.length };
}
