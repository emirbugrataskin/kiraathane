import { levenshtein } from '../../lib/levenshtein';
import type { Rng } from '../../lib/rng';
import { isRecord } from '../../lib/storage';
import { cleanLine, matchesAnswer, normalizeTr } from '../../lib/text';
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
import { letterOrder, parsePasaContent, type PasaQuestion } from './content';

/**
 * Pasaparola: everyone sees the same clue at the same time ("K ile başlar: mesaj kuyruğu
 * sistemi") and types the word. Faster is better, wrong guesses cost a little.
 */

export type PasaCategory = 'mixed' | QuestionCategory;

export interface PasaSettings {
  questions: number;
  secondsPerQuestion: number;
  category: PasaCategory;
  difficulty: DifficultySetting;
}

/** `left`: the player left the game (tab, app, window) while the question was open; see `shared/awayGuard`. */
export type PasaAction = { type: 'guess'; text: string } | { type: 'pass' } | { type: 'left' };

export interface PasaSolve {
  /** Milliseconds from the start of the question to the correct answer. */
  ms: number;
  /** Speed points, without the bonus. */
  points: number;
  /** Bonus for being among the first three. */
  bonus: number;
}

export interface PasaFeedback {
  kind: 'wrong' | 'close';
  text: string;
  /** Counter, so the same feedback twice in a row still reads as a new event. */
  n: number;
}

export interface PasaState {
  settings: PasaSettings;
  players: PlayerId[];
  online: PlayerId[];
  questions: PasaQuestion[];
  index: number;
  phase: 'question' | 'reveal' | 'done';
  /** Start and end of the current phase, in game time. */
  startedAt: number;
  deadline: number;
  // --- per question, reset on every new question ---
  /** In the order they solved it. */
  solvedOrder: PlayerId[];
  solved: Record<PlayerId, PasaSolve>;
  passed: PlayerId[];
  /** Left the game while thinking: the question burned for them (they are in `passed` too). Optional for games saved before it existed. */
  left?: PlayerId[];
  /** Normalized wrong guesses, so repeating one is not punished twice. */
  wrong: Record<PlayerId, string[]>;
  feedback: Record<PlayerId, PasaFeedback>;
  // --- whole game ---
  scores: Record<PlayerId, number>;
  correct: Record<PlayerId, number>;
  /** One mark per closed question, per player: how their own ring of letters looks. Optional only because games saved before this field existed may be resumed. */
  marks?: Record<PlayerId, PasaMark[]>;
}

/** right, wrong (tried and missed), passed (or said nothing), away (was not at the table yet), left (left the game to look it up). */
export type PasaMark = 'right' | 'wrong' | 'passed' | 'away' | 'left';

export interface PasaReveal {
  answer: string;
  solved: ({ id: PlayerId } & PasaSolve)[];
  /** Number of penalised wrong guesses per player. */
  wrong: Record<PlayerId, number>;
}

export interface PasaPublic {
  phase: PasaState['phase'];
  index: number;
  total: number;
  /** Letters of the whole round, for the ring on the stage. */
  letters: string[];
  letter: string;
  mode: PasaQuestion['mode'];
  category: PasaQuestion['category'];
  question: string;
  startedAt: number;
  deadline: number;
  solved: PlayerId[];
  passed: PlayerId[];
  /** Left the game while this question was open (also in `passed`). */
  left: PlayerId[];
  scores: Record<PlayerId, number>;
  correct: Record<PlayerId, number>;
  /** Only during the reveal: the answer never travels before that. */
  reveal: PasaReveal | null;
}

export interface PasaPrivate {
  status: 'thinking' | 'solved' | 'passed';
  /** Passed because they left the game while thinking. */
  left: boolean;
  /** Net points from the current question so far. */
  gained: number;
  wrongCount: number;
  feedback: PasaFeedback | null;
  /** This player's result for every question closed so far, in the order of `letters`. */
  marks: PasaMark[];
}

/** A full round is the whole Turkish alphabet. */
export const FULL_ROUND = 29;

export const PASA_DEFAULTS: PasaSettings = { questions: FULL_ROUND, secondsPerQuestion: 20, category: 'mixed', difficulty: 'mixed' };
/** Name of this game's recent-questions memory. */
export const PASA_RECENT = 'pasaparola';
export const PASA_CONTENT_PATH = 'pasaparola.json';

export const WRONG_PENALTY = 50;
export const MAX_POINTS = 1000;
export const MIN_POINTS = 200;
export const FIRST_BONUSES = [100, 50, 25] as const;
/** How long the answer stays on screen before the next question. */
export const REVEAL_MS = 7000;
/** After this many different wrong guesses on one question, further ones are ignored. */
export const MAX_WRONG_PER_QUESTION = 10;
export const MAX_GUESS_LENGTH = 60;

const clampInt = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

export function parsePasaSettings(raw: unknown): PasaSettings {
  const r = isRecord(raw) ? raw : {};
  const category = isQuestionCategory(r.category) ? r.category : PASA_DEFAULTS.category;
  return {
    questions: clampInt(r.questions, 3, FULL_ROUND, PASA_DEFAULTS.questions),
    secondsPerQuestion: clampInt(r.secondsPerQuestion, 8, 60, PASA_DEFAULTS.secondsPerQuestion),
    category,
    difficulty: parseDifficultySetting(r.difficulty),
  };
}

export function parsePasaAction(raw: unknown): PasaAction | null {
  if (!isRecord(raw)) return null;
  if (raw.type === 'pass') return { type: 'pass' };
  if (raw.type === 'left') return { type: 'left' };
  if (raw.type === 'guess' && typeof raw.text === 'string') {
    const text = cleanLine(raw.text, MAX_GUESS_LENGTH);
    return text === '' ? null : { type: 'guess', text };
  }
  return null;
}

/**
 * Pick the questions of one game: one per letter, from A to Z like the TV show. A full round
 * is the whole alphabet; a shorter one is a random handful of letters, still in order.
 *
 * A letter is asked as "starts with" whenever the pool has such a question. "Contains" is
 * kept for the letters no Turkish word starts with (Ğ), so the disc on screen is almost
 * always the first letter of the answer. Letters repeat only when the pool is too small.
 *
 * For each letter the chosen category and difficulty win; a letter they cannot fill borrows
 * from the closest other questions, so a small category still plays the whole alphabet.
 * Questions in `recent` (asked in a recent game on this device) come last.
 */
export function pickQuestions(pool: readonly PasaQuestion[], settings: PasaSettings, rng: Rng, recent: ReadonlySet<string> = new Set()): PasaQuestion[] {
  const shuffled = rankPool(pool, settings, rng, recent);
  const byLetter = new Map<string, PasaQuestion>();
  for (const q of shuffled) {
    const held = byLetter.get(q.letter);
    // The ranking already put the best question of every letter first; "starts" still beats
    // a "contains" question of the same letter whatever its rank.
    if (!held || (held.mode === 'contains' && q.mode === 'starts')) byLetter.set(q.letter, q);
  }
  // The map keeps the ranked order of first sight: a short round gets random letters, and the
  // chosen category's letters before borrowed ones.
  const picked = [...byLetter.values()].slice(0, settings.questions);
  for (const q of shuffled) {
    if (picked.length >= settings.questions) break;
    if (!picked.includes(q)) picked.push(q);
  }
  // Stable sort: equal letters keep their shuffled order.
  return picked
    .map((q, i) => ({ q, i }))
    .sort((a, b) => letterOrder(a.q.letter) - letterOrder(b.q.letter) || a.i - b.i)
    .map((x) => x.q);
}

function startQuestion(state: PasaState, index: number, now: number): PasaState {
  return {
    ...state,
    index,
    phase: 'question',
    startedAt: now,
    deadline: now + state.settings.secondsPerQuestion * 1000,
    solvedOrder: [],
    solved: {},
    passed: [],
    left: [],
    wrong: {},
    feedback: {},
  };
}

export function pasaStart(
  pool: readonly PasaQuestion[],
  players: PlayerId[],
  settings: PasaSettings,
  ctx: GameCtx,
  recent: ReadonlySet<string> = new Set(),
): PasaState {
  const questions = pickQuestions(pool, settings, ctx.rng, recent);
  if (questions.length === 0) throw new Error('pasaparola: soru yok');
  const zero = () => Object.fromEntries(players.map((id) => [id, 0]));
  const base: PasaState = {
    settings,
    players,
    online: players,
    questions,
    index: 0,
    phase: 'question',
    startedAt: ctx.now,
    deadline: ctx.now,
    solvedOrder: [],
    solved: {},
    passed: [],
    wrong: {},
    feedback: {},
    scores: zero(),
    correct: zero(),
    marks: {},
  };
  return startQuestion(base, 0, ctx.now);
}

export async function pasaInit(ctx: InitCtx<PasaSettings>): Promise<PasaState> {
  const pool = parsePasaContent(await ctx.content.load(PASA_CONTENT_PATH));
  const store = browserStore();
  const state = pasaStart(
    pool,
    ctx.players.map((p) => p.id),
    ctx.settings,
    ctx,
    recentQuestions(store, PASA_RECENT),
  );
  rememberQuestions(store, PASA_RECENT, state.questions.map(questionKey));
  return state;
}

function toReveal(state: PasaState, now: number): PasaState {
  const marks: Record<PlayerId, PasaMark[]> = {};
  for (const id of state.players) {
    const before = (state.marks ?? {})[id] ?? [];
    const padded = [...before, ...Array.from({ length: Math.max(0, state.index - before.length) }, (): PasaMark => 'away')];
    const mark: PasaMark = id in state.solved ? 'right' : (state.left ?? []).includes(id) ? 'left' : (state.wrong[id]?.length ?? 0) > 0 ? 'wrong' : 'passed';
    marks[id] = [...padded.slice(0, state.index), mark];
  }
  return { ...state, phase: 'reveal', startedAt: now, deadline: now + REVEAL_MS, marks };
}

function afterReveal(state: PasaState, now: number): PasaState {
  if (state.index + 1 >= state.questions.length) return { ...state, phase: 'done' };
  return startQuestion(state, state.index + 1, now);
}

/** Everyone who is here has either solved it or passed. Nobody here = keep the clock running. */
function everyoneHereDone(state: PasaState): boolean {
  const here = state.players.filter((id) => state.online.includes(id));
  return here.length > 0 && here.every((id) => id in state.solved || state.passed.includes(id));
}

/** Speed points for answering at `now`: 1000 at the start, falling linearly, never below 200. */
export function speedPoints(startedAt: number, deadline: number, now: number): number {
  const total = Math.max(1, deadline - startedAt);
  const ratio = Math.min(1, Math.max(0, (deadline - now) / total));
  return Math.max(MIN_POINTS, Math.round(MAX_POINTS * ratio));
}

/** One typo away from an accepted answer (only for answers long enough for that to mean something). */
function isClose(guess: string, answers: readonly string[]): boolean {
  const g = normalizeTr(guess);
  return answers.some((answer) => {
    const a = normalizeTr(answer);
    return a.length >= 5 && levenshtein(g, a) === 1;
  });
}

export function pasaReduce(state: PasaState, action: PasaAction & { playerId: PlayerId }, ctx: GameCtx): PasaState {
  const id = action.playerId;
  const question = state.questions[state.index];
  if (state.phase !== 'question' || !question || !state.players.includes(id)) return state;
  if (id in state.solved || state.passed.includes(id) || ctx.now >= state.deadline) return state;

  let next: PasaState;
  if (action.type === 'pass') {
    next = { ...state, passed: [...state.passed, id] };
  } else if (action.type === 'left') {
    next = { ...state, passed: [...state.passed, id], left: [...(state.left ?? []), id] };
  } else if (matchesAnswer(action.text, question.answers)) {
    const points = speedPoints(state.startedAt, state.deadline, ctx.now);
    const bonus = FIRST_BONUSES[state.solvedOrder.length] ?? 0;
    next = {
      ...state,
      solvedOrder: [...state.solvedOrder, id],
      solved: { ...state.solved, [id]: { ms: ctx.now - state.startedAt, points, bonus } },
      scores: { ...state.scores, [id]: (state.scores[id] ?? 0) + points + bonus },
      correct: { ...state.correct, [id]: (state.correct[id] ?? 0) + 1 },
    };
  } else {
    const n = (state.feedback[id]?.n ?? 0) + 1;
    if (isClose(action.text, question.answers)) {
      return { ...state, feedback: { ...state.feedback, [id]: { kind: 'close', text: action.text, n } } };
    }
    const key = normalizeTr(action.text);
    const mine = state.wrong[id] ?? [];
    if (key === '') return state;
    const feedback = { ...state.feedback, [id]: { kind: 'wrong' as const, text: action.text, n } };
    // The same wrong word again, or one guess too many: tell the player, but no second penalty.
    if (mine.includes(key) || mine.length >= MAX_WRONG_PER_QUESTION) return { ...state, feedback };
    return {
      ...state,
      wrong: { ...state.wrong, [id]: [...mine, key] },
      feedback,
      scores: { ...state.scores, [id]: (state.scores[id] ?? 0) - WRONG_PENALTY },
    };
  }
  return everyoneHereDone(next) ? toReveal(next, ctx.now) : next;
}

export function pasaTick(state: PasaState, now: number): PasaState {
  if (state.phase === 'done' || now < state.deadline) return state;
  return state.phase === 'question' ? toReveal(state, now) : afterReveal(state, now);
}

/** Host pressed "turu atla": close the question, or cut the reveal short. */
export function pasaSkip(state: PasaState, ctx: GameCtx): PasaState {
  if (state.phase === 'done') return state;
  return state.phase === 'question' ? toReveal(state, ctx.now) : afterReveal(state, ctx.now);
}

export function pasaSetOnline(state: PasaState, online: PlayerId[], ctx: GameCtx): PasaState {
  const next = { ...state, online };
  return state.phase === 'question' && everyoneHereDone(next) ? toReveal(next, ctx.now) : next;
}

export function pasaAddPlayer(state: PasaState, player: { id: PlayerId }): PasaState {
  if (state.players.includes(player.id)) return state;
  return {
    ...state,
    players: [...state.players, player.id],
    online: [...state.online, player.id],
    scores: { ...state.scores, [player.id]: 0 },
    correct: { ...state.correct, [player.id]: 0 },
  };
}

const EMPTY_QUESTION: PasaQuestion = { letter: '', mode: 'starts', category: 'general', difficulty: 1, question: '', answers: [''] };

export function pasaPublic(state: PasaState): PasaPublic {
  const question = state.questions[state.index] ?? EMPTY_QUESTION;
  const showAnswer = state.phase !== 'question';
  return {
    phase: state.phase,
    index: state.index,
    total: state.questions.length,
    letters: state.questions.map((q) => q.letter),
    letter: question.letter,
    mode: question.mode,
    category: question.category,
    question: question.question,
    startedAt: state.startedAt,
    deadline: state.deadline,
    solved: state.solvedOrder,
    passed: state.passed,
    left: state.left ?? [],
    scores: state.scores,
    correct: state.correct,
    reveal: showAnswer
      ? {
          answer: question.answers[0] ?? '',
          solved: state.solvedOrder.flatMap((id) => {
            const solve = state.solved[id];
            return solve ? [{ id, ...solve }] : [];
          }),
          wrong: Object.fromEntries(Object.entries(state.wrong).map(([id, list]) => [id, list.length])),
        }
      : null,
  };
}

export function pasaPrivate(state: PasaState, playerId: PlayerId): PasaPrivate | null {
  if (!state.players.includes(playerId)) return null;
  const solve = state.solved[playerId];
  const wrongCount = state.wrong[playerId]?.length ?? 0;
  return {
    status: solve ? 'solved' : state.passed.includes(playerId) ? 'passed' : 'thinking',
    left: (state.left ?? []).includes(playerId),
    gained: (solve ? solve.points + solve.bonus : 0) - wrongCount * WRONG_PENALTY,
    wrongCount,
    feedback: state.feedback[playerId] ?? null,
    marks: (state.marks ?? {})[playerId] ?? [],
  };
}
