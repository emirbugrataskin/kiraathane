import { isRecord, readJson, writeJson, type KeyValueStore } from '../lib/storage';
import type { PlayerId } from '../games/types';
import { parseMasaState } from './masa';
import type { HostState } from './types';

const PREFIX = 'kiraathane:host:';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * The host's copy of a table, written to localStorage on every change. When the host refreshes
 * the page the table and the running game continue from here.
 */
export class HostStorage {
  constructor(private readonly store: KeyValueStore) {}

  load(code: string): HostState | null {
    const raw = readJson(this.store, PREFIX + code);
    if (!isRecord(raw) || raw.v !== 1 || raw.code !== code || typeof raw.hostId !== 'string') return null;
    if (!Array.isArray(raw.players) || typeof raw.rev !== 'number') return null;
    if (raw.masa === undefined) return raw as unknown as HostState;
    const masa = parseMasaState(raw.masa);
    return masa && ({ ...raw, masa } as unknown as HostState);
  }

  /** Returns false if the browser refused the write (storage full). */
  save(state: HostState): boolean {
    return writeJson(this.store, PREFIX + state.code, state);
  }

  remove(code: string): void {
    this.store.removeItem(PREFIX + code);
  }

  /** Is this identity the owner of a stored table with this code? */
  isHostOf(code: string, id: PlayerId): boolean {
    return this.load(code)?.hostId === id;
  }
}

/** Tables this browser hosts, newest first; drops the ones older than a day. */
export function listHostedTables(store: Storage, hostId: PlayerId, now: number): { code: string; createdAt: number; players: number }[] {
  const storage = new HostStorage(store);
  const out: { code: string; createdAt: number; players: number }[] = [];
  const stale: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (!key?.startsWith(PREFIX)) continue;
    const code = key.slice(PREFIX.length);
    const state = storage.load(code);
    if (!state || now - state.createdAt > MAX_AGE_MS) {
      stale.push(code);
      continue;
    }
    if (state.hostId === hostId && !state.masa?.closed) out.push({ code, createdAt: state.createdAt, players: state.players.length });
  }
  for (const code of stale) storage.remove(code);
  return out.sort((a, b) => b.createdAt - a.createdAt);
}
