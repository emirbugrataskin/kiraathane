import { levenshtein } from '../../lib/levenshtein';
import { isRecord } from '../../lib/storage';
import { cleanLine, normalizeTr, upperTr } from '../../lib/text';
import { addScores, clampInt, everyoneHere } from '../shared/logic';
import type { GameCtx, InitCtx, PlayerId } from '../types';
import { MAX_ANSWER_LENGTH, parseFibbageContent, type FibbageQuestion } from './content';

/**
 * Yalancı (Fibbage): a true fact with a blank. Everyone writes a lie for the blank, then picks
 * the truth out of everyone's lies. Finding the truth pays, and so does every player you fool.
 */

export type FibbageCategory = 'mixed' | 'tech' | 'general' | 'turkiye';

export interface FibbageSettings {
  rounds: number;
  secondsToWrite: number;
  secondsToVote: number;
  category: FibbageCategory;
}

export type FibbageAction = { type: 'lie'; text: string } | { type: 'vote'; option: string };

export interface FibbageOption {
  id: string;
  /** Uppercased, so handwriting does not give the truth away. */
  text: string;
  truth: boolean;
  /** Who wrote this lie; several when two players had the same idea, none for a ready-made one. */
  authors: PlayerId[];
}

export interface FibbageState {
  settings: FibbageSettings;
  players: PlayerId[];
  online: PlayerId[];
  questions: FibbageQuestion[];
  round: number;
  phase: 'write' | 'vote' | 'reveal' | 'done';
  startedAt: number;
  deadline: number;
  lies: Record<PlayerId, string>;
  /** How many lies of each player were refused this round for being the truth. */
  refused: Record<PlayerId, number>;
  options: FibbageOption[];
  votes: Record<PlayerId, string>;
  /** Option ids in the order the reveal opens them: lies that fooled someone, then the truth. */
  steps: string[];
  step: number;
  roundPoints: Record<PlayerId, number>;
  scores: Record<PlayerId, number>;
}

export interface FibbageRevealStep {
  id: string;
  text: string;
  truth: boolean;
  authors: PlayerId[];
  voters: PlayerId[];
}

export interface FibbagePublic {
  phase: FibbageState['phase'];
  round: number;
  rounds: number;
  prompt: string;
  startedAt: number;
  deadline: number;
  wrote: PlayerId[];
  voted: PlayerId[];
  /** The shuffled list to pick from: no authors, no truth flag. Empty while writing. */
  options: { id: string; text: string }[];
  reveal: {
    /** Only what has been opened so far. */
    steps: FibbageRevealStep[];
    total: number;
    /** Points of this round; null until the truth is open. */
    points: Record<PlayerId, number> | null;
  } | null;
  scores: Record<PlayerId, number>;
}

export interface FibbagePrivate {
  lie: string | null;
  refused: number;
  vote: string | null;
  /** The option that carries this player's own lie: it cannot be picked. */
  own: string | null;
}

export const FIBBAGE_DEFAULTS: FibbageSettings = { rounds: 5, secondsToWrite: 60, secondsToVote: 30, category: 'mixed' };
export const FIBBAGE_CONTENT_PATH = 'fibbage.json';

export const TRUTH_POINTS = 1000;
export const FOOL_POINTS = 500;
/** The list never has fewer options than this, as long as the question has ready-made lies left. */
export const MIN_OPTIONS = 4;
export const STEP_MS = 6000;
export const FINAL_STEP_MS = 10_000;

export function parseFibbageSettings(raw: unknown): FibbageSettings {
  const r = isRecord(raw) ? raw : {};
  const category = r.category === 'tech' || r.category === 'general' || r.category === 'turkiye' || r.category === 'mixed' ? r.category : FIBBAGE_DEFAULTS.category;
  return {
    rounds: clampInt(r.rounds, 1, 10, FIBBAGE_DEFAULTS.rounds),
    secondsToWrite: clampInt(r.secondsToWrite, 20, 180, FIBBAGE_DEFAULTS.secondsToWrite),
    secondsToVote: clampInt(r.secondsToVote, 10, 120, FIBBAGE_DEFAULTS.secondsToVote),
    category,
  };
}

export function parseFibbageAction(raw: unknown): FibbageAction | null {
  if (!isRecord(raw)) return null;
  if (raw.type === 'lie' && typeof raw.text === 'string' && raw.text.length <= 200) {
    const text = cleanLine(raw.text, MAX_ANSWER_LENGTH);
    return normalizeTr(text) === '' ? null : { type: 'lie', text };
  }
  if (raw.type === 'vote' && typeof raw.option === 'string' && raw.option.length <= 8) return { type: 'vote', option: raw.option };
  return null;
}

/** A "lie" that is the truth, or one typo away from it, is sent back to its author. */
export function isTheTruth(text: string, answer: string): boolean {
  const lie = normalizeTr(text);
  const truth = normalizeTr(answer);
  if (lie === truth) return true;
  return truth.length >= 5 && levenshtein(lie, truth) <= 1;
}

function startRound(state: FibbageState, round: number, now: number): FibbageState {
  return {
    ...state,
    round,
    phase: 'write',
    startedAt: now,
    deadline: now + state.settings.secondsToWrite * 1000,
    lies: {},
    refused: {},
    options: [],
    votes: {},
    steps: [],
    step: 0,
    roundPoints: {},
  };
}

export function fibbageStart(pool: readonly FibbageQuestion[], players: PlayerId[], settings: FibbageSettings, ctx: GameCtx): FibbageState {
  const inCategory = settings.category === 'mixed' ? pool : pool.filter((q) => q.category === settings.category);
  const questions = ctx.rng.shuffle(inCategory.length > 0 ? inCategory : pool).slice(0, settings.rounds);
  if (questions.length === 0) throw new Error('fibbage: soru yok');
  const base: FibbageState = {
    settings,
    players,
    online: players,
    questions,
    round: 0,
    phase: 'write',
    startedAt: ctx.now,
    deadline: ctx.now,
    lies: {},
    refused: {},
    options: [],
    votes: {},
    steps: [],
    step: 0,
    roundPoints: {},
    scores: Object.fromEntries(players.map((id) => [id, 0])),
  };
  return startRound(base, 0, ctx.now);
}

export async function fibbageInit(ctx: InitCtx<FibbageSettings>): Promise<FibbageState> {
  const pool = parseFibbageContent(await ctx.content.load(FIBBAGE_CONTENT_PATH));
  return fibbageStart(
    pool,
    ctx.players.map((p) => p.id),
    ctx.settings,
    ctx,
  );
}

/** Truth + everyone's lies (same idea = one option) + ready-made lies up to MIN_OPTIONS, shuffled. */
export function buildOptions(question: FibbageQuestion, lies: Record<PlayerId, string>, order: readonly PlayerId[], ctx: GameCtx): FibbageOption[] {
  const byKey = new Map<string, Omit<FibbageOption, 'id'>>();
  byKey.set(normalizeTr(question.answer), { text: upperTr(question.answer), truth: true, authors: [] });
  for (const id of order) {
    const lie = lies[id];
    if (lie === undefined) continue;
    const key = normalizeTr(lie);
    const same = byKey.get(key);
    // A lie can never share the truth's key: those are refused when they are written.
    if (same && !same.truth) same.authors.push(id);
    else if (!same) byKey.set(key, { text: upperTr(lie), truth: false, authors: [id] });
  }
  for (const decoy of ctx.rng.shuffle(question.alternatives)) {
    if (byKey.size >= MIN_OPTIONS) break;
    const key = normalizeTr(decoy);
    if (!byKey.has(key)) byKey.set(key, { text: upperTr(decoy), truth: false, authors: [] });
  }
  return ctx.rng.shuffle([...byKey.values()]).map((option, i) => ({ ...option, id: `o${i + 1}` }));
}

function toVote(state: FibbageState, ctx: GameCtx): FibbageState {
  const question = state.questions[state.round];
  if (!question) return { ...state, phase: 'done' };
  return {
    ...state,
    phase: 'vote',
    startedAt: ctx.now,
    deadline: ctx.now + state.settings.secondsToVote * 1000,
    options: buildOptions(question, state.lies, state.players, ctx),
  };
}

const votersOf = (state: FibbageState, optionId: string): PlayerId[] => state.players.filter((id) => state.votes[id] === optionId);

function stepDuration(state: Pick<FibbageState, 'steps'>, step: number): number {
  return step >= state.steps.length - 1 ? FINAL_STEP_MS : STEP_MS;
}

function toReveal(state: FibbageState, now: number): FibbageState {
  const points: Record<PlayerId, number> = {};
  const give = (id: PlayerId, n: number) => {
    points[id] = (points[id] ?? 0) + n;
  };
  for (const id of state.players) {
    const option = state.options.find((o) => o.id === state.votes[id]);
    if (!option) continue;
    if (option.truth) give(id, TRUTH_POINTS);
    else for (const author of option.authors) give(author, FOOL_POINTS);
  }
  const fooled = state.options
    .filter((o) => !o.truth)
    .map((o, seat) => ({ id: o.id, seat, votes: votersOf(state, o.id).length }))
    .filter((o) => o.votes > 0)
    .sort((a, b) => a.votes - b.votes || a.seat - b.seat);
  const truth = state.options.find((o) => o.truth);
  const steps = [...fooled.map((o) => o.id), ...(truth ? [truth.id] : [])];
  const next = { ...state, phase: 'reveal' as const, steps, step: 0, roundPoints: points, scores: addScores(state.scores, points), startedAt: now };
  return { ...next, deadline: now + stepDuration(next, 0) };
}

function afterReveal(state: FibbageState, now: number): FibbageState {
  if (state.round + 1 >= state.questions.length) return { ...state, phase: 'done' };
  return startRound(state, state.round + 1, now);
}

function nextStep(state: FibbageState, now: number): FibbageState {
  if (state.step + 1 >= state.steps.length) return afterReveal(state, now);
  const step = state.step + 1;
  return { ...state, step, startedAt: now, deadline: now + stepDuration(state, step) };
}

const everyoneWrote = (state: FibbageState): boolean => everyoneHere(state.players, state.online, (id) => id in state.lies);
const everyoneVoted = (state: FibbageState): boolean => everyoneHere(state.players, state.online, (id) => id in state.votes);

export function fibbageReduce(state: FibbageState, action: FibbageAction & { playerId: PlayerId }, ctx: GameCtx): FibbageState {
  const id = action.playerId;
  if (!state.players.includes(id) || ctx.now >= state.deadline) return state;

  if (action.type === 'lie') {
    if (state.phase !== 'write' || id in state.lies) return state;
    const answer = state.questions[state.round]?.answer ?? '';
    if (isTheTruth(action.text, answer)) return { ...state, refused: { ...state.refused, [id]: (state.refused[id] ?? 0) + 1 } };
    const next = { ...state, lies: { ...state.lies, [id]: action.text } };
    return everyoneWrote(next) ? toVote(next, ctx) : next;
  }

  if (state.phase !== 'vote' || id in state.votes) return state;
  const option = state.options.find((o) => o.id === action.option);
  if (!option || option.authors.includes(id)) return state;
  const next = { ...state, votes: { ...state.votes, [id]: option.id } };
  return everyoneVoted(next) ? toReveal(next, ctx.now) : next;
}

function advance(state: FibbageState, ctx: GameCtx): FibbageState {
  if (state.phase === 'write') return toVote(state, ctx);
  if (state.phase === 'vote') return toReveal(state, ctx.now);
  return state;
}

export function fibbageTick(state: FibbageState, ctx: GameCtx): FibbageState {
  if (state.phase === 'done' || ctx.now < state.deadline) return state;
  return state.phase === 'reveal' ? nextStep(state, ctx.now) : advance(state, ctx);
}

/** Host pressed "turu atla": close the phase; during the reveal, go straight to the next round. */
export function fibbageSkip(state: FibbageState, ctx: GameCtx): FibbageState {
  if (state.phase === 'done') return state;
  return state.phase === 'reveal' ? afterReveal(state, ctx.now) : advance(state, ctx);
}

export function fibbageSetOnline(state: FibbageState, online: PlayerId[], ctx: GameCtx): FibbageState {
  const next = { ...state, online };
  if (state.phase === 'write' && everyoneWrote(next)) return toVote(next, ctx);
  if (state.phase === 'vote' && everyoneVoted(next)) return toReveal(next, ctx.now);
  return next;
}

export function fibbageAddPlayer(state: FibbageState, player: { id: PlayerId }): FibbageState {
  if (state.players.includes(player.id)) return state;
  return {
    ...state,
    players: [...state.players, player.id],
    online: [...state.online, player.id],
    scores: { ...state.scores, [player.id]: 0 },
  };
}

export function fibbagePublic(state: FibbageState): FibbagePublic {
  const question = state.questions[state.round];
  const revealing = state.phase === 'reveal' || state.phase === 'done';
  const opened = state.phase === 'done' ? state.steps.length : state.step + 1;
  const truthOpen = revealing && opened >= state.steps.length;
  const byId = new Map(state.options.map((o) => [o.id, o]));
  return {
    phase: state.phase,
    round: state.round,
    rounds: state.questions.length,
    prompt: question?.prompt ?? '',
    startedAt: state.startedAt,
    deadline: state.deadline,
    wrote: state.players.filter((id) => id in state.lies),
    voted: state.players.filter((id) => id in state.votes),
    options: state.options.map((o) => ({ id: o.id, text: o.text })),
    reveal: revealing
      ? {
          steps: state.steps.slice(0, opened).flatMap((id) => {
            const o = byId.get(id);
            return o ? [{ id: o.id, text: o.text, truth: o.truth, authors: o.authors, voters: votersOf(state, o.id) }] : [];
          }),
          total: state.steps.length,
          points: truthOpen ? state.roundPoints : null,
        }
      : null,
    // The header must not spoil the reveal: this round's points show once the truth is open.
    scores: revealing && !truthOpen ? addScores(state.scores, Object.fromEntries(Object.entries(state.roundPoints).map(([id, p]) => [id, -p]))) : state.scores,
  };
}

export function fibbagePrivate(state: FibbageState, playerId: PlayerId): FibbagePrivate | null {
  if (!state.players.includes(playerId)) return null;
  return {
    lie: state.lies[playerId] ?? null,
    refused: state.refused[playerId] ?? 0,
    vote: state.votes[playerId] ?? null,
    own: state.options.find((o) => o.authors.includes(playerId))?.id ?? null,
  };
}
