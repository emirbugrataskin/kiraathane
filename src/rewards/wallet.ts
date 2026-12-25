import type { HareketTuru, PlayerId } from '../games/types';
import { findIkram, IKRAM_IDS, KUPALAR, MASA_DAILY_GAMES, WELCOME_PUL, type IkramId, type KupaId } from './catalog';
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
  /** Today's paid games at sit-down tables, counted per group of rivals. */
  masa?: { day: string; games: Record<string, number> };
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
    ...(r.masa && typeof r.masa.day === 'string' && typeof r.masa.games === 'object' && r.masa.games !== null ? { masa: r.masa } : {}),
  };
}

/** What one ledger entry means for `me`, or null when it has nothing to do with them. */
export interface KeseChange {
  pul: number;
  text: string;
  kind: 'oyun' | 'pot' | 'turnuva' | 'ikram-aldi' | 'ikram-verdi';
  place?: number;
  kupa?: KupaId;
  item?: IkramId;
  from?: PlayerId;
  /** A game at a sit-down table: who it was played with. */
  rivals?: string;
}

const POT: Record<HareketTuru, string> = {
  kart: 'Tombala kartı aldın',
  cinko: 'Çinko yaptın',
  ikinci: 'İkinci çinkoyu yaptın',
  tombala: 'Tombala yaptın',
  iade: 'Yarım kalan tombala geri ödendi',
};

export function changeFor(event: LedgerEvent, me: PlayerId, nameOf: (id: PlayerId) => string): KeseChange | null {
  switch (event.t) {
    case 'oyun': {
      const pul = event.pul[me];
      if (pul === undefined) return null;
      const place = event.place[me];
      if (event.masa) {
        const rivals = Object.keys(event.pul).filter((id) => id !== me);
        const draw = rivals.every((id) => event.place[id] === place);
        const names = rivals.map(nameOf).join(', ');
        return { kind: 'oyun', pul, place, rivals: rivals.sort().join('+'), text: draw ? `${names} ile berabere kaldın` : place === 1 ? `Masada kazandın: ${names}` : `Masada kaybettin: ${names}` };
      }
      return { kind: 'oyun', pul, place, text: place && place <= 3 ? `Oyunu ${place}. bitirdin` : 'Oyuna katıldın' };
    }
    case 'pot': {
      const pul = event.pul[me];
      return pul ? { kind: 'pot', pul, text: POT[event.ne] } : null;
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

/**
 * The change as this kese takes it: a game at a sit-down table stops paying after the day's first
 * few against the same rivals, so two friends cannot mint pul by resigning at each other.
 */
export function settle(kese: Kese, change: KeseChange | null, at: number): KeseChange | null {
  if (!change || change.rivals === undefined) return change;
  const played = kese.masa?.day === dayOf(at) ? (kese.masa.games[change.rivals] ?? 0) : 0;
  return played < MASA_DAILY_GAMES ? change : { ...change, pul: 0 };
}

const dayOf = (at: number): string => new Date(at).toLocaleDateString('sv');

/** Apply one change exactly once. Returns the same object when the key was already applied. */
export function applyChange(kese: Kese, key: string, change: KeseChange | null, at: number): Kese {
  if (kese.seen.includes(key)) return kese;
  const seen = [...kese.seen, key].slice(-SEEN_LIMIT);
  if (!change) return { ...kese, seen };
  const next: Kese = { ...kese, seen, pul: Math.max(0, kese.pul + change.pul) };
  if (change.kind === 'oyun') next.games = kese.games + 1;
  if (change.rivals !== undefined) {
    const day = dayOf(at);
    const games = kese.masa?.day === day ? kese.masa.games : {};
    next.masa = { day, games: { ...games, [change.rivals]: (games[change.rivals] ?? 0) + 1 } };
  }
  if (change.kind === 'turnuva' && change.kupa) next.kupa = { ...kese.kupa, [change.kupa]: kese.kupa[change.kupa] + 1 };
  if (change.kind === 'ikram-aldi' && change.item) next.alinan = { ...kese.alinan, [change.item]: kese.alinan[change.item] + 1 };
  if (change.kind === 'ikram-verdi') next.verilen = kese.verilen + 1;
  next.log = [{ at, text: change.text, pul: change.pul }, ...kese.log].slice(0, LOG_LIMIT);
  return next;
}
