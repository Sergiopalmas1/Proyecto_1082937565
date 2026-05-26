import { describe, it, expect } from 'vitest';
import {
  loginSchema,
  createCattleSchema,
  createMilkProductionSchema,
  createShedSchema,
  changePasswordSchema,
} from '../lib/validators';

describe('lib/validators', () => {
  describe('loginSchema', () => {
    it('accepts a valid login payload', () => {
      const r = loginSchema.safeParse({ email: 'a@b.com', password: '123456' });
      expect(r.success).toBe(true);
    });

    it('rejects invalid email', () => {
      const r = loginSchema.safeParse({ email: 'not-an-email', password: '123456' });
      expect(r.success).toBe(false);
    });

    it('rejects short password', () => {
      const r = loginSchema.safeParse({ email: 'a@b.com', password: '12' });
      expect(r.success).toBe(false);
    });
  });

  describe('changePasswordSchema', () => {
    it('requires new_password ≥ 8 chars', () => {
      expect(changePasswordSchema.safeParse({ current_password: 'oldpw1', new_password: '1234567' }).success).toBe(false);
      expect(changePasswordSchema.safeParse({ current_password: 'oldpw1', new_password: '12345678' }).success).toBe(true);
    });
  });

  describe('createCattleSchema', () => {
    it('accepts a minimal valid cattle', () => {
      const r = createCattleSchema.safeParse({
        code: 'A-001',
        sex: 'hembra',
        birth_date: '2024-01-15',
      });
      expect(r.success).toBe(true);
    });

    it('rejects invalid sex', () => {
      const r = createCattleSchema.safeParse({
        code: 'A-001',
        sex: 'otro',
        birth_date: '2024-01-15',
      });
      expect(r.success).toBe(false);
    });

    it('rejects malformed birth_date', () => {
      const r = createCattleSchema.safeParse({
        code: 'A-001',
        sex: 'hembra',
        birth_date: '15/01/2024',
      });
      expect(r.success).toBe(false);
    });
  });

  describe('createMilkProductionSchema (RN-12 inputs)', () => {
    it('accepts a value within bounds', () => {
      const r = createMilkProductionSchema.safeParse({
        cattle_id: '00000000-0000-0000-0000-000000000001',
        production_date: '2026-05-26',
        shift: 'mañana',
        liters: 22.5,
      });
      expect(r.success).toBe(true);
    });

    it('rejects negative liters', () => {
      const r = createMilkProductionSchema.safeParse({
        cattle_id: '00000000-0000-0000-0000-000000000001',
        production_date: '2026-05-26',
        shift: 'tarde',
        liters: -1,
      });
      expect(r.success).toBe(false);
    });

    it('rejects > 60 liters (single shift cap)', () => {
      const r = createMilkProductionSchema.safeParse({
        cattle_id: '00000000-0000-0000-0000-000000000001',
        production_date: '2026-05-26',
        shift: 'mañana',
        liters: 61,
      });
      expect(r.success).toBe(false);
    });
  });

  describe('createShedSchema', () => {
    it('accepts a valid shed', () => {
      const r = createShedSchema.safeParse({ name: 'Establo Norte', type: 'establo', max_capacity: 30 });
      expect(r.success).toBe(true);
    });

    it('rejects an unknown type', () => {
      const r = createShedSchema.safeParse({ name: 'Establo Norte', type: 'galponcito', max_capacity: 30 });
      expect(r.success).toBe(false);
    });
  });
});
