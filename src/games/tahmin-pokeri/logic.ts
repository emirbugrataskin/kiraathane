import { isRecord } from '../../lib/storage';
import {
  browserStore,
  isQuestionCategory,
  parseDifficultySetting,
  questionKey,
  rankPool,
  recentQuestions,
  rememberQuestions,
  type DifficultySetting,
  type QuestionCategory,
} from '../shared/questionBank';
import type { GameCtx, InitCtx, PlayerId } from '../types';
import { MAX_VALUE, parseTahminContent, type TahminQuestion } from './content';

/**
 * Tahmin Pokeri: a numeric question, everyone types a number and bets a confidence chip on it.
 * Closeness is ranked on a log scale, so "2 instead of 4" and "2 million instead of 4 million"
 * are equally far off. Chips multiply what the rank pays; the furthest guess with a 2x or 3x
 * chip loses points instead.
 */

export type Chip = 1 | 2 | 3;
export type TahminCategory = 'mixed' | QuestionCategory;

export interface TahminSettings {
  questions: number;
  secondsPerQuestion: number;
  category: TahminCategory;
  /** `mixed` plays from easy to hard: the game warms up, then the chips get brave. */
  difficulty: DifficultySetting;
}

export interface Guess {
  value: number;
  chip: Chip;
}

/** `left`: the player left the game (tab, app, window) before locking a guess; see `shared/awayGuard`. */
export type TahminAction = { type: 'guess'; value: number; chip: Chip } | { type: 'left' };

export interface TahminResult extends Guess {
  id: PlayerId;
  /** 1 = closest. Equally close guesses share a rank. */
  rank: number;
  /** Net points of this question (negative when penalised). */
  points: number;
  /** The furthest guess, made with a 2x or 3x chip. */
  penalized: boolean;
}

export interface TahminState {
  settings: TahminSettings;
  players: PlayerId[];
  online: PlayerId[];
  questions: TahminQuestion[];
  index: number;
  phase: 'guess' | 'reveal' | 'done';
  startedAt: number;
  deadline: number;
  guesses: Record<PlayerId, Guess>;
  /** Left the game before guessing: no guess counts for them on this question. Optional for games saved before it existed. */
  left?: PlayerId[];
  /** Filled when the question closes. */
  results: TahminResult[];
  scores: Record<PlayerId, number>;
}

export interface TahminPublic {
  phase: TahminState['phase'];
  index: number;
  total: number;
  question: string;
  unit: string;
  startedAt: number;
  deadline: number;
  /** Who has locked a guess: never the numbers themselves, until the reveal. */
  submitted: PlayerId[];
  /** Left the game before guessing on this question. */
  left: PlayerId[];
  scores: Record<PlayerId, number>;
  reveal: { answer: number; source: string; results: TahminResult[] } | null;
}

export interface TahminPrivate {
  guess: Guess | null;
  /** This question burned: they left the game before guessing. */
  left: boolean;
}

export const TAHMIN_DEFAULTS: TahminSettings = { questions: 8, secondsPerQuestion: 45, category: 'mixed', difficulty: 'mixed' };
/** Name of this game's recent-questions memory. */
export const TAHMIN_RECENT = 'tahmin-pokeri';
export const TAHMIN_CONTENT_PATH = 'tahmin-pokeri.json';

export const RANK_POINTS = [1000, 700, 500, 300, 100] as const;
export const FURTHEST_PENALTY = 200;
/** How long the number line stays on screen before the next question. */
export const REVEAL_MS = 15_000;

const clampInt = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

export function parseTahminSettings(raw: unknown): TahminSettings {
  const r = isRecord(raw) ? raw : {};
  const category = isQuestionCategory(r.category) ? r.category : TAHMIN_DEFAULTS.category;
  return {
    questions: clampInt(r.questions, 3, 20, TAHMIN_DEFAULTS.questions),
    secondsPerQuestion: clampInt(r.secondsPerQuestion, 15, 120, TAHMIN_DEFAULTS.secondsPerQuestion),
    category,
    difficulty: parseDifficultySetting(r.difficulty),
  };
}

const isGuessValue = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= MAX_VALUE;

export function parseTahminAction(raw: unknown): TahminAction | null {
  if (isRecord(raw) && raw.type === 'left') return { type: 'left' };
  if (!isRecord(raw) || raw.type !== 'guess' || !isGuessValue(raw.value)) return null;
  if (raw.chip !== 1 && raw.chip !== 2 && raw.chip !== 3) return null;
  return { type: 'guess', value: raw.value, chip: raw.chip };
}

/**
 * Read a number the way people type it in Turkish: "1.500" and "1 500" are fifteen hundred,
 * "2,5" and "2.5" are two and a half, "1.234,5" works too. Null when it is not a positive number.
 */
export function parseNumberInput(input: string): number | null {
  const text = input.trim().replace(/[\s_']/g, '');
  if (text === '' || !/^[\d.,]+$/.test(text)) return null;
  let normalized: string;
  if (text.includes(',')) {
    // A comma is the decimal mark; any dots before it group thousands.
    const parts = text.split(',');
    if (parts.length !== 2) return null;
    const whole = parts[0] ?? '';
    if (whole.includes('.') && !/^\d{1,3}(\.\d{3})+$/.test(whole)) return null;
    normalized = `${whole.replace(/\./g, '')}.${parts[1] ?? ''}`;
  } else if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
    normalized = text.replace(/\./g, '');
  } else {
    if ((text.match(/\./g) ?? []).length > 1) return null;
    normalized = text;
  }
  const value = Number(normalized);
  return isGuessValue(value) ? value : null;
}

/** How far a guess is from the truth, on a log scale: 0 = exact, symmetric for ×2 and ÷2. */
export function logDistance(guess: number, answer: number): number {
  return Math.abs(Math.log(guess) - Math.log(answer));
}

const SAME = 1e-9;

/**
 * Score one question. Guesses are ranked by log distance (ties share a rank) and paid
 * 1000/700/500/300/100 × chip. The furthest guess is the exception: with a 2x or 3x chip it
 * loses 200 × chip instead of being paid. `order` breaks ties in the listing only.
 */
export function scoreRound(answer: number, guesses: Record<PlayerId, Guess>, order: readonly PlayerId[]): TahminResult[] {
  const entries = order
    .flatMap((id, seat) => {
      const guess = guesses[id];
      return guess ? [{ id, guess, seat, distance: logDistance(guess.value, answer) }] : [];
    })
    .sort((a, b) => a.distance - b.distance || a.seat - b.seat);
  const closest = entries[0]?.distance ?? 0;
  const furthest = entries[entries.length - 1]?.distance ?? 0;
  const someoneIsFurthest = entries.length >= 2 && furthest - closest > SAME;

  const results: TahminResult[] = [];
  let rank = 0;
  let previous = -1;
  for (const [i, entry] of entries.entries()) {
    if (i === 0 || entry.distance - previous > SAME) rank = i + 1;
    previous = entry.distance;
    const penalized = someoneIsFurthest && furthest - entry.distance <= SAME && entry.guess.chip >= 2;
    const points = penalized ? -FURTHEST_PENALTY * entry.guess.chip : (RANK_POINTS[rank - 1] ?? 0) * entry.guess.chip;
    results.push({ id: entry.id, value: entry.guess.value, chip: entry.guess.chip, rank, points, penalized });
  }
  return results;
}

function startQuestion(state: TahminState, index: number, now: number): TahminState {
  return {
    ...state,
    index,
    phase: 'guess',
    startedAt: now,
    deadline: now + state.settings.secondsPerQuestion * 1000,
    guesses: {},
    left: [],
    results: [],
  };
}

/**
 * The questions of one game: the chosen category and difficulty first (topped up from the
 * closest others when they run short), recently asked ones last. A mixed-difficulty game is
 * a ramp from easy to hard.
 */
export function pickTahminQuestions(pool: readonly TahminQuestion[], settings: TahminSettings, ctx: GameCtx, recent: ReadonlySet<string> = new Set()): TahminQuestion[] {
  const picked = rankPool(pool, settings, ctx.rng, recent).slice(0, settings.questions);
  if (settings.difficulty !== 'mixed') return picked;
  return picked
    .map((q, i) => ({ q, i }))
    .sort((a, b) => a.q.difficulty - b.q.difficulty || a.i - b.i)
    .map((x) => x.q);
}

export function tahminStart(
  pool: readonly TahminQuestion[],
  players: PlayerId[],
  settings: TahminSettings,
  ctx: GameCtx,
  recent: ReadonlySet<string> = new Set(),
): TahminState {
  const questions = pickTahminQuestions(pool, settings, ctx, recent);
  if (questions.length === 0) throw new Error('tahmin-pokeri: soru yok');
  const base: TahminState = {
    settings,
    players,
    online: players,
    questions,
    index: 0,
    phase: 'guess',
    startedAt: ctx.now,
    deadline: ctx.now,
    guesses: {},
    results: [],
    scores: Object.fromEntries(players.map((id) => [id, 0])),
  };
  return startQuestion(base, 0, ctx.now);
}

export async function tahminInit(ctx: InitCtx<TahminSettings>): Promise<TahminState> {
  const pool = parseTahminContent(await ctx.content.load(TAHMIN_CONTENT_PATH));
  const store = browserStore();
  const state = tahminStart(
    pool,
    ctx.players.map((p) => p.id),
    ctx.settings,
    ctx,
    recentQuestions(store, TAHMIN_RECENT),
  );
  rememberQuestions(store, TAHMIN_RECENT, state.questions.map(questionKey));
  return state;
}

function toReveal(state: TahminState, now: number): TahminState {
  const answer = state.questions[state.index]?.answer ?? 1;
  const results = scoreRound(answer, state.guesses, state.players);
  const scores = { ...state.scores };
  for (const r of results) scores[r.id] = (scores[r.id] ?? 0) + r.points;
  return { ...state, phase: 'reveal', startedAt: now, deadline: now + REVEAL_MS, results, scores };
}

function afterReveal(state: TahminState, now: number): TahminState {
  if (state.index + 1 >= state.questions.length) return { ...state, phase: 'done' };
  return startQuestion(state, state.index + 1, now);
}

/** Everyone who is here has locked a guess. Nobody here = keep the clock running. */
function everyoneHereGuessed(state: TahminState): boolean {
  const here = state.players.filter((id) => state.online.includes(id));
  const left = state.left ?? [];
  return here.length > 0 && here.every((id) => id in state.guesses || left.includes(id));
}

export function tahminReduce(state: TahminState, action: TahminAction & { playerId: PlayerId }, ctx: GameCtx): TahminState {
  const id = action.playerId;
  if (state.phase !== 'guess' || !state.players.includes(id) || id in state.guesses || ctx.now >= state.deadline) return state;
  const left = state.left ?? [];
  if (left.includes(id)) return state;
  const next: TahminState =
    action.type === 'left'
      ? { ...state, left: [...left, id] }
      : { ...state, guesses: { ...state.guesses, [id]: { value: action.value, chip: action.chip } } };
  return everyoneHereGuessed(next) ? toReveal(next, ctx.now) : next;
}

export function tahminTick(state: TahminState, now: number): TahminState {
  if (state.phase === 'done' || now < state.deadline) return state;
  return state.phase === 'guess' ? toReveal(state, now) : afterReveal(state, now);
}

/** Host pressed "turu atla": close the question, or cut the reveal short. */
export function tahminSkip(state: TahminState, ctx: GameCtx): TahminState {
  if (state.phase === 'done') return state;
  return state.phase === 'guess' ? toReveal(state, ctx.now) : afterReveal(state, ctx.now);
}

export function tahminSetOnline(state: TahminState, online: PlayerId[], ctx: GameCtx): TahminState {
  const next = { ...state, online };
  return state.phase === 'guess' && everyoneHereGuessed(next) ? toReveal(next, ctx.now) : next;
}

export function tahminAddPlayer(state: TahminState, player: { id: PlayerId }): TahminState {
  if (state.players.includes(player.id)) return state;
  return {
    ...state,
    players: [...state.players, player.id],
    online: [...state.online, player.id],
    scores: { ...state.scores, [player.id]: 0 },
  };
}

export function tahminPublic(state: TahminState): TahminPublic {
  const question = state.questions[state.index];
  return {
    phase: state.phase,
    index: state.index,
    total: state.questions.length,
    question: question?.question ?? '',
    unit: question?.unit ?? '',
    startedAt: state.startedAt,
    deadline: state.deadline,
    submitted: state.players.filter((id) => id in state.guesses),
    left: state.left ?? [],
    scores: state.scores,
    reveal: state.phase !== 'guess' && question ? { answer: question.answer, source: question.source, results: state.results } : null,
  };
}

export function tahminPrivate(state: TahminState, playerId: PlayerId): TahminPrivate | null {
  if (!state.players.includes(playerId)) return null;
  return { guess: state.guesses[playerId] ?? null, left: (state.left ?? []).includes(playerId) };
}
