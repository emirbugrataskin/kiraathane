import { isRecord } from '../../lib/storage';
import { deal, giveLocks, isReady, isShuffled, newDeste, nextDeste, open, owed, parseDesteAction, passDeck, shuffler, type Deste, type DesteAction, type Opened } from '../shared/kart/deste';
import { DECK_SIZE, isWord } from '../shared/kart/karma';
import { kart, rankOf, VALE } from '../shared/kart/kartlar';
import type { GameCtx, InitCtx, PlayerId } from '../types';

/**
 * Pişti for two. Four cards lie on the table (three closed, one open) and four go to each player,
 * six times over. Matching the top card or playing a jack takes the pile; taking a single card
 * with its match is a pişti. The deck is locked (see `shared/kart`): nobody, the host included,
 * sees a card that is not theirs.
 */
export type Seat = 0 | 1;
export const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

export const SURELER = [0, 60, 30] as const;
/** Points a match is played to; 0 is a single deal. */
export const HEDEFLER = [0, 51, 101] as const;
export interface PistiSettings {
  hedef: number;
  /** Seconds per card; 0 is no clock. */
  sure: number;
}
export const PISTI_DEFAULTS: PistiSettings = { hedef: 51, sure: 0 };

export function parsePistiSettings(raw: unknown): PistiSettings {
  const r = isRecord(raw) ? raw : {};
  return { hedef: HEDEFLER.find((h) => h === r.hedef) ?? PISTI_DEFAULTS.hedef, sure: SURELER.find((s) => s === r.sure) ?? PISTI_DEFAULTS.sure };
}

export type PistiAction = DesteAction | { t: 'oyna'; hand: number; p: number; k: string } | { t: 'devam'; hand: number } | { t: 'pes' };

export function parsePistiAction(raw: unknown): PistiAction | null {
  if (!isRecord(raw)) return null;
  if (raw.t === 'pes') return { t: 'pes' };
  if (raw.t === 'devam') return Number.isInteger(raw.hand) ? { t: 'devam', hand: raw.hand as number } : null;
  if (raw.t !== 'oyna') return parseDesteAction(raw);
  const { hand, p, k } = raw;
  return Number.isInteger(hand) && Number.isInteger(p) && isWord(k) ? { t: 'oyna', hand: hand as number, p: p as number, k } : null;
}

/** What a side has won in this deal. */
export interface Kazanc {
  /** Cards taken, closed ones included. */
  kart: number;
  /** Points from the cards themselves. */
  puan: number;
  pisti: number;
  /** Jack on jack: worth two. */
  valePisti: number;
}
export type PistiEnd = 'puan' | 'berabere' | 'pes' | 'sure' | 'kalkti';

export interface PistiPublic {
  players: [PlayerId, PlayerId];
  deste: Deste;
  phase: 'kar' | 'dagit' | 'oyna' | 'sayim';
  /** Who plays first in this deal. */
  first: Seat;
  turn: Seat;
  /** The next place in the deck to deal from. */
  next: number;
  /** Places of the cards in each hand. */
  hands: [number[], number[]];
  /** Open cards on the table, the top one last. */
  pile: number[];
  /** Places of the closed cards under them. */
  closed: number[];
  won: [Kazanc, Kazanc];
  /** Closed cards already taken, still being turned over, and by whom. */
  turning: { p: number; seat: Seat }[];
  /** The last card played, the one it lay down on, how many it took (0: none), and whether it was a pişti. */
  last: { n: number; seat: Seat; card: number; on: number | null; took: number; pisti: 0 | 10 | 20 } | null;
  /** Who took last: the cards left at the end are theirs. */
  taker: Seat | null;
  /** The cards turned over most recently, with their locks, so that everyone can check them. */
  shown: Opened[];
  /** Match points before this deal; the deal's own are added at the count. */
  totals: [number, number];
  /** The deal's count, in the `sayim` phase. */
  count: [number, number] | null;
  ready: [boolean, boolean];
  settings: PistiSettings;
  deadline: number | null;
  result: { winner: PlayerId | null; why: PistiEnd } | null;
}
export type PistiState = PistiPublic;

const NOTHING: Kazanc = { kart: 0, puan: 0, pisti: 0, valePisti: 0 };
export const COUNT_MS = 9_000;
/** More than half of the deck is worth three. */
const MOST_CARDS = 3;

type Pair<T> = [T, T];
const change = <T>(pair: Pair<T>, seat: Seat, value: T): Pair<T> => (seat === 0 ? [value, pair[1]] : [pair[0], value]);

export const seatOf = (pub: Pick<PistiPublic, 'players'>, id: PlayerId): Seat | null => (pub.players[0] === id ? 0 : pub.players[1] === id ? 1 : null);

/** An ace and a jack are worth one, the ten of diamonds three, the two of clubs two. */
export function worth(card: number): number {
  if (card === kart('karo', 10)) return 3;
  if (card === kart('sinek', 2)) return 2;
  return rankOf(card) === 1 || rankOf(card) === VALE ? 1 : 0;
}
export const pistiPoints = (k: Kazanc): number => k.pisti * 10 + k.valePisti * 20;

export function pistiInit(ctx: InitCtx<PistiSettings>): PistiState {
  const [a, b] = ctx.players;
  if (!a || !b) throw new Error('pisti needs two players');
  return {
    players: [a.id, b.id],
    deste: newDeste(2),
    phase: 'kar',
    first: 0,
    turn: 0,
    next: 0,
    hands: [[], []],
    pile: [],
    closed: [],
    won: [NOTHING, NOTHING],
    turning: [],
    last: null,
    taker: null,
    shown: [],
    totals: [0, 0],
    count: null,
    ready: [false, false],
    settings: ctx.settings,
    deadline: null,
    result: null,
  };
}

const deadlineFrom = (s: PistiState, now: number) => (s.settings.sure > 0 ? now + s.settings.sure * 1000 : null);

/** `loser` gives up, runs out of time or leaves the table. */
export function pistiLose(state: PistiState, loser: PlayerId, why: PistiEnd): PistiState {
  const seat = seatOf(state, loser);
  if (state.result || seat === null) return state;
  return { ...state, result: { winner: state.players[other(seat)], why }, deadline: null };
}

/** Four cards to each side, the first player's first. */
function dealHands(s: PistiState): PistiState {
  const mine = [0, 1, 2, 3].map((i) => s.next + i);
  const theirs = mine.map((p) => p + 4);
  let deste = deal(s.deste, mine, s.first);
  deste = deal(deste, theirs, other(s.first));
  return { ...s, deste, phase: 'dagit', next: s.next + 8, hands: s.first === 0 ? [mine, theirs] : [theirs, mine] };
}

function take(k: Kazanc, cards: readonly number[]): Kazanc {
  return { ...k, kart: k.kart + cards.length, puan: k.puan + cards.reduce((sum, c) => sum + worth(c), 0) };
}

/** Turns over whatever face-up places have lost all their locks, then moves on when nothing is missing. */
function settle(state: PistiState, now: number): PistiState {
  let s = state;
  for (const place of state.deste.out) {
    if (place.to !== -1 || !isReady(s.deste, place)) continue;
    const up = open(s.deste, place.p, null);
    if (!up) continue;
    s = { ...s, deste: up.deste, shown: [...s.shown, up.opened].slice(-8) };
    const taken = s.turning.find((t) => t.p === place.p);
    if (taken) {
      // Counted as a card when it was taken; only its points were unknown.
      const k = s.won[taken.seat];
      s = { ...s, turning: s.turning.filter((t) => t !== taken), won: change(s.won, taken.seat, { ...k, puan: k.puan + worth(up.opened.card) }) };
    } else if (rankOf(up.opened.card) === VALE && s.closed.length > 0) {
      // A jack does not open the table: it goes to the bottom and the next card is turned.
      const p = s.closed.at(-1) ?? 0;
      s = { ...s, pile: [up.opened.card, ...s.pile], closed: s.closed.slice(0, -1), deste: deal(s.deste, [p], -1) };
    } else s = { ...s, pile: [...s.pile, up.opened.card] };
  }
  if (s.phase === 'dagit' && s.deste.out.every((x) => isReady(s.deste, x) && x.to !== -1)) {
    s = { ...s, phase: 'oyna', deadline: deadlineFrom(s, now) };
  }
  if (s.phase === 'oyna' && s.hands[0].length === 0 && s.hands[1].length === 0) {
    if (s.next < DECK_SIZE) return settle({ ...dealHands(s), deadline: deadlineFrom(s, now) }, now);
    if (s.turning.length === 0) return count(s, now);
  }
  return s;
}

function count(state: PistiState, now: number): PistiState {
  let s = state;
  if (s.taker !== null) s = { ...s, won: change(s.won, s.taker, take(s.won[s.taker], s.pile)), pile: [] };
  const [a, b] = s.won;
  const points = (me: Kazanc, rival: Kazanc) => me.puan + pistiPoints(me) + (me.kart > rival.kart ? MOST_CARDS : 0);
  const deal: [number, number] = [points(a, b), points(b, a)];
  const totals: [number, number] = [s.totals[0] + deal[0], s.totals[1] + deal[1]];
  s = { ...s, phase: 'sayim', count: deal, totals, ready: [false, false], deadline: now + COUNT_MS };
  const { hedef } = s.settings;
  if (hedef === 0 || (Math.max(...totals) >= hedef && totals[0] !== totals[1])) {
    const winner = totals[0] === totals[1] ? null : s.players[totals[0] > totals[1] ? 0 : 1];
    return { ...s, deadline: null, result: { winner, why: winner === null ? 'berabere' : 'puan' } };
  }
  return s;
}

function nextDeal(s: PistiState): PistiState {
  const first = other(s.first);
  return {
    ...s,
    deste: nextDeste(s.deste),
    phase: 'kar',
    first,
    turn: first,
    next: 0,
    hands: [[], []],
    pile: [],
    closed: [],
    won: [NOTHING, NOTHING],
    turning: [],
    taker: null,
    shown: [],
    count: null,
    deadline: null,
  };
}

function play(s: PistiState, seat: Seat, p: number, k: string, now: number): PistiState {
  if (s.phase !== 'oyna' || s.turn !== seat || !s.hands[seat].includes(p)) return s;
  const up = open(s.deste, p, k);
  if (!up) return s;
  const { card } = up.opened;
  const top = s.pile.at(-1);
  const lying = s.pile.length + s.closed.length;
  const match = top !== undefined && rankOf(top) === rankOf(card);
  const takes = top !== undefined && (match || rankOf(card) === VALE);
  const pisti = match && lying === 1 ? (rankOf(card) === VALE ? 20 : 10) : 0;
  let next: PistiState = {
    ...s,
    deste: up.deste,
    hands: change(s.hands, seat, s.hands[seat].filter((x) => x !== p)),
    turn: other(seat),
    shown: [...s.shown, up.opened].slice(-8),
    last: { n: (s.last?.n ?? 0) + 1, seat, card, on: top ?? null, took: takes ? lying + 1 : 0, pisti },
    deadline: deadlineFrom(s, now),
  };
  if (!takes) next = { ...next, pile: [...s.pile, card] };
  else {
    const won = take(s.won[seat], [...s.pile, card]);
    next = {
      ...next,
      pile: [],
      closed: [],
      taker: seat,
      won: change(s.won, seat, {
        ...won,
        kart: won.kart + s.closed.length,
        pisti: won.pisti + (pisti === 10 ? 1 : 0),
        valePisti: won.valePisti + (pisti === 20 ? 1 : 0),
      }),
      // The closed cards are shown to both when they are taken.
      deste: deal(next.deste, s.closed, -1),
      turning: [...s.turning, ...s.closed.map((x) => ({ p: x, seat }))],
    };
  }
  return settle(next, now);
}

export function pistiReduce(state: PistiState, action: PistiAction & { playerId: PlayerId }, ctx: GameCtx): PistiState {
  const seat = seatOf(state, action.playerId);
  if (state.result || seat === null) return state;
  switch (action.t) {
    case 'pes':
      return pistiLose(state, action.playerId, 'pes');
    case 'kar': {
      const deste = passDeck(state.deste, seat, action);
      if (deste === state.deste) return state;
      if (!isShuffled(deste)) return { ...state, deste, deadline: deadlineFrom(state, ctx.now) };
      // Three closed, one open; then the first hands.
      const laid: PistiState = { ...state, deste: deal(deste, [3], -1), closed: [0, 1, 2], next: 4, deadline: deadlineFrom(state, ctx.now) };
      return dealHands(laid);
    }
    case 'kilit': {
      const deste = giveLocks(state.deste, seat, action);
      return deste === state.deste ? state : settle({ ...state, deste }, ctx.now);
    }
    case 'oyna':
      return action.hand === state.deste.hand ? play(state, seat, action.p, action.k, ctx.now) : state;
    case 'devam': {
      if (state.phase !== 'sayim' || action.hand !== state.deste.hand || state.ready[seat]) return state;
      const ready = change(state.ready, seat, true);
      return ready[0] && ready[1] ? nextDeal({ ...state, ready }) : { ...state, ready };
    }
  }
}

/** Who the game is waiting for, or null (both, or nobody). */
export function waitingFor(pub: PistiPublic): Seat | null {
  if (pub.result || pub.phase === 'sayim') return null;
  if (pub.phase === 'kar') return shuffler(pub.deste) as Seat | null;
  if (pub.phase === 'oyna' && pub.hands[pub.turn].length > 0) return pub.turn;
  const late = ([0, 1] as const).filter((seat) => owed(pub.deste, seat).length > 0);
  return late.length === 1 ? (late[0] ?? null) : null;
}

export function pistiTick(state: PistiState, now: number): PistiState {
  if (state.result || state.deadline === null || now < state.deadline) return state;
  if (state.phase === 'sayim') return nextDeal(state);
  const late = waitingFor(state);
  return late === null ? state : pistiLose(state, state.players[late], 'sure');
}

/** One point for the winner, so the table's running total reads like a match score. */
export function pistiScores(state: PistiState): Record<PlayerId, number> {
  return Object.fromEntries(state.players.map((id) => [id, state.result?.winner === id ? 1 : 0]));
}
