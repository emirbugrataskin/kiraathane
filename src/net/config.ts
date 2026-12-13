/**
 * Reads the Supabase settings baked in at build time.
 *
 * Both values are safe to ship to the browser: the "publishable" / "anon" key only grants what
 * the project's policies allow, and this app uses nothing but Realtime broadcast and presence.
 */
export interface SupabaseConfig {
  url: string;
  key: string;
}

export interface ConfigProblem {
  field: 'url' | 'key';
  message: string;
}

export function readSupabaseEnv(env: {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}): { config: SupabaseConfig | null; problems: ConfigProblem[] } {
  const url = (env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const key = (env.VITE_SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim();
  if (url === '' && key === '') return { config: null, problems: [] };

  const problems = validateSupabaseConfig(url, key);
  return { config: problems.length === 0 ? { url, key } : null, problems };
}

/** Shared with `scripts/supabase-setup.mjs` in spirit: catch the classic copy/paste mistakes early. */
export function validateSupabaseConfig(url: string, key: string): ConfigProblem[] {
  const problems: ConfigProblem[] = [];
  if (url === '') {
    problems.push({ field: 'url', message: 'VITE_SUPABASE_URL boş.' });
  } else if (!/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url)) {
    problems.push({ field: 'url', message: 'VITE_SUPABASE_URL "https://xxxx.supabase.co" biçiminde olmalı.' });
  }
  if (key === '') {
    problems.push({ field: 'key', message: 'VITE_SUPABASE_ANON_KEY boş.' });
  } else if (key.startsWith('sb_secret_') || looksLikeServiceRole(key)) {
    problems.push({
      field: 'key',
      message: 'Bu bir gizli (secret / service_role) anahtar. Tarayıcıya sadece "publishable" ya da "anon" anahtar konur.',
    });
  } else if (!key.startsWith('sb_publishable_') && !key.startsWith('eyJ')) {
    problems.push({ field: 'key', message: 'Anahtar "sb_publishable_…" ya da "eyJ…" ile başlamalı.' });
  }
  return problems;
}

function looksLikeServiceRole(key: string): boolean {
  const payload = key.split('.')[1];
  if (!key.startsWith('eyJ') || payload === undefined) return false;
  try {
    const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as { role?: unknown };
    return json.role === 'service_role';
  } catch {
    return false;
  }
}
