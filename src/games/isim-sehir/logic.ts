import { levenshtein } from '../../lib/levenshtein';
import { isRecord } from '../../lib/storage';
import { cleanLine, normalizeTr } from '../../lib/text';
import { addScores, clampInt, everyoneHere } from '../shared/logic';
import type { GameCtx, InitCtx, PlayerId } from '../types';
import { CATEGORIES, firstLetter, ISIM_SEHIR_CONTENT_PATH, lexiconFor, parseLexicon, PLAYABLE_LETTERS, type Category, type Lexicon } from './content';

/**
 * İsim Şehir: the paper game of every childhood. A letter is drawn, everyone fills İsim, Şehir,
 * Hayvan, Bitki and Ünlü with it, and the first to finish shouts "DUR!".
 *
 * Checking is mixed: the word lists accept the obvious answers on their own, everything else
 * (and any Ünlü the list does not know) goes to the table for a quick vote. Words the table
 * accepts are remembered for the rest of the game and offered for the lists afterwards.
 */

export interface IsimSettings {
  rounds: number;
  secondsPerRound: number;
}

export type Answers = Record<Category, string>;

export type IsimAction =
  | { type: 'fill'; answers: Partial<Answers> }
  /** "DUR!" for the first one (who must have filled every column), "Bitirdim" for the rest. */
  | { type: 'stop' }
  | { type: 'vote'; key: string; ok: boolean };

/**
 * How an answer was judged. `list`: the word list knows it. `voted`/`rejected`: the table voted.
 * `letter`: does not start with the letter. `empty`: left blank.
 */
export type Verdict = 'list' | 'voted' | 'rejected' | 'letter' | 'empty';

export interface Entry {
  text: string;
  verdict: Verdict;
  points: number;
  /** How many players gave this same valid answer (1 = only you). */
  same: number;
  /** The only valid answer in its column: the big bonus. */
  alone: boolean;
}

/** An answer the lists do not know, put to the table. One per distinct word, whoever wrote it. */
export interface Dispute {
  key: string;
  category: Category;
  text: string;
  authors: PlayerId[];
}

export interface DisputeOutcome {
  key: string;
  yes: number;
  no: number;
  accepted: boolean;
}

export interface LearnedWord {
  category: Category;
  text: string;
}

export interface IsimState {
  settings: IsimSettings;
  players: PlayerId[];
  online: PlayerId[];
  /** The letter of every round, drawn at the start. */
  letters: string[];
  /** Words of those letters the system accepts on its own. */
  lexicon: Lexicon;
  round: number;
  phase: 'draw' | 'write' | 'judge' | 'reveal' | 'done';
  startedAt: number;
  deadline: number;
  // --- per round ---
  answers: Record<PlayerId, Answers>;
  /** Who said "DUR!" first, and who has said they are done since. */
  stoppedBy: PlayerId | null;
  finished: PlayerId[];
  disputes: Dispute[];
  votes: Record<string, Record<PlayerId, boolean>>;
  outcomes: DisputeOutcome[];
  results: Record<PlayerId, Record<Category, Entry>>;
  roundPoints: Record<PlayerId, number>;
  /** 0–4: the columns opened so far; 5: the round's totals. */
  revealStep: number;
  // --- whole game ---
  scores: Record<PlayerId, number>;
  /** Accepted by the table: valid for the rest of the game, and a suggestion for the lists. */
  learned: LearnedWord[];
  /** Turned down by the table, so nobody suggests them for the lists. */
  refused: LearnedWord[];
}

export interface IsimPublic {
  phase: IsimState['phase'];
  round: number;
  rounds: number;
  letter: string;
  /** Letters of the rounds played so far and the current one. */
  letters: string[];
  startedAt: number;
  deadline: number;
  stoppedBy: PlayerId | null;
  finished: PlayerId[];
  /** How many columns each player has filled: progress without the words. */
  filled: Record<PlayerId, number>;
  disputes: Dispute[];
  /** Who has voted on what, never how. */
  votedBy: Record<string, PlayerId[]>;
  outcomes: DisputeOutcome[];
  /** Only from the reveal on: nobody sees a word before everyone has stopped writing. */
  results: Record<PlayerId, Record<Category, Entry>> | null;
  roundPoints: Record<PlayerId, number>;
  revealStep: number;
  scores: Record<PlayerId, number>;
  learned: LearnedWord[];
}

export interface IsimPrivate {
  answers: Answers;
  votes: Record<string, boolean>;
}

export const ISIM_DEFAULTS: IsimSettings = { rounds: 5, secondsPerRound: 90 };

/** The bag is shaken and a tile comes out. */
export const DRAW_MS = 3600;
/** After "DUR!" the others get this long to finish their line. */
export const STOP_GRACE_MS = 10_000;
export const REVEAL_STEP_MS = 2800;
export const REVEAL_TOTAL_MS = 6000;
export const MAX_ANSWER_LENGTH = 40;

export const POINTS_ALONE = 20;
export const POINTS_UNIQUE = 10;
export const POINTS_SAME = 5;

/** Voting time grows with the number of words, within limits. */
export function voteMs(disputes: number): number {
  return Math.min(45, Math.max(12, 8 + disputes * 4)) * 1000;
}

export function parseIsimSettings(raw: unknown): IsimSettings {
  const r = isRecord(raw) ? raw : {};
  return {
    rounds: clampInt(r.rounds, 1, 12, ISIM_DEFAULTS.rounds),
    secondsPerRound: clampInt(r.secondsPerRound, 30, 300, ISIM_DEFAULTS.secondsPerRound),
  };
}

export function parseIsimAction(raw: unknown): IsimAction | null {
  if (!isRecord(raw)) return null;
  if (raw.type === 'stop') return { type: 'stop' };
  if (raw.type === 'vote' && typeof raw.key === 'string' && raw.key.length <= 80 && typeof raw.ok === 'boolean') {
    return { type: 'vote', key: raw.key, ok: raw.ok };
  }
  if (raw.type === 'fill' && isRecord(raw.answers)) {
    const answers: Partial<Answers> = {};
    for (const c of CATEGORIES) {
      const v = raw.answers[c];
      if (typeof v === 'string') answers[c] = cleanLine(v, MAX_ANSWER_LENGTH);
    }
    return { type: 'fill', answers };
  }
  return null;
}

export const emptyAnswers = (): Answers => ({ isim: '', sehir: '', hayvan: '', bitki: '', unlu: '' });

/** Does the answer start with the letter as typed? Folded so "Izmir" counts for İ while you type. */
export function looksRight(text: string, letter: string): boolean {
  const first = firstLetter(text);
  return first !== '' && (first === letter || normalizeTr(first) === normalizeTr(letter));
}

/** Every column filled, each starting (roughly) with the letter: the right to say "DUR!". */
export function canStop(answers: Answers, letter: string): boolean {
  return CATEGORIES.every((c) => looksRight(answers[c], letter));
}

/**
 * The list entry an answer stands for, if any: the same word after Turkish folding, or one typo
 * away for words of five letters or more. Only entries that start with the round's letter count,
 * so "Corum" is not "Çorum" in a C round, while "izmir" is still "İzmir" in an İ round.
 */
export function findInList(text: string, letter: string, list: readonly string[]): string | null {
  const key = normalizeTr(text);
  if (key === '') return null;
  let close: string | null = null;
  for (const word of list) {
    if (firstLetter(word) !== letter) continue;
    const w = normalizeTr(word);
    if (w === key) return word;
    if (close === null && w.length >= 5 && key.length >= 5 && levenshtein(w, key) === 1) close = word;
  }
  return close;
}

export function drawLetters(count: number, rng: GameCtx['rng']): string[] {
  const all = rng.shuffle(Array.from(PLAYABLE_LETTERS));
  const out: string[] = [];
  while (out.length < count) out.push(...all.slice(0, count - out.length));
  return out;
}

function startRound(state: IsimState, round: number, now: number): IsimState {
  return {
    ...state,
    round,
    phase: 'draw',
    startedAt: now,
    deadline: now + DRAW_MS,
    answers: Object.fromEntries(state.players.map((id) => [id, emptyAnswers()])),
    stoppedBy: null,
    finished: [],
    disputes: [],
    votes: {},
    outcomes: [],
    results: {},
    roundPoints: {},
    revealStep: 0,
  };
}

export function isimStart(lexicon: Lexicon, players: PlayerId[], settings: IsimSettings, ctx: GameCtx): IsimState {
  const letters = drawLetters(settings.rounds, ctx.rng);
  const base: IsimState = {
    settings,
    players,
    online: players,
    letters,
    lexicon: lexiconFor(lexicon, letters),
    round: 0,
    phase: 'draw',
    startedAt: ctx.now,
    deadline: ctx.now,
    answers: {},
    stoppedBy: null,
    finished: [],
    disputes: [],
    votes: {},
    outcomes: [],
    results: {},
    roundPoints: {},
    revealStep: 0,
    scores: Object.fromEntries(players.map((id) => [id, 0])),
    learned: [],
    refused: [],
  };
  return startRound(base, 0, ctx.now);
}

export async function isimInit(ctx: InitCtx<IsimSettings>): Promise<IsimState> {
  const lexicon = parseLexicon(await ctx.content.load(ISIM_SEHIR_CONTENT_PATH));
  return isimStart(
    lexicon,
    ctx.players.map((p) => p.id),
    ctx.settings,
    ctx,
  );
}

const letterOf = (state: IsimState): string => state.letters[state.round] ?? '';

/** The key under which equal answers meet: the list's word when it knows it, else the folded text. */
function answerKey(state: IsimState, category: Category, text: string): { key: string; known: boolean } {
  const letter = letterOf(state);
  const learned = state.learned.find((w) => w.category === category && firstLetter(w.text) === letter && normalizeTr(w.text) === normalizeTr(text));
  if (learned) return { key: normalizeTr(learned.text), known: true };
  const word = findInList(text, letter, state.lexicon[category]);
  return word ? { key: normalizeTr(word), known: true } : { key: normalizeTr(text), known: false };
}

const disputeKey = (category: Category, key: string): string => `${category}:${key}`;

/** Writing is over: sort the answers into accepted, wrong, and the ones the table must judge. */
function toJudge(state: IsimState, now: number): IsimState {
  const letter = letterOf(state);
  const disputes: Dispute[] = [];
  for (const id of state.players) {
    const answers = state.answers[id] ?? emptyAnswers();
    for (const category of CATEGORIES) {
      const text = answers[category];
      if (text === '') continue;
      const { key, known } = answerKey(state, category, text);
      if (known) continue;
      if (firstLetter(text) !== letter) continue;
      const k = disputeKey(category, key);
      const held = disputes.find((d) => d.key === k);
      if (held) held.authors.push(id);
      else disputes.push({ key: k, category, text, authors: [id] });
    }
  }
  // Column by column, as the reveal will go.
  disputes.sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category));
  const next: IsimState = { ...state, disputes, votes: {}, outcomes: [] };
  if (disputes.length === 0) return toReveal(next, now);
  return { ...next, phase: 'judge', startedAt: now, deadline: now + voteMs(disputes.length) };
}

/** Who may vote on a word: everyone at the table but the people who wrote it. */
const mayVote = (d: Dispute, id: PlayerId): boolean => !d.authors.includes(id);

function allVoted(state: IsimState): boolean {
  return state.disputes.every((d) => {
    const cast = state.votes[d.key] ?? {};
    const voters = state.players.filter((id) => state.online.includes(id) && mayVote(d, id));
    return voters.length === 0 || everyoneHere(state.players, state.online, (id) => id in cast, (id) => mayVote(d, id));
  });
}

/**
 * The table's verdict on one word. A majority of yes wins, and so does a tie with at least one
 * yes: the benefit of the doubt. Nobody voting turns it down, unless nobody could vote at all
 * (a table of one), when the word stands.
 */
export function outcome(d: Dispute, votes: Record<PlayerId, boolean>, players: readonly PlayerId[]): DisputeOutcome {
  const cast = Object.entries(votes).filter(([id]) => mayVote(d, id));
  const yes = cast.filter(([, ok]) => ok).length;
  const no = cast.length - yes;
  const couldVote = players.some((id) => mayVote(d, id));
  const accepted = cast.length === 0 ? !couldVote : yes >= no && yes > 0;
  return { key: d.key, yes, no, accepted };
}

function closeVote(state: IsimState, now: number): IsimState {
  const outcomes = state.disputes.map((d) => outcome(d, state.votes[d.key] ?? {}, state.players));
  const learned = [...state.learned];
  const refused = [...state.refused];
  for (const d of state.disputes) {
    const o = outcomes.find((x) => x.key === d.key);
    (o?.accepted ? learned : refused).push({ category: d.category, text: d.text });
  }
  // Score first: this round's words count as voted, not as already known.
  return { ...toReveal({ ...state, outcomes }, now), learned, refused };
}

/** Score the round: 20 for the only valid answer in a column, 10 for your own, 5 when shared. */
export function scoreRound(state: IsimState): { results: Record<PlayerId, Record<Category, Entry>>; points: Record<PlayerId, number> } {
  const letter = letterOf(state);
  const accepted = new Map(state.outcomes.map((o) => [o.key, o.accepted]));
  const judged: Record<PlayerId, Record<Category, { text: string; verdict: Verdict; key: string }>> = {};
  for (const id of state.players) {
    const answers = state.answers[id] ?? emptyAnswers();
    const row = {} as Record<Category, { text: string; verdict: Verdict; key: string }>;
    for (const category of CATEGORIES) {
      const text = answers[category];
      if (text === '') {
        row[category] = { text, verdict: 'empty', key: '' };
        continue;
      }
      const { key, known } = answerKey(state, category, text);
      // A known word may have been typed without the dots ("Izmir"); the list's word decides the letter.
      if (!known && firstLetter(text) !== letter) {
        row[category] = { text, verdict: 'letter', key };
        continue;
      }
      if (known) row[category] = { text, verdict: 'list', key };
      else row[category] = { text, verdict: accepted.get(disputeKey(category, key)) ? 'voted' : 'rejected', key };
    }
    judged[id] = row;
  }

  const results: Record<PlayerId, Record<Category, Entry>> = {};
  const points: Record<PlayerId, number> = {};
  for (const id of state.players) points[id] = 0;
  for (const category of CATEGORIES) {
    const valid = state.players.filter((id) => {
      const v = judged[id]?.[category].verdict;
      return v === 'list' || v === 'voted';
    });
    const count = new Map<string, number>();
    for (const id of valid) {
      const key = judged[id]?.[category].key ?? '';
      count.set(key, (count.get(key) ?? 0) + 1);
    }
    for (const id of state.players) {
      const j = judged[id]?.[category] ?? { text: '', verdict: 'empty' as const, key: '' };
      const ok = valid.includes(id);
      const same = ok ? (count.get(j.key) ?? 1) : 0;
      const alone = ok && valid.length === 1;
      const p = !ok ? 0 : alone ? POINTS_ALONE : same > 1 ? POINTS_SAME : POINTS_UNIQUE;
      results[id] = { ...(results[id] ?? ({} as Record<Category, Entry>)), [category]: { text: j.text, verdict: j.verdict, points: p, same, alone } };
      points[id] = (points[id] ?? 0) + p;
    }
  }
  return { results, points };
}

function toReveal(state: IsimState, now: number): IsimState {
  const { results, points } = scoreRound(state);
  return {
    ...state,
    phase: 'reveal',
    startedAt: now,
    deadline: now + REVEAL_STEP_MS,
    revealStep: 0,
    results,
    roundPoints: points,
    scores: addScores(state.scores, points),
  };
}

function nextRevealStep(state: IsimState, now: number): IsimState {
  if (state.revealStep >= CATEGORIES.length) {
    return state.round + 1 >= state.letters.length ? { ...state, phase: 'done' } : startRound(state, state.round + 1, now);
  }
  const step = state.revealStep + 1;
  return { ...state, revealStep: step, startedAt: now, deadline: now + (step >= CATEGORIES.length ? REVEAL_TOTAL_MS : REVEAL_STEP_MS) };
}

function toWrite(state: IsimState, now: number): IsimState {
  return { ...state, phase: 'write', startedAt: now, deadline: now + state.settings.secondsPerRound * 1000 };
}

/** Everyone still here has said they are done. */
function everyoneFinished(state: IsimState): boolean {
  return everyoneHere(state.players, state.online, (id) => state.finished.includes(id));
}

export function isimReduce(state: IsimState, action: IsimAction & { playerId: PlayerId }, ctx: GameCtx): IsimState {
  const id = action.playerId;
  if (!state.players.includes(id)) return state;

  if (action.type === 'vote') {
    if (state.phase !== 'judge' || ctx.now >= state.deadline) return state;
    const d = state.disputes.find((x) => x.key === action.key);
    if (!d || !mayVote(d, id)) return state;
    if (state.votes[d.key]?.[id] === action.ok) return state;
    const next = { ...state, votes: { ...state.votes, [d.key]: { ...state.votes[d.key], [id]: action.ok } } };
    return allVoted(next) ? closeVote(next, ctx.now) : next;
  }

  if (state.phase !== 'write' || ctx.now >= state.deadline || state.finished.includes(id)) return state;
  const mine = state.answers[id] ?? emptyAnswers();

  if (action.type === 'fill') {
    const merged = { ...mine, ...action.answers };
    if (CATEGORIES.every((c) => merged[c] === mine[c])) return state;
    return { ...state, answers: { ...state.answers, [id]: merged } };
  }

  // stop
  if (state.stoppedBy === null) {
    if (!canStop(mine, letterOf(state))) return state;
    const next = { ...state, stoppedBy: id, finished: [id], deadline: Math.min(state.deadline, ctx.now + STOP_GRACE_MS) };
    return everyoneFinished(next) ? toJudge(next, ctx.now) : next;
  }
  const next = { ...state, finished: [...state.finished, id] };
  return everyoneFinished(next) ? toJudge(next, ctx.now) : next;
}

export function isimTick(state: IsimState, now: number): IsimState {
  if (state.phase === 'done' || now < state.deadline) return state;
  switch (state.phase) {
    case 'draw':
      return toWrite(state, now);
    case 'write':
      return toJudge(state, now);
    case 'judge':
      return closeVote(state, now);
    case 'reveal':
      return nextRevealStep(state, now);
  }
}

/** Host pressed "turu atla": move on from wherever we are; the reveal jumps to the totals. */
export function isimSkip(state: IsimState, ctx: GameCtx): IsimState {
  switch (state.phase) {
    case 'done':
      return state;
    case 'draw':
      return toWrite(state, ctx.now);
    case 'write':
      return toJudge(state, ctx.now);
    case 'judge':
      return closeVote(state, ctx.now);
    case 'reveal':
      return state.revealStep < CATEGORIES.length
        ? { ...state, revealStep: CATEGORIES.length, startedAt: ctx.now, deadline: ctx.now + REVEAL_TOTAL_MS }
        : nextRevealStep(state, ctx.now);
  }
}

export function isimSetOnline(state: IsimState, online: PlayerId[], ctx: GameCtx): IsimState {
  const next = { ...state, online };
  if (state.phase === 'write' && state.stoppedBy !== null && everyoneFinished(next)) return toJudge(next, ctx.now);
  if (state.phase === 'judge' && allVoted(next)) return closeVote(next, ctx.now);
  return next;
}

export function isimAddPlayer(state: IsimState, player: { id: PlayerId }): IsimState {
  if (state.players.includes(player.id)) return state;
  return {
    ...state,
    players: [...state.players, player.id],
    online: [...state.online, player.id],
    answers: { ...state.answers, [player.id]: emptyAnswers() },
    scores: { ...state.scores, [player.id]: 0 },
  };
}

export function isimPublic(state: IsimState): IsimPublic {
  const showResults = state.phase === 'reveal' || state.phase === 'done';
  return {
    phase: state.phase,
    round: state.round,
    rounds: state.letters.length,
    letter: letterOf(state),
    letters: state.letters.slice(0, state.round + 1),
    startedAt: state.startedAt,
    deadline: state.deadline,
    stoppedBy: state.stoppedBy,
    finished: state.finished,
    filled: Object.fromEntries(state.players.map((id) => [id, CATEGORIES.filter((c) => (state.answers[id]?.[c] ?? '') !== '').length])),
    disputes: state.phase === 'write' || state.phase === 'draw' ? [] : state.disputes,
    votedBy: Object.fromEntries(state.disputes.map((d) => [d.key, Object.keys(state.votes[d.key] ?? {})])),
    outcomes: state.outcomes,
    results: showResults ? state.results : null,
    roundPoints: showResults ? state.roundPoints : {},
    revealStep: state.revealStep,
    scores: state.scores,
    learned: state.learned,
  };
}

export function isimPrivate(state: IsimState, playerId: PlayerId): IsimPrivate | null {
  if (!state.players.includes(playerId)) return null;
  const votes: Record<string, boolean> = {};
  for (const [key, cast] of Object.entries(state.votes)) {
    const v = cast[playerId];
    if (v !== undefined) votes[key] = v;
  }
  return { answers: state.answers[playerId] ?? emptyAnswers(), votes };
}
