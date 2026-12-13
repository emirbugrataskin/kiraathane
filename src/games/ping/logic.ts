import { isRecord } from '../../lib/storage';
import type { GameCtx, InitCtx, PlayerId } from '../types';

/**
 * "Ping": the smallest possible game, kept as a debug module and as a template for new games.
 * A few short rounds; press the button before time runs out, faster presses score more.
 * It exercises everything the shell offers: deadlines, online tracking, private views, scores.
 */
export interface PingSettings {
  rounds: number;
  secondsPerRound: number;
}

export type PingAction = { type: 'ping' };

export interface PingState {
  settings: PingSettings;
  players: PlayerId[];
  online: PlayerId[];
  round: number;
  startedAt: number;
  deadline: number;
  /** Who pressed this round, and how many ms after the round started. */
  pressed: Record<PlayerId, number>;
  scores: Record<PlayerId, number>;
  /** Secret per-player lucky number: only there to prove private views are delivered. */
  lucky: Record<PlayerId, number>;
  done: boolean;
}

export interface PingPublic {
  round: number;
  rounds: number;
  startedAt: number;
  deadline: number;
  pressed: PlayerId[];
  scores: Record<PlayerId, number>;
}

export interface PingPrivate {
  lucky: number;
  pressedAfterMs: number | null;
}

export const PING_DEFAULTS: PingSettings = { rounds: 3, secondsPerRound: 8 };

const clampInt = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

export function parsePingSettings(raw: unknown): PingSettings {
  const r = isRecord(raw) ? raw : {};
  return {
    rounds: clampInt(r.rounds, 1, 10, PING_DEFAULTS.rounds),
    secondsPerRound: clampInt(r.secondsPerRound, 2, 30, PING_DEFAULTS.secondsPerRound),
  };
}

export function parsePingAction(raw: unknown): PingAction | null {
  return isRecord(raw) && raw.type === 'ping' ? { type: 'ping' } : null;
}

export function pingInit(ctx: InitCtx<PingSettings>): PingState {
  const players = ctx.players.map((p) => p.id);
  return {
    settings: ctx.settings,
    players,
    online: players,
    round: 1,
    startedAt: ctx.now,
    deadline: ctx.now + ctx.settings.secondsPerRound * 1000,
    pressed: {},
    scores: Object.fromEntries(players.map((id) => [id, 0])),
    lucky: Object.fromEntries(players.map((id) => [id, 1 + ctx.rng.int(99)])),
    done: false,
  };
}

function nextRound(state: PingState, now: number): PingState {
  if (state.round >= state.settings.rounds) return { ...state, done: true };
  return {
    ...state,
    round: state.round + 1,
    startedAt: now,
    deadline: now + state.settings.secondsPerRound * 1000,
    pressed: {},
  };
}

function everyoneHerePressed(state: PingState): boolean {
  const waiting = state.players.filter((id) => state.online.includes(id));
  return waiting.length > 0 && waiting.every((id) => id in state.pressed);
}

export function pingReduce(state: PingState, action: PingAction & { playerId: PlayerId }, ctx: GameCtx): PingState {
  const id = action.playerId;
  if (state.done || !state.players.includes(id) || id in state.pressed || ctx.now >= state.deadline) return state;

  const total = state.deadline - state.startedAt;
  const afterMs = ctx.now - state.startedAt;
  const points = Math.max(10, Math.round(100 * (1 - afterMs / total)));
  const next: PingState = {
    ...state,
    pressed: { ...state.pressed, [id]: afterMs },
    scores: { ...state.scores, [id]: (state.scores[id] ?? 0) + points },
  };
  return everyoneHerePressed(next) ? nextRound(next, ctx.now) : next;
}

export function pingTick(state: PingState, now: number): PingState {
  if (state.done || now < state.deadline) return state;
  return nextRound(state, now);
}

export function pingSetOnline(state: PingState, online: PlayerId[], ctx: GameCtx): PingState {
  const next = { ...state, online };
  return !state.done && everyoneHerePressed(next) ? nextRound(next, ctx.now) : next;
}

export function pingAddPlayer(state: PingState, player: { id: PlayerId }, ctx: GameCtx): PingState {
  if (state.players.includes(player.id)) return state;
  return {
    ...state,
    players: [...state.players, player.id],
    online: [...state.online, player.id],
    scores: { ...state.scores, [player.id]: 0 },
    lucky: { ...state.lucky, [player.id]: 1 + ctx.rng.int(99) },
  };
}

export function pingPublic(state: PingState): PingPublic {
  return {
    round: state.round,
    rounds: state.settings.rounds,
    startedAt: state.startedAt,
    deadline: state.deadline,
    pressed: Object.keys(state.pressed),
    scores: state.scores,
  };
}

export function pingPrivate(state: PingState, playerId: PlayerId): PingPrivate | null {
  const lucky = state.lucky[playerId];
  if (lucky === undefined) return null;
  return { lucky, pressedAfterMs: state.pressed[playerId] ?? null };
}
