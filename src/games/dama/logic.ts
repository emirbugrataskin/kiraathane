import type { GameCtx, InitCtx, PlayerId } from '../types';
import { isRecord } from '../../lib/storage';

/**
 * Türk daması: 8×8, sixteen men each on the second and third rows. Men step one square forward
 * or sideways, never back and never diagonally; a man on the last row becomes a dama that slides
 * any distance. Capturing is compulsory, the route that takes the most pieces must be played, and
 * a taken piece leaves the board at once.
 *
 * The board is a 64-letter string, row by row from the top: `m` / `M` are the first player's man
 * and dama (moving up), `o` / `O` the second player's (moving down), `.` an empty square.
 */
export type Side = 'm' | 'o';

export interface DamaMove {
  /** Every square the piece stands on, the start included. */
  path: number[];
  /** Taken pieces, in the order they are taken. */
  caps: number[];
  /** The board afterwards, crowning included. */
  board: string;
}

export const START_BOARD = '........' + 'o'.repeat(16) + '........'.repeat(2) + 'm'.repeat(16) + '........';

/** Quiet moves of damas only (nothing taken, no man moved) before the game is a draw. */
export const QUIET_LIMIT = 40;

export const sideOf = (piece: string | undefined): Side | null => (piece === 'm' || piece === 'M' ? 'm' : piece === 'o' || piece === 'O' ? 'o' : null);
export const isDama = (piece: string | undefined): boolean => piece === 'M' || piece === 'O';
export const other = (side: Side): Side => (side === 'm' ? 'o' : 'm');
export const countOf = (board: string, side: Side): number => [...board].filter((p) => sideOf(p) === side).length;

type Dir = readonly [number, number];
const ALL: readonly Dir[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const FORWARD: Record<Side, readonly Dir[]> = { m: ALL.filter(([r]) => r !== 1), o: ALL.filter(([r]) => r !== -1) };

const onBoard = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;

function withPieces(board: string, changes: Record<number, string>): string {
  return [...board].map((p, i) => changes[i] ?? p).join('');
}

/** Every way to go on taking from `from`; each result is a complete chain. */
function chains(board: string, from: number, came: Dir | null): DamaMove[] {
  const piece = board[from] ?? '.';
  const side = sideOf(piece);
  if (!side) return [];
  const king = isDama(piece);
  const out: DamaMove[] = [];
  for (const dir of king ? ALL : FORWARD[side]) {
    const [dr, dc] = dir;
    // No turning straight back in the middle of a chain.
    if (came && dr === -came[0] && dc === -came[1]) continue;
    let r = (from >> 3) + dr;
    let c = (from & 7) + dc;
    if (king) {
      while (onBoard(r, c) && board[r * 8 + c] === '.') {
        r += dr;
        c += dc;
      }
    }
    if (!onBoard(r, c)) continue;
    const hit = r * 8 + c;
    if (sideOf(board[hit]) !== other(side)) continue;
    r += dr;
    c += dc;
    while (onBoard(r, c) && board[r * 8 + c] === '.') {
      const to = r * 8 + c;
      const next = withPieces(board, { [from]: '.', [hit]: '.', [to]: piece });
      const more = chains(next, to, dir);
      if (more.length === 0) out.push({ path: [from, to], caps: [hit], board: next });
      for (const m of more) out.push({ path: [from, ...m.path], caps: [hit, ...m.caps], board: m.board });
      if (!king) break;
      r += dr;
      c += dc;
    }
  }
  return out;
}

function crown(move: DamaMove, side: Side): DamaMove {
  const to = move.path[move.path.length - 1] ?? 0;
  if ((side === 'm' && to >> 3 === 0) || (side === 'o' && to >> 3 === 7)) {
    return { ...move, board: withPieces(move.board, { [to]: side.toUpperCase() }) };
  }
  return move;
}

/** Everything `side` may play. When something can be taken, only the longest captures. */
export function legalMoves(board: string, side: Side): DamaMove[] {
  const captures: DamaMove[] = [];
  const quiet: DamaMove[] = [];
  for (let i = 0; i < 64; i++) {
    const piece = board[i];
    if (sideOf(piece) !== side) continue;
    captures.push(...chains(board, i, null));
    if (captures.length > 0) continue;
    const king = isDama(piece);
    for (const [dr, dc] of king ? ALL : FORWARD[side]) {
      let r = (i >> 3) + dr;
      let c = (i & 7) + dc;
      while (onBoard(r, c) && board[r * 8 + c] === '.') {
        const to = r * 8 + c;
        quiet.push({ path: [i, to], caps: [], board: withPieces(board, { [i]: '.', [to]: piece ?? '.' }) });
        if (!king) break;
        r += dr;
        c += dc;
      }
    }
  }
  const most = Math.max(0, ...captures.map((m) => m.caps.length));
  return (most > 0 ? captures.filter((m) => m.caps.length === most) : quiet).map((m) => crown(m, side));
}

// -------------------------------------------------------------------------------------------------
// The game
// -------------------------------------------------------------------------------------------------

export const SURELER = [0, 60, 30] as const;

export interface DamaSettings {
  /** Seconds per move; 0 is no clock. */
  sure: number;
}
export const DAMA_DEFAULTS: DamaSettings = { sure: 0 };

export function parseDamaSettings(raw: unknown): DamaSettings {
  const sure = isRecord(raw) ? SURELER.find((s) => s === raw.sure) : undefined;
  return { sure: sure ?? DAMA_DEFAULTS.sure };
}

export type DamaAction = { t: 'oyna'; path: number[] } | { t: 'pes' } | { t: 'beraberlik'; kabul: boolean };

export function parseDamaAction(raw: unknown): DamaAction | null {
  if (!isRecord(raw)) return null;
  if (raw.t === 'pes') return { t: 'pes' };
  if (raw.t === 'beraberlik' && typeof raw.kabul === 'boolean') return { t: 'beraberlik', kabul: raw.kabul };
  if (raw.t === 'oyna' && Array.isArray(raw.path) && raw.path.length >= 2 && raw.path.length <= 20) {
    const path = raw.path.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < 64);
    return path.length === raw.path.length ? { t: 'oyna', path } : null;
  }
  return null;
}

export type DamaEnd = 'tas' | 'kilit' | 'pes' | 'sure' | 'kalkti' | 'anlasma' | 'tekrar' | 'yalniz';

export interface DamaPublic {
  board: string;
  /** The first plays `m` and starts; the second plays `o`. */
  players: [PlayerId, PlayerId];
  turn: Side;
  moves: number;
  last: { path: number[]; caps: number[]; crowned: boolean; before: string } | null;
  /** Game time when the current move runs out, or null without a clock. */
  deadline: number | null;
  sure: number;
  /** Who is offering a draw. */
  offer: PlayerId | null;
  result: { winner: PlayerId | null; why: DamaEnd } | null;
}

export interface DamaState extends DamaPublic {
  /** Positions since the last move that cannot be undone, for the threefold rule. */
  seen: string[];
}

const deadlineFrom = (sure: number, now: number) => (sure > 0 ? now + sure * 1000 : null);
export const sideOfPlayer = (pub: Pick<DamaPublic, 'players'>, id: PlayerId): Side | null => (pub.players[0] === id ? 'm' : pub.players[1] === id ? 'o' : null);
export const playerOf = (pub: Pick<DamaPublic, 'players'>, side: Side): PlayerId => pub.players[side === 'm' ? 0 : 1];

export function damaInit(ctx: InitCtx<DamaSettings>): DamaState {
  const [a, b] = ctx.players;
  if (!a || !b) throw new Error('dama needs two players');
  return {
    board: START_BOARD,
    players: [a.id, b.id],
    turn: 'm',
    moves: 0,
    last: null,
    deadline: deadlineFrom(ctx.settings.sure, ctx.now),
    sure: ctx.settings.sure,
    offer: null,
    result: null,
    seen: [`m${START_BOARD}`],
  };
}

function end(state: DamaState, winner: PlayerId | null, why: DamaEnd): DamaState {
  return { ...state, result: { winner, why }, offer: null, deadline: null };
}

/** `loser` gives up, runs out of time or leaves the table. */
export function damaLose(state: DamaState, loser: PlayerId, why: DamaEnd): DamaState {
  const side = sideOfPlayer(state, loser);
  if (state.result || !side) return state;
  return end(state, playerOf(state, other(side)), why);
}

function play(state: DamaState, playerId: PlayerId, path: number[], now: number): DamaState {
  const side = state.turn;
  if (playerOf(state, side) !== playerId) return state;
  const move = legalMoves(state.board, side).find((m) => m.path.length === path.length && m.path.every((sq, i) => sq === path[i]));
  if (!move) return state;

  const from = move.path[0] ?? 0;
  const to = move.path[move.path.length - 1] ?? 0;
  const wasDama = isDama(state.board[from]);
  const next = other(side);
  // A capture or a man's step forward can never be undone; earlier positions cannot come back.
  const fresh = move.caps.length > 0 || (!wasDama && from >> 3 !== to >> 3);
  const key = next + move.board;
  const seen = fresh ? [key] : [...state.seen, key];
  const after: DamaState = {
    ...state,
    board: move.board,
    turn: next,
    moves: state.moves + 1,
    last: { path: move.path, caps: move.caps, crowned: !wasDama && isDama(move.board[to]), before: state.board },
    deadline: deadlineFrom(state.sure, now),
    // Playing on turns down the rival's offer; one's own offer stays on the table.
    offer: state.offer === playerId ? state.offer : null,
    seen,
  };

  if (countOf(move.board, next) === 0) return end(after, playerId, 'tas');
  const replies = legalMoves(move.board, next);
  if (replies.length === 0) return end(after, playerId, 'kilit');
  if (countOf(move.board, 'm') === 1 && countOf(move.board, 'o') === 1 && move.board.includes('M') && move.board.includes('O') && replies.every((r) => r.caps.length === 0)) {
    return end(after, null, 'yalniz');
  }
  if (seen.filter((s) => s === key).length >= 3 || seen.length > QUIET_LIMIT) return end(after, null, 'tekrar');
  return after;
}

export function damaReduce(state: DamaState, action: DamaAction & { playerId: PlayerId }, ctx: GameCtx): DamaState {
  if (state.result || !sideOfPlayer(state, action.playerId)) return state;
  if (action.t === 'oyna') return play(state, action.playerId, action.path, ctx.now);
  if (action.t === 'pes') return damaLose(state, action.playerId, 'pes');
  const mine = state.offer === action.playerId;
  if (!action.kabul) return state.offer === null ? state : { ...state, offer: null };
  if (state.offer === null) return { ...state, offer: action.playerId };
  return mine ? state : end(state, null, 'anlasma');
}

export function damaTick(state: DamaState, now: number): DamaState {
  if (state.result || state.deadline === null || now < state.deadline) return state;
  return damaLose(state, playerOf(state, state.turn), 'sure');
}

export function damaPublic({ seen: _seen, ...pub }: DamaState): DamaPublic {
  return pub;
}

/** One point for the winner, so the table's running total reads like a match score. */
export function damaScores(state: DamaState): Record<PlayerId, number> {
  return Object.fromEntries(state.players.map((id) => [id, state.result?.winner === id ? 1 : 0]));
}
