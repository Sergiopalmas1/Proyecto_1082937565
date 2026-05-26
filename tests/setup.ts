// Test setup: minimal env vars + happy-dom polyfills
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-secret-must-be-long-enough-for-hs256';
process.env.SUPABASE_SIGBOVINO_SUPABASE_URL = process.env.SUPABASE_SIGBOVINO_SUPABASE_URL ?? 'http://localhost:54321';
process.env.SUPABASE_SIGBOVINO_SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SIGBOVINO_SUPABASE_SERVICE_ROLE_KEY ?? 'test-key';
