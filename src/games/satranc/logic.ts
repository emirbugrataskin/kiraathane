import { Chess, type Move, type Square } from 'chess.js';
import { isRecord } from '../../lib/storage';
import type { GameCtx, InitCtx, PlayerId } from '../types';

/**
 * Satranç. The rules come from chess.js; this file keeps the position as a FEN, the two clocks and
 * the ways a game ends. The first player has white.
 */
export type Side = 'w' | 'b';
export type Tas = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type Terfi = 'q' | 'r' | 'b' | 'n';

export const START_FEN = new Chess().fen();
export const other = (side: Side): Side => (side === 'w' ? 'b' : 'w');
const seat = (side: Side): 0 | 1 => (side === 'w' ? 0 : 1);

/** Minutes a player has for the whole game; 0 is no clock. */
export const SURELER = [0, 10, 5] as const;
export interface SatrancSettings {
  sure: number;
}
export const SATRANC_DEFAULTS: SatrancSettings = { sure: 0 };

export function parseSatrancSettings(raw: unknown): SatrancSettings {
  const sure = isRecord(raw) ? SURELER.find((s) => s === raw.sure) : undefined;
  return { sure: sure ?? SATRANC_DEFAULTS.sure };
}

export type SatrancAction = { t: 'oyna'; from: Square; to: Square; terfi?: Terfi } | { t: 'pes' } | { t: 'beraberlik'; kabul: boolean };

const isSquare = (raw: unknown): raw is Square => typeof raw === 'string' && /^[a-h][1-8]$/.test(raw);

export function parseSatrancAction(raw: unknown): SatrancAction | null {
  if (!isRecord(raw)) return null;
  if (raw.t === 'pes') return { t: 'pes' };
  if (raw.t === 'beraberlik' && typeof raw.kabul === 'boolean') return { t: 'beraberlik', kabul: raw.kabul };
  if (raw.t !== 'oyna' || !isSquare(raw.from) || !isSquare(raw.to)) return null;
  if (raw.terfi === undefined) return { t: 'oyna', from: raw.from, to: raw.to };
  const terfi = (['q', 'r', 'b', 'n'] as const).find((p) => p === raw.terfi);
  return terfi ? { t: 'oyna', from: raw.from, to: raw.to, terfi } : null;
}

export type SatrancEnd = 'mat' | 'pes' | 'sure' | 'kalkti' | 'pat' | 'yetersiz' | 'tekrar' | 'elli' | 'anlasma';

export interface SatrancPublic {
  fen: string;
  players: [PlayerId, PlayerId];
  turn: Side;
  /** Half moves played. */
  moves: number;
  check: boolean;
  last: { from: Square; to: Square; piece: Tas; took: boolean; terfi: Terfi | null; rok: boolean } | null;
  /** Milliseconds each side had left when its last turn ended; null without a clock. */
  left: [number, number] | null;
  /** Game time when the side to move runs out. */
  deadline: number | null;
  offer: PlayerId | null;
  result: { winner: PlayerId | null; why: SatrancEnd } | null;
}
export interface SatrancState extends SatrancPublic {
  /** Positions since the last pawn move or capture, for the threefold rule. */
  seen: string[];
}

export const sideOfPlayer = (pub: Pick<SatrancPublic, 'players'>, id: PlayerId): Side | null => (pub.players[0] === id ? 'w' : pub.players[1] === id ? 'b' : null);
export const playerOf = (pub: Pick<SatrancPublic, 'players'>, side: Side): PlayerId => pub.players[seat(side)];

/** A position without its move counters: what counts as "the same position again". */
const keyOf = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

/** The 64 squares from a8 to h1; upper case is white. */
export function squaresOf(fen: string): string[] {
  const field = fen.split(' ')[0] ?? '';
  const out = [...field.replaceAll('/', '')].flatMap((c) => (/[1-8]/.test(c) ? Array<string>(Number(c)).fill('') : [c]));
  return out.length === 64 && out.every((c) => c === '' || /[pnbrqk]/i.test(c)) ? out : squaresOf(START_FEN);
}

const WORTH: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
/** How much more material `side` has, by the usual count. */
export function lead(fen: string, side: Side): number {
  let sum = 0;
  for (const c of squaresOf(fen)) sum += (WORTH[c.toLowerCase()] ?? 0) * (c < 'a' ? 1 : -1);
  return side === 'w' ? sum : -sum || 0;
}

export function legalMoves(fen: string): Move[] {
  return new Chess(fen).moves({ verbose: true });
}

export function satrancInit(ctx: InitCtx<SatrancSettings>): SatrancState {
  const [a, b] = ctx.players;
  if (!a || !b) throw new Error('satranc needs two players');
  const ms = ctx.settings.sure * 60_000;
  return {
    fen: START_FEN,
    players: [a.id, b.id],
    turn: 'w',
    moves: 0,
    check: false,
    last: null,
    left: ms > 0 ? [ms, ms] : null,
    deadline: ms > 0 ? ctx.now + ms : null,
    offer: null,
    result: null,
    seen: [keyOf(START_FEN)],
  };
}

function end(state: SatrancState, winner: PlayerId | null, why: SatrancEnd): SatrancState {
  return { ...state, result: { winner, why }, offer: null, deadline: null };
}

/** `loser` gives up, runs out of time or leaves the table. */
export function satrancLose(state: SatrancState, loser: PlayerId, why: SatrancEnd): SatrancState {
  const side = sideOfPlayer(state, loser);
  if (state.result || !side) return state;
  return end(state, playerOf(state, other(side)), why);
}

function play(state: SatrancState, playerId: PlayerId, action: Extract<SatrancAction, { t: 'oyna' }>, now: number): SatrancState {
  const side = state.turn;
  if (playerOf(state, side) !== playerId) return state;
  const chess = new Chess(state.fen);
  const wanted = chess.moves({ verbose: true }).find((m) => m.from === action.from && m.to === action.to && m.promotion === action.terfi);
  if (!wanted) return state;
  const move = chess.move(wanted.san);
  const fen = chess.fen();
  const next = other(side);
  const key = keyOf(fen);
  const took = move.isCapture() || move.isEnPassant();
  // A pawn move or a capture can never be undone; earlier positions cannot come back.
  const seen = move.piece === 'p' || took ? [key] : [...state.seen, key];
  let { left } = state;
  if (left && state.deadline !== null) {
    const mine = Math.max(0, state.deadline - now);
    left = side === 'w' ? [mine, left[1]] : [left[0], mine];
  }
  const after: SatrancState = {
    ...state,
    fen,
    turn: next,
    moves: state.moves + 1,
    check: chess.isCheck(),
    last: { from: move.from, to: move.to, piece: move.piece, took, terfi: action.terfi ?? null, rok: move.isKingsideCastle() || move.isQueensideCastle() },
    left,
    deadline: left ? now + left[seat(next)] : null,
    // Playing on turns down the rival's offer; one's own offer stays on the table.
    offer: state.offer === playerId ? state.offer : null,
    seen,
  };
  if (chess.isCheckmate()) return end(after, playerId, 'mat');
  if (chess.isStalemate()) return end(after, null, 'pat');
  if (chess.isInsufficientMaterial()) return end(after, null, 'yetersiz');
  if (seen.filter((s) => s === key).length >= 3) return end(after, null, 'tekrar');
  if (chess.isDrawByFiftyMoves()) return end(after, null, 'elli');
  return after;
}

export function satrancReduce(state: SatrancState, action: SatrancAction & { playerId: PlayerId }, ctx: GameCtx): SatrancState {
  if (state.result || !sideOfPlayer(state, action.playerId)) return state;
  if (action.t === 'oyna') return play(state, action.playerId, action, ctx.now);
  if (action.t === 'pes') return satrancLose(state, action.playerId, 'pes');
  if (!action.kabul) return state.offer === null ? state : { ...state, offer: null };
  if (state.offer === null) return { ...state, offer: action.playerId };
  return state.offer === action.playerId ? state : end(state, null, 'anlasma');
}

export function satrancTick(state: SatrancState, now: number): SatrancState {
  if (state.result || state.deadline === null || !state.left || now < state.deadline) return state;
  const late = state.turn;
  const timed: SatrancState = { ...state, left: late === 'w' ? [0, state.left[1]] : [state.left[0], 0] };
  // A bare king cannot win, not even on time.
  const rival = squaresOf(state.fen).filter((c) => c !== '' && (c < 'a' ? 'w' : 'b') === other(late));
  return rival.length === 1 ? end(timed, null, 'yetersiz') : satrancLose(timed, playerOf(state, late), 'sure');
}

export function satrancPublic({ seen: _seen, ...pub }: SatrancState): SatrancPublic {
  return pub;
}

/** One point for the winner, so the table's running total reads like a match score. */
export function satrancScores(state: SatrancState): Record<PlayerId, number> {
  return Object.fromEntries(state.players.map((id) => [id, state.result?.winner === id ? 1 : 0]));
}
