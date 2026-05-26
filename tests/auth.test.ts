import { describe, it, expect } from 'vitest';
import { createJWT, verifyJWT, generateTemporaryPassword } from '../lib/auth';

describe('lib/auth', () => {
  describe('JWT roundtrip', () => {
    it('verifies a token it just created', async () => {
      const token = await createJWT('user-123', 'a@b.com', 'admin');
      const payload = await verifyJWT(token);
      expect(payload).not.toBeNull();
      expect(payload?.userId).toBe('user-123');
      expect(payload?.email).toBe('a@b.com');
      expect(payload?.role).toBe('admin');
    });

    it('returns null for a tampered token', async () => {
      const token = await createJWT('u', 'e@e.com', 'operario');
      const tampered = token.slice(0, -3) + 'AAA';
      const payload = await verifyJWT(tampered);
      expect(payload).toBeNull();
    });

    it('returns null for a junk token', async () => {
      const payload = await verifyJWT('not.a.jwt');
      expect(payload).toBeNull();
    });
  });

  describe('generateTemporaryPassword', () => {
    it('produces a string of the requested length', () => {
      const p = generateTemporaryPassword(16);
      expect(p).toHaveLength(16);
    });

    it('uses only safe charset', () => {
      const p = generateTemporaryPassword(40);
      expect(/^[A-Za-z0-9]+$/.test(p)).toBe(true);
    });

    it('returns different values on consecutive calls', () => {
      const a = generateTemporaryPassword();
      const b = generateTemporaryPassword();
      expect(a).not.toBe(b);
    });
  });
});
