import { describe, expect, it } from 'vitest';
import { readSupabaseEnv } from './config';

const jwt = (role: string) => `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify({ role }))}.sig`;

describe('readSupabaseEnv', () => {
  it('falls back to local mode silently when nothing is set', () => {
    expect(readSupabaseEnv({})).toEqual({ config: null, problems: [] });
    expect(readSupabaseEnv({ VITE_SUPABASE_URL: ' ', VITE_SUPABASE_ANON_KEY: '' })).toEqual({ config: null, problems: [] });
  });

  it('accepts anon JWTs and publishable keys, trimming whitespace and trailing slashes', () => {
    expect(readSupabaseEnv({ VITE_SUPABASE_URL: ' https://abc.supabase.co/ ', VITE_SUPABASE_ANON_KEY: jwt('anon') }).config).toEqual({
      url: 'https://abc.supabase.co',
      key: jwt('anon'),
    });
    expect(
      readSupabaseEnv({ VITE_SUPABASE_URL: 'https://abc.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' }).config?.key,
    ).toBe('sb_publishable_x');
  });

  it('reports a half-filled or wrong configuration instead of failing later', () => {
    expect(readSupabaseEnv({ VITE_SUPABASE_URL: 'https://abc.supabase.co' }).problems.map((p) => p.field)).toEqual(['key']);
    expect(readSupabaseEnv({ VITE_SUPABASE_ANON_KEY: jwt('anon') }).problems.map((p) => p.field)).toEqual(['url']);
    expect(readSupabaseEnv({ VITE_SUPABASE_URL: 'abc.supabase.co', VITE_SUPABASE_ANON_KEY: jwt('anon') }).config).toBeNull();
  });

  it('refuses secret keys', () => {
    for (const key of [jwt('service_role'), 'sb_secret_abc']) {
      const result = readSupabaseEnv({ VITE_SUPABASE_URL: 'https://abc.supabase.co', VITE_SUPABASE_ANON_KEY: key });
      expect(result.config).toBeNull();
      expect(result.problems[0]?.field).toBe('key');
    }
  });
});
