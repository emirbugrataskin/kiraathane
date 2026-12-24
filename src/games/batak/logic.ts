import { isRecord } from '../../lib/storage';
import { deal, giveLocks, isReady, isShuffled, newDeste, nextDeste, open, owed, parseDesteAction, passDeck, shuffler, type Deste, type DesteAction, type Opened } from '../shared/kart/deste';
import { isWord } from '../shared/kart/karma';
import { TURLER, turOf, type Tur } from '../shared/kart/kartlar';
import type { GameCtx, InitCtx, PlayerId } from '../types';
import { handPoints, ruleBreaker, winnerOf, type Trick } from './kural';

/**
 * İhaleli batak for four, everyone for themselves. Thirteen cards each, one round of bidding, the
 * highest bidder names the trump and leads. The deck is locked (see `shared/kart`), so the host
 * cannot tell whether a player had to play another card; the whole hand is checked once it is over.
 */
export const SEATS = 4;
export const MIN_BID = 5;
export const MAX_BID = 13;
/** When everybody passes, the first to speak plays for this. */
export const FORCED_BID = 4;
export const COUNT_MS = 14_000;
/** A player's own browser plays for them when the time is up; this much later they are out. */
export const GRACE_MS = 8_000;

export const ELLER = [4, 8, 12] as const;
export const SURELER = [0, 60, 30] as const;
export interface BatakSettings {
  /** Hands in a match: everyone speaks first equally often. */
  el: number;
  /** Seconds per move; 0 is no clock. */
  sure: number;
}
export const BATAK_DEFAULTS: BatakSettings = { el: 4, sure: 0 };

export function parseBatakSettings(raw: unknown): BatakSettings {
  const r = isRecord(raw) ? raw : {};
  return { el: ELLER.find((e) => e === r.el) ?? BATAK_DEFAULTS.el, sure: SURELER.find((s) => s === r.sure) ?? BATAK_DEFAULTS.sure };
}

/** `n: 0` is a pass. */
export type BatakAction =
  | DesteAction
  | { t: 'ihale'; hand: number; n: number }
  | { t: 'koz'; hand: number; tur: Tur }
  | { t: 'oyna'; hand: number; p: number; k: string }
  | { t: 'devam'; hand: number };

export function parseBatakAction(raw: unknown): BatakAction | null {
  if (!isRecord(raw)) return null;
  if (raw.t === 'kar' || raw.t === 'kilit') return parseDesteAction(raw);
  if (!Number.isInteger(raw.hand)) return null;
  const hand = raw.hand as number;
  if (raw.t === 'devam') return { t: 'devam', hand };
  if (raw.t === 'ihale') return Number.isInteger(raw.n) ? { t: 'ihale', hand, n: raw.n as number } : null;
  if (raw.t === 'koz') {
    const tur = TURLER.find((x) => x === raw.tur);
    return tur ? { t: 'koz', hand, tur } : null;
  }
  return raw.t === 'oyna' && Number.isInteger(raw.p) && isWord(raw.k) ? { t: 'oyna', hand, p: raw.p as number, k: raw.k } : null;
}

export type BatakEnd = 'puan' | 'berabere' | 'sure' | 'kalkti';
export interface BatakPublic {
  players: PlayerId[];
  deste: Deste;
  phase: 'kar' | 'dagit' | 'ihale' | 'koz' | 'oyna' | 'sayim';
  /** Who speaks first in this hand. */
  first: number;
  turn: number;
  /** Places of the cards in each hand. */
  hands: number[][];
  /** What each seat said: 0 is a pass, null is nothing yet. */
  bids: (number | null)[];
  bidder: number | null;
  /** What the bidder plays for. */
  bid: number;
  koz: Tur | null;
  /** A trump has fallen. */
  broken: boolean;
  /** The trick on the table. */
  trick: Trick;
  /** Finished ones, for the check at the end. */
  tricks: Trick[];
  took: number[];
  shown: Opened[];
  totals: number[];
  /** Points of the finished hand, in the `sayim` phase. */
  count: number[] | null;
  /** The seat that broke a rule in it. */
  cheat: number | null;
  ready: boolean[];
  settings: BatakSettings;
  deadline: number | null;
  result: { winners: PlayerId[]; why: BatakEnd } | null;
}
export type BatakState = BatakPublic;

const four = <T>(value: T): T[] => Array<T>(SEATS).fill(value);
const change = <T>(list: readonly T[], seat: number, value: T): T[] => list.map((x, i) => (i === seat ? value : x));
export const after = (seat: number, n = 1): number => (seat + n) % SEATS;
export const seatOf = (pub: Pick<BatakPublic, 'players'>, id: PlayerId): number | null => {
  const seat = pub.players.indexOf(id);
  return seat < 0 ? null : seat;
};

export function batakInit(ctx: InitCtx<BatakSettings>): BatakState {
  if (ctx.players.length !== SEATS) throw new Error('batak needs four players');
  return {
    players: ctx.players.map((p) => p.id),
    deste: newDeste(SEATS),
    ...freshHand(0),
    totals: four(0),
    settings: ctx.settings,
    result: null,
  };
}

function freshHand(first: number) {
  return {
    phase: 'kar' as const,
    first,
    turn: first,
    hands: four<number[]>([]),
    bids: four<number | null>(null),
    bidder: null,
    bid: 0,
    koz: null,
    broken: false,
    trick: { first, cards: [] },
    tricks: [],
    took: four(0),
    shown: [],
    count: null,
    cheat: null,
    ready: four(false),
    deadline: null,
  };
}

const deadlineFrom = (s: BatakState, now: number) => (s.settings.sure > 0 ? now + s.settings.sure * 1000 : null);

const leaders = (s: BatakState, seats: readonly number[]): PlayerId[] => {
  const top = Math.max(...seats.map((x) => s.totals[x] ?? 0));
  return seats.filter((x) => s.totals[x] === top).map((x) => s.players[x] ?? '');
};

/** `loser` leaves or runs out of time: whoever is ahead among the other three wins. */
export function batakLose(state: BatakState, loser: PlayerId, why: BatakEnd): BatakState {
  const seat = seatOf(state, loser);
  if (state.result || seat === null) return state;
  return { ...state, result: { winners: leaders(state, [0, 1, 2, 3].filter((x) => x !== seat)), why }, deadline: null };
}

/** The lowest bid that beats the ones so far. */
export const nextBid = (pub: Pick<BatakPublic, 'bids'>): number => Math.max(MIN_BID, Math.max(...pub.bids.map((b) => b ?? 0)) + 1);

function speak(s: BatakState, seat: number, n: number, now: number): BatakState {
  if (s.phase !== 'ihale' || s.turn !== seat) return s;
  if (n !== 0 && (n < nextBid(s) || n > MAX_BID)) return s;
  const bids = change(s.bids, seat, n);
  const next: BatakState = { ...s, bids, turn: after(seat), deadline: deadlineFrom(s, now) };
  if (bids.some((b) => b === null) && n !== MAX_BID) return next;
  const top = Math.max(...bids.map((b) => b ?? 0));
  const bidder = top === 0 ? s.first : bids.indexOf(top);
  return { ...next, phase: 'koz', bidder, bid: top === 0 ? FORCED_BID : top, turn: bidder };
}

function play(s: BatakState, seat: number, p: number, k: string, now: number): BatakState {
  const hand = s.hands[seat] ?? [];
  if (s.phase !== 'oyna' || s.turn !== seat || s.koz === null || !hand.includes(p)) return s;
  const up = open(s.deste, p, k);
  if (!up) return s;
  const cards = [...s.trick.cards, up.opened.card];
  const next: BatakState = {
    ...s,
    deste: up.deste,
    hands: change(s.hands, seat, hand.filter((x) => x !== p)),
    shown: [...s.shown, up.opened].slice(-8),
    broken: s.broken || turOf(up.opened.card) === s.koz,
    trick: { ...s.trick, cards },
    turn: after(seat),
    deadline: deadlineFrom(s, now),
  };
  if (cards.length < SEATS) return next;
  const winner = after(s.trick.first, winnerOf(cards, s.koz));
  const done: BatakState = {
    ...next,
    turn: winner,
    trick: { first: winner, cards: [] },
    tricks: [...s.tricks, next.trick],
    took: change(s.took, winner, (s.took[winner] ?? 0) + 1),
  };
  return done.hands.every((h) => h.length === 0) ? count(done, s.koz, now) : done;
}

function count(s: BatakState, koz: Tur, now: number): BatakState {
  const cheat = ruleBreaker(s.tricks, koz);
  const points = handPoints(s.took, s.bidder ?? 0, s.bid, cheat);
  const done: BatakState = { ...s, phase: 'sayim', cheat, count: points, totals: s.totals.map((t, i) => t + (points[i] ?? 0)), deadline: now + COUNT_MS };
  if (s.deste.hand < s.settings.el) return done;
  const winners = leaders(done, [0, 1, 2, 3]);
  return { ...done, deadline: null, result: { winners, why: winners.length === 1 ? 'puan' : 'berabere' } };
}

const nextHand = (s: BatakState): BatakState => ({ ...s, ...freshHand(after(s.first)), deste: nextDeste(s.deste) });

export function batakReduce(state: BatakState, action: BatakAction & { playerId: PlayerId }, ctx: GameCtx): BatakState {
  const seat = seatOf(state, action.playerId);
  if (state.result || seat === null || action.hand !== state.deste.hand) return state;
  switch (action.t) {
    case 'kar': {
      const deste = passDeck(state.deste, seat, action);
      if (deste === state.deste) return state;
      const deadline = deadlineFrom(state, ctx.now);
      if (!isShuffled(deste)) return { ...state, deste, deadline };
      const hands = state.hands.map((_, i) => Array.from({ length: 13 }, (__, n) => ((i - state.first + SEATS) % SEATS) + n * SEATS));
      return { ...state, deste: hands.reduce((d, places, i) => deal(d, places, i), deste), hands, phase: 'dagit', deadline };
    }
    case 'kilit': {
      const deste = giveLocks(state.deste, seat, action);
      if (deste === state.deste) return state;
      const dealt = state.phase === 'dagit' && deste.out.every((x) => isReady(deste, x));
      return dealt ? { ...state, deste, phase: 'ihale', deadline: deadlineFrom(state, ctx.now) } : { ...state, deste };
    }
    case 'ihale':
      return speak(state, seat, action.n, ctx.now);
    case 'koz':
      if (state.phase !== 'koz' || state.turn !== seat) return state;
      return { ...state, phase: 'oyna', koz: action.tur, trick: { first: seat, cards: [] }, deadline: deadlineFrom(state, ctx.now) };
    case 'oyna':
      return play(state, seat, action.p, action.k, ctx.now);
    case 'devam': {
      if (state.phase !== 'sayim' || state.ready[seat]) return state;
      const ready = change(state.ready, seat, true);
      return ready.every(Boolean) ? nextHand(state) : { ...state, ready };
    }
  }
}

/** Who the game is waiting for, or null (several, or nobody). */
export function waitingFor(pub: BatakPublic): number | null {
  if (pub.result || pub.phase === 'sayim') return null;
  if (pub.phase === 'kar') return shuffler(pub.deste);
  if (pub.phase !== 'dagit') return pub.turn;
  const late = [0, 1, 2, 3].filter((seat) => owed(pub.deste, seat).length > 0);
  return late.length === 1 ? (late[0] ?? null) : null;
}

export function batakTick(state: BatakState, now: number): BatakState {
  if (state.result || state.deadline === null || now < state.deadline) return state;
  if (state.phase === 'sayim') return nextHand(state);
  if (state.phase === 'ihale') return speak(state, state.turn, 0, now);
  if (now < state.deadline + GRACE_MS) return state;
  const late = waitingFor(state);
  return late === null ? state : batakLose(state, state.players[late] ?? '', 'sure');
}

export function batakScores(state: BatakState): Record<PlayerId, number> {
  return Object.fromEntries(state.players.map((id) => [id, state.result?.winners.includes(id) ? 1 : 0]));
}
