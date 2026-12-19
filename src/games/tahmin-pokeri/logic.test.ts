import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import type { ContentLoader } from '../types';
import { parseTahminContent, tahminQuestionProblems, type TahminQuestion } from './content';
import {
  REVEAL_MS,
  logDistance,
  parseNumberInput,
  parseTahminAction,
  parseTahminSettings,
  scoreRound,
  tahminAddPlayer,
  tahminInit,
  tahminPrivate,
  pickTahminQuestions,
  tahminPublic,
  tahminReduce,
  tahminSetOnline,
  tahminSkip,
  tahminStart,
  tahminTick,
  type Chip,
  type TahminSettings,
  type TahminState,
} from './logic';
import { questionKey } from '../shared/questionBank';

const q = (answer: number, extra: Partial<TahminQuestion> = {}): TahminQuestion => ({
  question: `Cevabı ${answer} olan deneme sorusu`,
  answer,
  unit: 'adet',
  source: 'Deneme kaynağı',
  category: 'tech',
  difficulty: 2,
  ...extra,
});

const POOL = [q(100), q(1000, { category: 'general' }), q(64)];
const settings: TahminSettings = { questions: 3, secondsPerQuestion: 45, category: 'mixed', difficulty: 'mixed' };
const ctx = (now: number) => ({ now, rng: createRng(11) });
const start = (ids = ['a', 'b', 'c'], s = settings) => tahminStart(POOL, ids, s, ctx(0));
const guess = (state: TahminState, playerId: string, value: number, chip: Chip, now: number) =>
  tahminReduce(state, { type: 'guess', value, chip, playerId }, ctx(now));
const answer = (state: TahminState) => state.questions[state.index]?.answer ?? 0;
const points = (results: { id: string; points: number }[]) => Object.fromEntries(results.map((r) => [r.id, r.points]));

describe('tahmin pokeri: content and input', () => {
  it('accepts a good question and explains a bad one', () => {
    expect(tahminQuestionProblems(q(27.8))).toEqual([]);
    expect(tahminQuestionProblems(q(0))[0]).toContain('sıfırdan büyük');
    expect(tahminQuestionProblems({ ...q(5), answer: '5' })).not.toEqual([]);
    expect(tahminQuestionProblems({ ...q(5), source: '' })[0]).toContain('source');
    expect(tahminQuestionProblems({ ...q(5), unit: '' })).not.toEqual([]);
    expect(() => parseTahminContent({ questions: [q(5), q(-1)] })).toThrow(/2\. soru/);
    expect(() => parseTahminContent({ questions: [] })).toThrow();
    expect(parseTahminContent({ questions: POOL })).toHaveLength(3);
  });

  it('reads numbers the way they are typed in Turkish', () => {
    expect(parseNumberInput('1500')).toBe(1500);
    expect(parseNumberInput('1.500')).toBe(1500);
    expect(parseNumberInput('1 500 000')).toBe(1_500_000);
    expect(parseNumberInput('1.500.000')).toBe(1_500_000);
    expect(parseNumberInput('2,5')).toBe(2.5);
    expect(parseNumberInput('2.5')).toBe(2.5);
    expect(parseNumberInput('1.234,5')).toBe(1234.5);
    expect(parseNumberInput(' 42 ')).toBe(42);
    expect(parseNumberInput('0,5')).toBe(0.5);
    for (const bad of ['', 'abc', '0', '-5', '1,2,3', '1.2.3', '12.34,5', '1e9', '.', '9999999999999999999']) {
      expect(parseNumberInput(bad), bad).toBeNull();
    }
  });

  it('clamps settings and validates actions', () => {
    expect(parseTahminSettings({ questions: 99, secondsPerQuestion: 1, category: '?' })).toEqual({
      questions: 20,
      secondsPerQuestion: 15,
      category: 'mixed',
      difficulty: 'mixed',
    });
    expect(parseTahminSettings(undefined)).toEqual({ questions: 8, secondsPerQuestion: 45, category: 'mixed', difficulty: 'mixed' });
    expect(parseTahminSettings({ category: 'sanat', difficulty: 'easy' })).toMatchObject({ category: 'sanat', difficulty: 'easy' });
    expect(parseTahminAction({ type: 'guess', value: 12.5, chip: 2 })).toEqual({ type: 'guess', value: 12.5, chip: 2 });
    for (const bad of [
      { type: 'guess', value: 0, chip: 1 },
      { type: 'guess', value: -3, chip: 1 },
      { type: 'guess', value: Number.NaN, chip: 1 },
      { type: 'guess', value: '5', chip: 1 },
      { type: 'guess', value: 5, chip: 4 },
      { type: 'guess', value: 5 },
      { type: 'peek' },
      null,
    ]) {
      expect(parseTahminAction(bad)).toBeNull();
    }
  });
});

describe('tahmin pokeri: scoring', () => {
  it('measures distance on a log scale', () => {
    expect(logDistance(200, 100)).toBeCloseTo(logDistance(50, 100));
    expect(logDistance(2_000_000, 1_000_000)).toBeCloseTo(logDistance(2, 1));
    expect(logDistance(100, 100)).toBe(0);
    // Half is further than "a bit over": 150 beats 50 for an answer of 100.
    expect(logDistance(150, 100)).toBeLessThan(logDistance(50, 100));
  });

  it('pays 1000/700/500/300/100 by rank, times the chip, and nothing below fifth', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const values = [100, 110, 130, 160, 200, 300, 900];
    const guesses = Object.fromEntries(ids.map((id, i) => [id, { value: values[i] ?? 1, chip: 1 as Chip }]));
    const results = scoreRound(100, guesses, ids);
    expect(results.map((r) => r.rank)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(points(results)).toEqual({ a: 1000, b: 700, c: 500, d: 300, e: 100, f: 0, g: 0 });

    const doubled = scoreRound(100, { a: { value: 100, chip: 3 }, b: { value: 120, chip: 2 }, c: { value: 500, chip: 1 } }, ids);
    expect(points(doubled)).toEqual({ a: 3000, b: 1400, c: 500 });
    expect(doubled.every((r) => !r.penalized)).toBe(true);
  });

  it('makes the furthest guess lose 200 × chip when it was bet with 2x or 3x', () => {
    const order = ['a', 'b', 'c'];
    const bold = scoreRound(100, { a: { value: 100, chip: 1 }, b: { value: 120, chip: 1 }, c: { value: 5000, chip: 3 } }, order);
    expect(points(bold)).toEqual({ a: 1000, b: 700, c: -600 });
    expect(bold.find((r) => r.id === 'c')).toMatchObject({ rank: 3, penalized: true });

    const two = scoreRound(100, { a: { value: 90, chip: 2 }, b: { value: 10, chip: 2 } }, order);
    expect(points(two)).toEqual({ a: 2000, b: -400 });
  });

  it('shares ranks between equally close guesses, including a shared last place', () => {
    const order = ['a', 'b', 'c', 'd'];
    const results = scoreRound(
      100,
      { a: { value: 200, chip: 1 }, b: { value: 50, chip: 2 }, c: { value: 400, chip: 2 }, d: { value: 25, chip: 1 } },
      order,
    );
    expect(results.map((r) => [r.id, r.rank])).toEqual([
      ['a', 1],
      ['b', 1],
      ['c', 3],
      ['d', 3],
    ]);
    expect(points(results)).toEqual({ a: 1000, b: 2000, c: -400, d: 500 });
  });

  it('never punishes a lone guesser or a table that agrees', () => {
    expect(points(scoreRound(100, { a: { value: 7, chip: 3 } }, ['a']))).toEqual({ a: 3000 });
    const same = scoreRound(100, { a: { value: 80, chip: 3 }, b: { value: 80, chip: 2 } }, ['a', 'b']);
    expect(points(same)).toEqual({ a: 3000, b: 2000 });
  });
});

describe('tahmin pokeri: flow', () => {
  it('loads content in init and shuffles the questions', async () => {
    const players = ['a', 'b'].map((id) => ({ id, name: id, color: '#fff' }));
    const content: ContentLoader = { load: () => Promise.resolve({ version: 1, questions: POOL }) };
    const state = await tahminInit({ players, settings: { ...settings, questions: 2 }, content, ...ctx(100) });
    expect(state.questions).toHaveLength(2);
    expect(state.deadline).toBe(100 + 45_000);
    const general = tahminStart(POOL, ['a'], { ...settings, category: 'general', questions: 1 }, ctx(0));
    expect(general.questions.map((x) => x.answer)).toEqual([1000]);
    await expect(tahminInit({ players, settings, content: { load: () => Promise.resolve(null) }, ...ctx(0) })).rejects.toThrow();
  });

  it('ramps a mixed game from easy to hard, keeps a chosen level and puts recent questions last', () => {
    const pool = [q(1, { difficulty: 3 }), q(2, { difficulty: 1 }), q(3, { difficulty: 2 }), q(4, { difficulty: 3 }), q(5, { difficulty: 1 })];
    const mixed = pickTahminQuestions(pool, { ...settings, questions: 5 }, ctx(0));
    expect(mixed.map((x) => x.difficulty)).toEqual([1, 1, 2, 3, 3]);
    const hard = pickTahminQuestions(pool, { ...settings, questions: 2, difficulty: 'hard' }, ctx(0));
    expect(hard.map((x) => x.answer).sort()).toEqual([1, 4]);
    // Short of hard questions, the medium one comes before the easy ones.
    const topped = pickTahminQuestions(pool, { ...settings, questions: 3, difficulty: 'hard' }, ctx(0));
    expect(topped.map((x) => x.answer).sort()).toEqual([1, 3, 4]);
    const recent = new Set([pool[1], pool[4]].flatMap((x) => (x ? [questionKey(x)] : [])));
    const fresh = pickTahminQuestions(pool, { ...settings, questions: 3 }, ctx(0), recent);
    expect(fresh.map((x) => x.answer).sort()).toEqual([1, 3, 4]);
  });

  it('plays a full game', () => {
    let s = start();
    const first = answer(s);
    expect(tahminPublic(s)).toMatchObject({ phase: 'guess', index: 0, total: 3, submitted: [], reveal: null });

    s = guess(s, 'a', first, 3, 5000);
    s = guess(s, 'b', first * 2, 1, 6000);
    // Numbers stay secret until the reveal: the public view only says who is in.
    expect(tahminPublic(s).submitted).toEqual(['a', 'b']);
    expect(JSON.stringify(tahminPublic(s))).not.toContain(`"value"`);
    expect(tahminPrivate(s, 'a')).toEqual({ guess: { value: first, chip: 3 }, left: false });
    expect(tahminPrivate(s, 'c')).toEqual({ guess: null, left: false });

    s = guess(s, 'c', first * 10, 2, 7000);
    expect(s.phase).toBe('reveal');
    expect(s.deadline).toBe(7000 + REVEAL_MS);
    expect(s.scores).toEqual({ a: 3000, b: 700, c: -400 });
    const reveal = tahminPublic(s).reveal;
    expect(reveal?.answer).toBe(first);
    expect(reveal?.results.map((r) => r.id)).toEqual(['a', 'b', 'c']);

    expect(tahminTick(s, s.deadline - 1)).toBe(s);
    s = tahminTick(s, s.deadline);
    expect(s).toMatchObject({ phase: 'guess', index: 1, guesses: {}, results: [] });
    expect(tahminPrivate(s, 'a')).toEqual({ guess: null, left: false });

    s = tahminSkip(s, ctx(s.startedAt + 10));
    expect(s.phase).toBe('reveal');
    expect(tahminPublic(s).reveal?.results).toEqual([]);
    s = tahminSkip(s, ctx(s.startedAt + 10));
    s = guess(s, 'b', answer(s), 2, s.startedAt + 10);
    s = tahminSkip(tahminSkip(s, ctx(s.startedAt + 20)), ctx(s.startedAt + 30));
    expect(s.phase).toBe('done');
    expect(s.scores).toEqual({ a: 3000, b: 700 + 2000, c: -400 });
    expect(tahminSkip(s, ctx(1))).toBe(s);
    expect(tahminTick(s, 9_999_999)).toBe(s);
  });

  it('closes the question when time runs out and scores whoever answered', () => {
    let s = start();
    s = guess(s, 'a', answer(s) * 3, 2, 10_000);
    expect(tahminTick(s, 44_999)).toBe(s);
    expect(guess(s, 'b', 5, 1, 45_000)).toBe(s);
    s = tahminTick(s, 45_000);
    expect(s.phase).toBe('reveal');
    // Alone on the line: paid as first, and not "furthest".
    expect(s.scores).toEqual({ a: 2000, b: 0, c: 0 });
    expect(guess(s, 'b', 5, 1, 46_000)).toBe(s);
  });

  it('locks the first guess and ignores strangers', () => {
    let s = start();
    s = guess(s, 'a', 10, 1, 1000);
    expect(guess(s, 'a', 20, 3, 2000)).toBe(s);
    expect(guess(s, 'zz', 20, 3, 2000)).toBe(s);
  });

  it('does not wait for a player who dropped out', () => {
    let s = start();
    s = guess(s, 'a', 10, 1, 1000);
    s = guess(s, 'b', 20, 1, 2000);
    expect(s.phase).toBe('guess');
    s = tahminSetOnline(s, ['a', 'b'], ctx(3000));
    expect(s.phase).toBe('reveal');
    expect(s.results).toHaveLength(2);

    // With the table empty the clock still ends the question.
    s = tahminTick(s, s.deadline);
    s = tahminSetOnline(s, [], ctx(s.startedAt + 1));
    expect(s.phase).toBe('guess');
    s = tahminTick(s, s.deadline);
    expect(s.phase).toBe('reveal');
  });

  it('lets a latecomer join from the current question', () => {
    let s = start(['a', 'b']);
    s = guess(s, 'a', 10, 1, 1000);
    s = tahminAddPlayer(s, { id: 'c' });
    expect(tahminAddPlayer(s, { id: 'c' })).toBe(s);
    s = guess(s, 'b', 10, 1, 2000);
    expect(s.phase).toBe('guess');
    s = guess(s, 'c', 10, 1, 3000);
    expect(s.phase).toBe('reveal');
    expect(s.scores).toEqual({ a: 1000, b: 1000, c: 1000 });
    expect(tahminPrivate(s, 'nobody')).toBeNull();
  });
});

describe('tahmin pokeri: leaving the game to look it up', () => {
  it('burns the question for whoever leaves before guessing, and tells the table', () => {
    let s = start();
    expect(parseTahminAction({ type: 'left' })).toEqual({ type: 'left' });
    s = tahminReduce(s, { type: 'left', playerId: 'c' }, ctx(2000));
    expect(tahminPublic(s).left).toEqual(['c']);
    expect(tahminPrivate(s, 'c')).toEqual({ guess: null, left: true });
    // Coming back with the number does not help.
    expect(guess(s, 'c', answer(s), 3, 3000)).toBe(s);
    s = guess(s, 'a', answer(s), 1, 4000);
    s = guess(s, 'b', answer(s) * 2, 1, 5000);
    // The one who left counts as done, so the question does not wait for them.
    expect(s.phase).toBe('reveal');
    expect(s.results.map((r) => r.id)).toEqual(['a', 'b']);
    expect(tahminPublic(s).left).toEqual(['c']);
  });

  it('ignores leaving after the guess is locked, and starts every question clean', () => {
    let s = start();
    s = guess(s, 'a', answer(s), 1, 1000);
    expect(tahminReduce(s, { type: 'left', playerId: 'a' }, ctx(2000))).toBe(s);
    s = tahminReduce(s, { type: 'left', playerId: 'b' }, ctx(2000));
    s = tahminSkip(s, ctx(3000));
    s = tahminSkip(s, ctx(4000));
    expect(s.phase).toBe('guess');
    expect(tahminPublic(s).left).toEqual([]);
  });
});
