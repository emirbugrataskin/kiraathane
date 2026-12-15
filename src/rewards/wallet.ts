import type { PlayerId } from '../games/types';
import { findIkram, IKRAM_IDS, KUPALAR, WELCOME_PUL, type IkramId, type KupaId } from './catalog';
import type { LedgerEvent } from './rules';

/**
 * A player's kese: kept in their own browser, keyed by their player id. There are no accounts,
 * so the kese is as honest as the team; it is a game, not a bank.
 */
export interface Kese {
  v: 1;
  pul: number;
  /** Treats others sent to this player. */
  alinan: Record<IkramId, number>;
  /** Treats this player sent. */
  verilen: number;
  kupa: Record<KupaId, number>;
  games: number;
  /** Ledger keys already applied (`<table>#<n>`), newest last. */
  seen: string[];
  /** Recent lines for the kese screen, newest first. */
  log: KeseLine[];
}

export interface KeseLine {
  at: number;
  text: string;
  pul: number;
}

const SEEN_LIMIT = 300;
const LOG_LIMIT = 20;

const zeroIkram = (): Record<IkramId, number> => Object.fromEntries(IKRAM_IDS.map((id) => [id, 0])) as Record<IkramId, number>;
const zeroKupa = (): Record<KupaId, number> => Object.fromEntries(KUPALAR.map((k) => [k.id, 0])) as Record<KupaId, number>;

export function newKese(): Kese {
  return { v: 1, pul: WELCOME_PUL, alinan: zeroIkram(), verilen: 0, kupa: zeroKupa(), games: 0, seen: [], log: [] };
}

export function parseKese(raw: unknown): Kese | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Partial<Kese>;
  if (r.v !== 1 || typeof r.pul !== 'number' || !Array.isArray(r.seen)) return null;
  const base = newKese();
  return {
    v: 1,
    pul: Math.max(0, Math.floor(r.pul)),
    alinan: { ...base.alinan, ...(r.alinan ?? {}) },
    verilen: typeof r.verilen === 'number' ? r.verilen : 0,
    kupa: { ...base.kupa, ...(r.kupa ?? {}) },
    games: typeof r.games === 'number' ? r.games : 0,
    seen: r.seen.filter((s): s is string => typeof s === 'string').slice(-SEEN_LIMIT),
    log: Array.isArray(r.log) ? r.log.slice(0, LOG_LIMIT) : [],
  };
}

/** What one ledger entry means for `me`, or null when it has nothing to do with them. */
export interface KeseChange {
  pul: number;
  text: string;
  kind: 'oyun' | 'turnuva' | 'ikram-aldi' | 'ikram-verdi';
  place?: number;
  kupa?: KupaId;
  item?: IkramId;
  from?: PlayerId;
}

export function changeFor(event: LedgerEvent, me: PlayerId, nameOf: (id: PlayerId) => string): KeseChange | null {
  switch (event.t) {
    case 'oyun': {
      const pul = event.pul[me];
      if (pul === undefined) return null;
      const place = event.place[me];
      return { kind: 'oyun', pul, place, text: place && place <= 3 ? `Oyunu ${place}. bitirdin` : 'Oyuna katıldın' };
    }
    case 'turnuva': {
      const kupa = event.kupa[me];
      if (!kupa) return null;
      const name = KUPALAR.find((k) => k.id === kupa)?.name ?? 'Kupa';
      return { kind: 'turnuva', pul: event.pul[me] ?? 0, place: event.place[me], kupa, text: `Turnuvada ${name} kazandın` };
    }
    case 'ikram': {
      const item = findIkram(event.item);
      if (!item) return null;
      if (event.to === me) return { kind: 'ikram-aldi', pul: 0, item: item.id, from: event.from, text: `${nameOf(event.from)} sana ${item.accusative} ısmarladı` };
      if (event.from === me) return { kind: 'ikram-verdi', pul: -item.price, item: item.id, text: `${nameOf(event.to)} için ${item.accusative} ısmarladın` };
      return null;
    }
  }
}

/** Apply one change exactly once. Returns the same object when the key was already applied. */
export function applyChange(kese: Kese, key: string, change: KeseChange | null, at: number): Kese {
  if (kese.seen.includes(key)) return kese;
  const seen = [...kese.seen, key].slice(-SEEN_LIMIT);
  if (!change) return { ...kese, seen };
  const next: Kese = { ...kese, seen, pul: Math.max(0, kese.pul + change.pul) };
  if (change.kind === 'oyun') next.games = kese.games + 1;
  if (change.kind === 'turnuva' && change.kupa) next.kupa = { ...kese.kupa, [change.kupa]: kese.kupa[change.kupa] + 1 };
  if (change.kind === 'ikram-aldi' && change.item) next.alinan = { ...kese.alinan, [change.item]: kese.alinan[change.item] + 1 };
  if (change.kind === 'ikram-verdi') next.verilen = kese.verilen + 1;
  next.log = [{ at, text: change.text, pul: change.pul }, ...kese.log].slice(0, LOG_LIMIT);
  return next;
}
