import { create } from 'zustand';
import type { PlayerId } from '../games/types';
import { readJson, writeJson } from '../lib/storage';
import type { LedgerEvent } from './rules';
import { applyChange, changeFor, newKese, parseKese, settle, type Kese, type KeseChange } from './wallet';

const keyFor = (id: PlayerId) => `kiraathane:kese:${id}`;

function load(id: PlayerId): Kese {
  if (typeof localStorage === 'undefined') return newKese();
  return parseKese(readJson(localStorage, keyFor(id))) ?? newKese();
}

interface KeseStore {
  owner: PlayerId | null;
  kese: Kese;
  /** Load this player's kese (no-op when it is already loaded). */
  open(id: PlayerId): void;
  /** Apply ledger entries from a table; returns the changes that were new for this player. */
  apply(tableId: string, events: LedgerEvent[], nameOf: (id: PlayerId) => string): { event: LedgerEvent; change: KeseChange }[];
}

/** The kese of the player in this tab. Lives in localStorage, keyed by player id. */
export const useKese = create<KeseStore>((set, get) => ({
  owner: null,
  kese: newKese(),
  open: (id) => {
    if (get().owner === id) return;
    const kese = load(id);
    set({ owner: id, kese });
    // A new kese is written straight away, so the welcome pul is only ever given once.
    if (typeof localStorage !== 'undefined') writeJson(localStorage, keyFor(id), kese);
  },
  apply: (tableId, events, nameOf) => {
    const { owner } = get();
    if (!owner) return [];
    // Another tab of the same player may have written meanwhile: start from what is stored.
    let kese = load(owner);
    const fresh: { event: LedgerEvent; change: KeseChange }[] = [];
    const now = Date.now();
    let changed = false;
    for (const event of events) {
      const key = `${tableId}#${event.n}`;
      if (kese.seen.includes(key)) continue;
      const change = settle(kese, changeFor(event, owner, nameOf), now);
      kese = applyChange(kese, key, change, now);
      changed = true;
      if (change) fresh.push({ event, change });
    }
    if (changed) {
      if (typeof localStorage !== 'undefined') writeJson(localStorage, keyFor(owner), kese);
      set({ kese });
    }
    return fresh;
  },
}));
