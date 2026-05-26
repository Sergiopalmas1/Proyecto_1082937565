import { describe, it, expect, beforeEach } from 'vitest';
import 'fake-indexeddb/auto';
import { queueMilk, listPending, removePending } from '../lib/offlineMilk';

describe('lib/offlineMilk (IndexedDB queue)', () => {
  beforeEach(async () => {
    // Vacía la store entre tests
    const pending = await listPending();
    for (const p of pending) {
      if (p.id !== undefined) await removePending(p.id);
    }
  });

  it('queues an entry and lists it back', async () => {
    const id = await queueMilk({
      cattle_id: 'cattle-1',
      production_date: '2026-05-26',
      shift: 'mañana',
      liters: 22.5,
      created_at: new Date().toISOString(),
    });
    expect(typeof id).toBe('number');
    const all = await listPending();
    expect(all).toHaveLength(1);
    expect(all[0].cattle_id).toBe('cattle-1');
    expect(all[0].liters).toBe(22.5);
  });

  it('removes a pending entry by id', async () => {
    const id = await queueMilk({
      cattle_id: 'cattle-2',
      production_date: '2026-05-26',
      shift: 'tarde',
      liters: 10,
      created_at: new Date().toISOString(),
    });
    await removePending(id);
    const all = await listPending();
    expect(all).toHaveLength(0);
  });

  it('queues multiple entries with independent ids', async () => {
    const a = await queueMilk({ cattle_id: 'c1', production_date: '2026-05-26', shift: 'mañana', liters: 12, created_at: '' });
    const b = await queueMilk({ cattle_id: 'c2', production_date: '2026-05-26', shift: 'tarde', liters: 8, created_at: '' });
    expect(a).not.toBe(b);
    const all = await listPending();
    expect(all.map((p) => p.cattle_id).sort()).toEqual(['c1', 'c2']);
  });
});
