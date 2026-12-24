import { cardUnder, DECK_SIZE, TILE_COUNT, isWord, joinLocks, parseDeck } from './karma';

/**
 * The locked deck as part of a game's public state (see `karma.ts`). Everything here may be seen by
 * everybody: a card stays closed because its owner's lock never leaves the owner's browser.
 */
export interface Deste {
  /** Which hand of the game this deck belongs to, from 1. */
  hand: number;
  /** How many cards; 52 when missing. */
  size?: number;
  /** Each seat's secret by name, so that a reloaded page knows its own. */
  names: (string | null)[];
  /** Rounds done: every seat shuffles once, then every seat locks once. */
  pass: number;
  /** The deck after the last round. */
  d: string[] | null;
  /** Places on their way to somebody or lying in a hand. */
  out: Place[];
}
export interface Place {
  p: number;
  /** The seat it is dealt to; -1 is face up on the table. */
  to: number;
  /** The locks given up so far, joined, and by which seats (a bit each). */
  k: string | null;
  got: number;
}
/** A card that was turned over, with all its locks: enough to check it against the deck. */
export interface Opened {
  p: number;
  k: string;
  card: number;
}

export type DesteAction =
  | { t: 'kar'; hand: number; pass: number; name: string; d: string[] }
  | { t: 'kilit'; hand: number; k: [number, string][] };

export function parseDesteAction(raw: Record<string, unknown>): DesteAction | null {
  if (!Number.isInteger(raw.hand)) return null;
  const hand = raw.hand as number;
  if (raw.t === 'kar') {
    const d = parseDeck(raw.d);
    if (!d || !Number.isInteger(raw.pass) || typeof raw.name !== 'string' || !/^[0-9a-f]{32}$/.test(raw.name)) return null;
    return { t: 'kar', hand, pass: raw.pass as number, name: raw.name, d };
  }
  if (raw.t !== 'kilit' || !Array.isArray(raw.k) || raw.k.length === 0 || raw.k.length > TILE_COUNT) return null;
  const k: [number, string][] = [];
  for (const pair of raw.k as unknown[]) {
    if (!Array.isArray(pair) || pair.length !== 2 || !Number.isInteger(pair[0]) || !isWord(pair[1])) return null;
    k.push([pair[0] as number, pair[1]]);
  }
  return { t: 'kilit', hand, k };
}

export const newDeste = (seats: number, size = DECK_SIZE): Deste => ({ hand: 1, size, names: Array<null>(seats).fill(null), pass: 0, d: null, out: [] });
export const nextDeste = (deste: Deste): Deste => ({ ...deste, hand: deste.hand + 1, pass: 0, d: null, out: [] });

export const isShuffled = (deste: Deste): boolean => deste.pass >= deste.names.length * 2;
/** Whose round it is while the deck goes about, or null. */
export const shuffler = (deste: Deste): number | null => (isShuffled(deste) ? null : deste.pass % deste.names.length);

/** Seat `who` hands the deck on. */
export function passDeck(deste: Deste, who: number, action: Extract<DesteAction, { t: 'kar' }>): Deste {
  if (shuffler(deste) !== who || action.hand !== deste.hand || action.pass !== deste.pass) return deste;
  if (action.d.length !== (deste.size ?? DECK_SIZE)) return deste;
  const known = deste.names[who];
  if (known ? known !== action.name : deste.names.includes(action.name)) return deste;
  return { ...deste, names: deste.names.map((n, i) => (i === who ? action.name : n)), pass: deste.pass + 1, d: action.d };
}

export const deal = (deste: Deste, places: readonly number[], to: number): Deste => ({
  ...deste,
  out: [...deste.out, ...places.map((p) => ({ p, to, k: null, got: 0 }))],
});

const needed = (deste: Deste, place: Place) => (1 << deste.names.length) - 1 - (place.to >= 0 ? 1 << place.to : 0);
/** Every lock but the owner's is off. */
export const isReady = (deste: Deste, place: Place): boolean => place.got === needed(deste, place);
/** Places whose lock seat `who` still has to give up. */
export const owed = (deste: Deste, who: number): number[] => deste.out.filter((x) => (needed(deste, x) & ~x.got & (1 << who)) !== 0).map((x) => x.p);

export function giveLocks(deste: Deste, who: number, action: Extract<DesteAction, { t: 'kilit' }>): Deste {
  if (action.hand !== deste.hand) return deste;
  const mine = new Set(owed(deste, who));
  const given = new Map(action.k.filter(([p]) => mine.has(p)));
  if (given.size === 0) return deste;
  return {
    ...deste,
    out: deste.out.map((x) => {
      const lock = given.get(x.p);
      const k = lock === undefined ? null : joinLocks(x.k, lock);
      return k === null ? x : { ...x, k, got: x.got | (1 << who) };
    }),
  };
}

/** Turns a place over: face-up ones as they are, a player's own with the lock it kept. Null if it does not fit. */
export function open(deste: Deste, p: number, ownLock: string | null): { deste: Deste; opened: Opened } | null {
  const place = deste.out.find((x) => x.p === p);
  if (!place || !isReady(deste, place) || (place.to >= 0) !== (ownLock !== null)) return null;
  const k = ownLock === null ? place.k : joinLocks(place.k, ownLock);
  const card = cardUnder(deste.d?.[p] ?? '', k);
  if (k === null || card === null || card >= (deste.size ?? DECK_SIZE)) return null;
  return { deste: { ...deste, out: deste.out.filter((x) => x.p !== p) }, opened: { p, k, card } };
}


/** Asks every seat, the owner too, for its lock on these places: they are turned over for all. */
export const turnUp = (deste: Deste, places: readonly number[]): Deste => ({ ...deste, out: deste.out.map((x) => (places.includes(x.p) ? { ...x, to: -1 } : x)) });
