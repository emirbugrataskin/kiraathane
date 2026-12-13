import { readSupabaseEnv, type ConfigProblem, type SupabaseConfig } from './config';
import { LocalTransport } from './LocalTransport';
import type { Envelope } from './protocol';
import { Emitter, type Transport, type TransportKind, type Unsubscribe } from './transport';

const env = readSupabaseEnv(import.meta.env);

/** Supabase settings from the build, or null when the site runs in local (same-browser) mode. */
export const supabaseConfig: SupabaseConfig | null = env.config;

/** Non-empty when env values were given but look wrong (shown on the home page). */
export const supabaseConfigProblems: ConfigProblem[] = env.problems;

export const transportKind: TransportKind = supabaseConfig ? 'supabase' : 'local';

/**
 * Loads the Supabase client only when a connection is actually opened, so the library stays out
 * of the first page load (and out of local-mode sessions entirely).
 */
class LazySupabaseTransport implements Transport {
  readonly kind = 'supabase' as const;
  private inner: Transport | null = null;
  private generation = 0;
  private readonly messages = new Emitter<Envelope>();
  private readonly presence = new Emitter<string[]>();

  constructor(private readonly config: SupabaseConfig) {}

  async connect(roomCode: string, selfId: string): Promise<void> {
    this.disconnect();
    const generation = this.generation;
    const { SupabaseTransport } = await import('./SupabaseTransport');
    if (generation !== this.generation) return;
    const inner = new SupabaseTransport(this.config);
    inner.onMessage((msg) => this.messages.emit(msg));
    inner.onPresence((ids) => this.presence.emit(ids));
    this.inner = inner;
    await inner.connect(roomCode, selfId);
  }

  send(msg: Envelope): void {
    this.inner?.send(msg);
  }

  onMessage(cb: (msg: Envelope) => void): Unsubscribe {
    return this.messages.on(cb);
  }

  onPresence(cb: (onlineIds: string[]) => void): Unsubscribe {
    return this.presence.on(cb);
  }

  disconnect(): void {
    this.generation++;
    this.inner?.disconnect();
    this.inner = null;
  }
}

/** Supabase when configured, otherwise BroadcastChannel between tabs of this browser. */
export function createTransport(): Transport {
  return supabaseConfig ? new LazySupabaseTransport(supabaseConfig) : new LocalTransport();
}
