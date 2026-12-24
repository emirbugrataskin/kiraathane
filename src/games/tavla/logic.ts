import { isRecord } from '../../lib/storage';
import type { GameCtx, InitCtx, PlayerId } from '../types';
import { isLink, MAX_ROLLS, nextLink, rollOf } from './zar';

/**
 * Tavla as it is played in a kıraathane. Points are counted from the mover's own side: 1–6 is the
 * home board, 24 the far corner, 25 the bar and 0 (or less) off the board. The first player (`m`)
 * walks down the shared array, the second (`o`) up it.
 *
 * Next to international backgammon: whoever wins the opening roll rolls again, a mars counts two,
 * there is no doubling cube, and a piece that hits inside its own home board stays there for the
 * rest of that turn (no "vur-kaç").
 */
export type Side = 'm' | 'o';
export type Zar = [number, number];
/** Where a piece leaves from (1–25) and the die it uses. */
export type Step = [from: number, die: number];

export interface Position {
  /** 24 points; positive counts belong to `m`, negative ones to `o`. */
  p: number[];
  /** Pieces waiting on the bar, first player's first. */
  bar: [number, number];
  /** Pieces borne off. */
  off: [number, number];
}

export const BAR = 25;
export const PIECES = 15;
export const other = (side: Side): Side => (side === 'm' ? 'o' : 'm');
export const seat = (side: Side): 0 | 1 => (side === 'm' ? 0 : 1);
const index = (side: Side, d: number) => (side === 'm' ? d - 1 : 24 - d);

export function startPosition(): Position {
  const p = Array<number>(24).fill(0);
  for (const [d, n] of [[24, 2], [13, 5], [8, 3], [6, 5]] as const) {
    p[index('m', d)] = n;
    p[index('o', d)] = -n;
  }
  return { p, bar: [0, 0], off: [0, 0] };
}

/** How many of `side`'s pieces stand on its point `d` (25 is the bar). */
export function countAt(pos: Position, side: Side, d: number): number {
  if (d === BAR) return pos.bar[seat(side)];
  const n = pos.p[index(side, d)] ?? 0;
  return Math.max(0, side === 'm' ? n : -n);
}

/** "Kalan yol": the pips a side still has to walk. */
export function pips(pos: Position, side: Side): number {
  let sum = 0;
  for (let d = 1; d <= BAR; d++) sum += d * countAt(pos, side, d);
  return sum;
}

function furthest(pos: Position, side: Side): number {
  for (let d = BAR; d > 0; d--) if (countAt(pos, side, d) > 0) return d;
  return 0;
}

export const allHome = (pos: Position, side: Side): boolean => furthest(pos, side) <= 6;

/** Moves one piece without asking whether it may. */
export function applyStep(pos: Position, side: Side, [from, die]: Step): { pos: Position; to: number; hit: boolean } {
  const sign = side === 'm' ? 1 : -1;
  const me = seat(side);
  const next: Position = { p: [...pos.p], bar: [...pos.bar], off: [...pos.off] };
  if (from === BAR) next.bar[me] -= 1;
  else next.p[index(side, from)] = (next.p[index(side, from)] ?? 0) - sign;
  const to = Math.max(0, from - die);
  if (to === 0) {
    next.off[me] += 1;
    return { pos: next, to, hit: false };
  }
  const i = index(side, to);
  const hit = countAt(pos, other(side), 25 - to) === 1;
  if (hit) {
    next.p[i] = 0;
    next.bar[seat(other(side))] += 1;
  }
  next.p[i] = (next.p[i] ?? 0) + sign;
  return { pos: next, to, hit };
}

/** A turn under way: the position so far, the dice left, and pieces that hit at home and must stay. */
export interface Turn {
  pos: Position;
  side: Side;
  dice: number[];
  stay: number[];
  /** Nothing played yet: only then can "use the bigger die" matter. */
  fresh: boolean;
}

export const beginTurn = (pos: Position, side: Side, [a, b]: Zar): Turn => ({ pos, side, dice: a === b ? [a, a, a, a] : [a, b], stay: [], fresh: true });

function canStep({ pos, side, stay }: Turn, from: number, die: number): boolean {
  if (countAt(pos, side, from) - (stay.includes(from) ? 1 : 0) <= 0) return false;
  if (from !== BAR && countAt(pos, side, BAR) > 0) return false;
  const to = from - die;
  if (to >= 1) return countAt(pos, other(side), 25 - to) <= 1;
  // Bearing off: everyone home, and a die too big only takes the furthest piece.
  return allHome(pos, side) && (to === 0 || furthest(pos, side) === from);
}

function after(turn: Turn, step: Step): Turn {
  const { pos, to, hit } = applyStep(turn.pos, turn.side, step);
  const dice = [...turn.dice];
  dice.splice(dice.indexOf(step[1]), 1);
  return { ...turn, pos, dice, fresh: false, stay: hit && to <= 6 ? [...turn.stay, to] : turn.stay };
}

function anySteps(turn: Turn): Step[] {
  const out: Step[] = [];
  for (const die of new Set(turn.dice)) for (let d = BAR; d > 0; d--) if (canStep(turn, d, die)) out.push([d, die]);
  return out;
}

/** How many dice can still be played, at best. */
function depth(turn: Turn, memo: Map<string, number>): number {
  if (turn.dice.length === 0) return 0;
  const key = `${turn.pos.p.join()}|${turn.pos.bar.join()}|${turn.dice.join()}|${turn.stay.join()}`;
  const known = memo.get(key);
  if (known !== undefined) return known;
  let best = 0;
  for (const step of anySteps(turn)) {
    best = Math.max(best, 1 + depth(after(turn, step), memo));
    if (best === turn.dice.length) break;
  }
  memo.set(key, best);
  return best;
}

/** The steps that may be played now: as many dice as possible must be used, and if only one can be, the bigger. */
export function nextSteps(turn: Turn): Step[] {
  const memo = new Map<string, number>();
  const most = depth(turn, memo);
  if (most === 0) return [];
  const steps = anySteps(turn).filter((s) => 1 + depth(after(turn, s), memo) === most);
  if (turn.fresh && most === 1 && turn.dice.length === 2) {
    const big = Math.max(...steps.map((s) => s[1]));
    return steps.filter((s) => s[1] === big);
  }
  return steps;
}

/** Plays `steps` in order, or null if one of them is not allowed. */
export function playSteps(turn: Turn, steps: readonly Step[]): Turn | null {
  let now = turn;
  for (const step of steps) {
    if (!nextSteps(now).some((s) => s[0] === step[0] && s[1] === step[1])) return null;
    now = after(now, step);
  }
  return now;
}

/**
 * Where the piece on `from` can go, further dice included: the end point and the steps to it.
 * Two routes to one point that leave different boards (one hits on the way) are not a shortcut.
 */
export function reach(turn: Turn, from: number): Map<number, Step[]> {
  const found = new Map<number, { steps: Step[]; key: string; clash: boolean }>();
  const walk = (now: Turn, at: number, steps: Step[]) => {
    for (const step of nextSteps(now)) {
      if (step[0] !== at) continue;
      const next = after(now, step);
      const to = Math.max(0, at - step[1]);
      const path = [...steps, step];
      const key = JSON.stringify(next.pos);
      const old = found.get(to);
      if (!old || path.length < old.steps.length) found.set(to, { steps: path, key, clash: false });
      else if (old.steps.length === path.length && path.length > 1 && old.key !== key) old.clash = true;
      if (to > 0 && next.dice.length > 0) walk(next, to, path);
    }
  };
  walk(turn, from, []);
  return new Map([...found].filter(([, f]) => !f.clash).map(([to, f]) => [to, f.steps]));
}

// -------------------------------------------------------------------------------------------------
// The game
// -------------------------------------------------------------------------------------------------

export const SURELER = [0, 90, 45] as const;

export interface TavlaSettings {
  /** Seconds for a turn, rolling included; 0 is no clock. */
  sure: number;
}
export const TAVLA_DEFAULTS: TavlaSettings = { sure: 0 };

export function parseTavlaSettings(raw: unknown): TavlaSettings {
  const sure = isRecord(raw) ? SURELER.find((s) => s === raw.sure) : undefined;
  return { sure: sure ?? TAVLA_DEFAULTS.sure };
}

export type TavlaAction =
  /** The end of my dice chain, before anything is rolled. */
  | { t: 'soz'; c: string }
  /** My link for roll `n`: a press on "Zar at", or sent by itself for the rival's roll. */
  | { t: 'ac'; n: number; v: string }
  /** A whole turn, with my link for the rival's roll so it costs no extra message. */
  | { t: 'oyna'; steps: Step[]; v: string | null }
  | { t: 'pes' };

export function parseTavlaAction(raw: unknown): TavlaAction | null {
  if (!isRecord(raw)) return null;
  if (raw.t === 'pes') return { t: 'pes' };
  if (raw.t === 'soz') return isLink(raw.c) ? { t: 'soz', c: raw.c } : null;
  if (raw.t === 'ac') return isLink(raw.v) && Number.isInteger(raw.n) ? { t: 'ac', n: raw.n as number, v: raw.v } : null;
  if (raw.t !== 'oyna' || !Array.isArray(raw.steps) || raw.steps.length === 0 || raw.steps.length > 4) return null;
  const steps: Step[] = [];
  for (const s of raw.steps as unknown[]) {
    if (!Array.isArray(s) || s.length !== 2 || !s.every((n) => Number.isInteger(n))) return null;
    const [from, die] = s as [number, number];
    if (from < 1 || from > BAR || die < 1 || die > 6) return null;
    steps.push([from, die]);
  }
  return { t: 'oyna', steps, v: isLink(raw.v) ? raw.v : null };
}

export type TavlaEnd = 'topladi' | 'pes' | 'sure' | 'kalkti' | 'uzadi';

export interface TavlaPublic {
  pos: Position;
  players: [PlayerId, PlayerId];
  /** `soz`: chains are being promised; `zar`: roll `n` waits for links; `oyna`: the dice are on the board. */
  phase: 'soz' | 'zar' | 'oyna';
  /** Still rolling for who starts. */
  opening: boolean;
  turn: Side;
  /** The number of the next roll, or of the one being played. */
  n: number;
  promise: [string | null, string | null];
  /** The links opened for the last finished roll (the promises before the first). */
  link: [string | null, string | null];
  /** Links in for roll `n`. */
  open: [string | null, string | null];
  /** The last finished roll, for the board and for checking it. */
  roll: { n: number; zar: Zar; opening: boolean } | null;
  /** The last finished turn; no steps means the dice could not be played ("gele"). */
  last: { n: number; side: Side; zar: Zar; steps: Step[]; before: Position } | null;
  deadline: number | null;
  sure: number;
  result: { winner: PlayerId | null; why: TavlaEnd; mars: boolean } | null;
}
export type TavlaState = TavlaPublic;

type Pair<T> = [T, T];
const put = <T>(pair: Pair<T>, i: 0 | 1, value: T): Pair<T> => (i === 0 ? [value, pair[1]] : [pair[0], value]);
const deadlineFrom = (sure: number, now: number) => (sure > 0 ? now + sure * 1000 : null);

export const sideOfPlayer = (pub: Pick<TavlaPublic, 'players'>, id: PlayerId): Side | null => (pub.players[0] === id ? 'm' : pub.players[1] === id ? 'o' : null);
export const playerOf = (pub: Pick<TavlaPublic, 'players'>, side: Side): PlayerId => pub.players[seat(side)];

export function tavlaInit(ctx: InitCtx<TavlaSettings>): TavlaState {
  const [a, b] = ctx.players;
  if (!a || !b) throw new Error('tavla needs two players');
  return {
    pos: startPosition(),
    players: [a.id, b.id],
    phase: 'soz',
    opening: true,
    turn: 'm',
    n: 1,
    promise: [null, null],
    link: [null, null],
    open: [null, null],
    roll: null,
    last: null,
    deadline: null,
    sure: ctx.settings.sure,
    result: null,
  };
}

/** `loser` gives up, runs out of time or leaves. Giving up does not dodge a mars that is already on its way. */
export function tavlaLose(state: TavlaState, loser: PlayerId, why: TavlaEnd): TavlaState {
  const side = sideOfPlayer(state, loser);
  if (state.result || !side) return state;
  const mars = state.pos.off[seat(side)] === 0 && allHome(state.pos, other(side));
  return { ...state, result: { winner: playerOf(state, other(side)), why, mars }, deadline: null };
}

/** The other side's turn begins: it still has to roll. */
function pass(state: TavlaState, now: number): TavlaState {
  return { ...state, phase: 'zar', turn: other(state.turn), n: state.n + 1, deadline: deadlineFrom(state.sure, now) };
}

function rolled(state: TavlaState, now: number): TavlaState {
  const [a, b] = state.open;
  if (a === null || b === null) return state;
  const zar = rollOf(a, b, state.n);
  const next: TavlaState = { ...state, link: [a, b], open: [null, null], roll: { n: state.n, zar, opening: state.opening } };
  if (state.n >= MAX_ROLLS) return { ...next, result: { winner: null, why: 'uzadi', mars: false }, deadline: null };
  if (state.opening) {
    if (zar[0] === zar[1]) return { ...next, n: state.n + 1, deadline: null };
    return { ...next, opening: false, turn: zar[0] > zar[1] ? 'm' : 'o', n: state.n + 1, deadline: deadlineFrom(state.sure, now) };
  }
  if (nextSteps(beginTurn(state.pos, state.turn, zar)).length === 0) {
    return pass({ ...next, last: { n: state.n, side: state.turn, zar, steps: [], before: state.pos } }, now);
  }
  return { ...next, phase: 'oyna' };
}

function openLink(state: TavlaState, who: 0 | 1, v: string, now: number): TavlaState {
  if (state.open[who] !== null || nextLink(v) !== state.link[who]) return state;
  const next = { ...state, open: put(state.open, who, v) };
  // In the opening nobody is hurried until the other one has rolled.
  if (state.opening && next.deadline === null) next.deadline = deadlineFrom(state.sure, now);
  return rolled(next, now);
}

export function tavlaReduce(state: TavlaState, action: TavlaAction & { playerId: PlayerId }, ctx: GameCtx): TavlaState {
  const side = sideOfPlayer(state, action.playerId);
  if (state.result || !side) return state;
  const who = seat(side);
  switch (action.t) {
    case 'pes':
      return tavlaLose(state, action.playerId, 'pes');
    case 'soz': {
      // Copying the rival's promise would tie both chains together.
      if (state.promise[who] !== null || state.promise.includes(action.c)) return state;
      const promise = put(state.promise, who, action.c);
      return { ...state, promise, link: promise, phase: promise.includes(null) ? 'soz' : 'zar' };
    }
    case 'ac':
      return state.phase === 'zar' && action.n === state.n ? openLink(state, who, action.v, ctx.now) : state;
    case 'oyna': {
      if (state.phase !== 'oyna' || side !== state.turn || !state.roll) return state;
      const end = playSteps(beginTurn(state.pos, side, state.roll.zar), action.steps);
      if (!end || nextSteps(end).length > 0) return state;
      const moved: TavlaState = { ...state, pos: end.pos, last: { n: state.n, side, zar: state.roll.zar, steps: action.steps, before: state.pos } };
      if (end.pos.off[who] === PIECES) {
        return { ...moved, deadline: null, result: { winner: action.playerId, why: 'topladi', mars: end.pos.off[seat(other(side))] === 0 } };
      }
      const passed = pass(moved, ctx.now);
      return action.v === null ? passed : openLink(passed, who, action.v, ctx.now);
    }
  }
}

/** Who the game is waiting for, or null while it waits for both. */
export function waitingFor(pub: TavlaPublic): Side | null {
  if (pub.result || pub.phase === 'soz') return null;
  if (pub.phase === 'oyna') return pub.turn;
  if (pub.opening) return pub.open[0] !== null ? 'o' : pub.open[1] !== null ? 'm' : null;
  // The roller has pressed but the rival's browser has not opened its link.
  return pub.open[seat(pub.turn)] !== null ? other(pub.turn) : pub.turn;
}

export function tavlaTick(state: TavlaState, now: number): TavlaState {
  if (state.result || state.deadline === null || now < state.deadline) return state;
  const late = waitingFor(state);
  return late ? tavlaLose(state, playerOf(state, late), 'sure') : state;
}

/** A win counts one, a mars two; the table's running total is the match score. */
export function tavlaScores(state: TavlaState): Record<PlayerId, number> {
  return Object.fromEntries(state.players.map((id) => [id, state.result?.winner === id ? (state.result.mars ? 2 : 1) : 0]));
}

/** For the Salon's small board: a letter a point, `A` for one of the first player's, `a` for one of the second's. */
export function boardText({ p }: Position): string {
  return p.map((n) => (n === 0 ? '.' : String.fromCharCode((n > 0 ? 64 : 96) + Math.abs(n)))).join('');
}
export function fromBoardText(text: string | undefined): Position {
  if (!text || !/^[A-Oa-o.]{24}$/.test(text)) return startPosition();
  const p = [...text].map((c) => (c === '.' ? 0 : c < 'a' ? c.charCodeAt(0) - 64 : 96 - c.charCodeAt(0)));
  return { p, bar: [0, 0], off: [0, 0] };
}

const NAMES: Record<string, string> = {
  '11': 'Hep yek', '22': 'Dubara', '33': 'Dü se', '44': 'Dört cihar', '55': 'Dü beş', '66': 'Düşeş',
  '21': 'İki bir', '31': 'Se yek', '32': 'Seba-i dü', '41': 'Cihar-ı yek', '42': 'Cihar-ı dü', '43': 'Cihar-ı se',
  '51': 'Penc-ü yek', '52': 'Penc-ü dü', '53': 'Penc-ü se', '54': 'Beş dört', '61': 'Şeş-i yek', '62': 'Şeş-i dü', '63': 'Şeş-i se', '64': 'Şeş cihar', '65': 'Şeş beş',
};
/** What the dice are called at the table. */
export const zarAdi = ([a, b]: Zar): string => NAMES[`${Math.max(a, b)}${Math.min(a, b)}`] ?? '';
