import { startTicker } from '../lib/ticker';
import { supabaseConfig } from '../net';
import type { SupabaseConfig } from '../net/config';

/** The Salon's notice board: every open table hangs one sign, everyone who looks sees them all. */
export interface SalonChannel {
  /** Hang, replace or (null) take down this tab's sign. */
  announce(sign: unknown): void;
  close(): void;
}

export interface SalonOptions {
  /** Every sign on the board, whenever that changes. Leave it out to only hang one. */
  onSigns?(signs: unknown[]): void;
  /** False while the connection is down or not up yet. */
  onReady?(ready: boolean): void;
}

export function openSalon(options: SalonOptions): SalonChannel {
  return supabaseConfig ? lazySupabaseSalon(supabaseConfig, options) : localSalon(options);
}

/** The Supabase client is only fetched when somebody actually looks at the Salon. */
function lazySupabaseSalon(config: SupabaseConfig, options: SalonOptions): SalonChannel {
  let inner: SalonChannel | null = null;
  let closed = false;
  let sign: unknown = null;
  void import('./supabaseSalon').then(
    ({ supabaseSalon }) => {
      if (closed) return;
      inner = supabaseSalon(config, options);
      if (sign !== null) inner.announce(sign);
    },
    () => options.onReady?.(false),
  );
  return {
    announce: (next) => {
      sign = next;
      inner?.announce(next);
    },
    close: () => {
      closed = true;
      inner?.close();
    },
  };
}

const BEAT_MS = 1_500;
const GONE_AFTER_MS = 4_500;

type Note = { k: 'ilan'; id: string; sign: unknown } | { k: 'sor' };

/** Same-browser version for development and for a site without Supabase: tabs tell each other. */
function localSalon({ onSigns, onReady }: SalonOptions): SalonChannel {
  const id = crypto.randomUUID();
  const bus = new BroadcastChannel('kiraathane:salon');
  const seen = new Map<string, { at: number; sign: unknown }>();
  let sign: unknown = null;
  let last = '';
  const post = (note: Note) => bus.postMessage(note);
  const publish = () => {
    for (const [key, entry] of seen) if (Date.now() - entry.at > GONE_AFTER_MS) seen.delete(key);
    const signs = [...seen.values()].map((e) => e.sign);
    if (sign !== null) signs.push(sign);
    const json = JSON.stringify(signs);
    if (json === last) return;
    last = json;
    onSigns?.(signs);
  };
  bus.onmessage = (event: MessageEvent<Note>) => {
    const note = event.data;
    if (note.k === 'sor') {
      if (sign !== null) post({ k: 'ilan', id, sign });
      return;
    }
    if (note.sign === null) seen.delete(note.id);
    else seen.set(note.id, { at: Date.now(), sign: note.sign });
    publish();
  };
  const stop = startTicker(() => {
    if (sign !== null) post({ k: 'ilan', id, sign });
    publish();
  }, BEAT_MS);
  const bye = () => {
    if (sign !== null) post({ k: 'ilan', id, sign: null });
  };
  window.addEventListener('pagehide', bye);
  post({ k: 'sor' });
  // Ready once the other tabs had a moment to answer, so "no tables" is not shown too early.
  const ready = setTimeout(() => {
    publish();
    onReady?.(true);
  }, 150);
  return {
    announce: (next) => {
      sign = next;
      post({ k: 'ilan', id, sign: next });
      publish();
    },
    close: () => {
      clearTimeout(ready);
      bye();
      stop();
      window.removeEventListener('pagehide', bye);
      bus.close();
    },
  };
}
