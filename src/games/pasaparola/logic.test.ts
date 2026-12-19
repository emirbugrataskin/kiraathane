import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import type { ContentLoader } from '../types';
import { parsePasaContent, pasaQuestionProblems, type PasaQuestion } from './content';
import {
  FULL_ROUND,
  REVEAL_MS,
  parsePasaAction,
  parsePasaSettings,
  pasaAddPlayer,
  pasaInit,
  pasaPrivate,
  pasaPublic,
  pasaReduce,
  pasaSetOnline,
  pasaSkip,
  pasaStart,
  pasaTick,
  pickQuestions,
  speedPoints,
  type PasaSettings,
  type PasaState,
} from './logic';

const q = (letter: string, answer: string, extra: Partial<PasaQuestion> = {}): PasaQuestion => ({
  letter,
  mode: 'starts',
  category: 'tech',
  difficulty: 1,
  question: `${letter} ile başlayan deneme sorusu`,
  answers: [answer],
  ...extra,
});

const POOL: PasaQuestion[] = [
  q('K', 'Kafka', { answers: ['Kafka', 'Apache Kafka'] }),
  q('İ', 'İstanbul', { category: 'general' }),
  q('A', 'Ankara', { category: 'general' }),
];

const settings: PasaSettings = { questions: 3, secondsPerQuestion: 20, category: 'mixed', difficulty: 'mixed' };
const ctx = (now: number) => ({ now, rng: createRng(7) });
const start = (ids = ['a', 'b', 'c'], s = settings) => pasaStart(POOL, ids, s, ctx(0));
const guess = (state: PasaState, playerId: string, text: string, now: number) => pasaReduce(state, { type: 'guess', text, playerId }, ctx(now));
const pass = (state: PasaState, playerId: string, now: number) => pasaReduce(state, { type: 'pass', playerId }, ctx(now));
/** The accepted answer of the current question. */
const answer = (state: PasaState) => state.questions[state.index]?.answers[0] ?? '';

describe('pasaparola: content', () => {
  it('accepts a good question and explains a bad one', () => {
    expect(pasaQuestionProblems(q('K', 'Kafka'))).toEqual([]);
    expect(pasaQuestionProblems(q('K', 'Redis'))[0]).toContain('K harfiyle başlamıyor');
    expect(pasaQuestionProblems(q('Ğ', 'Dağ', { mode: 'contains' }))).toEqual([]);
    expect(pasaQuestionProblems(q('I', 'ırmak'))).toEqual([]);
    expect(pasaQuestionProblems(q('İ', 'ırmak'))).not.toEqual([]);
    expect(pasaQuestionProblems(q('K', 'Kafka', { answers: ['Kafka', 'kafka'] }))[0]).toContain('iki kez');
    expect(pasaQuestionProblems({ letter: 'KA', mode: 'x', category: 'y', question: '', answers: [] }).length).toBeGreaterThanOrEqual(4);
    expect(() => parsePasaContent({ questions: [q('K', 'Redis')] })).toThrow(/1\. soru/);
    expect(() => parsePasaContent({})).toThrow();
  });
});

describe('pasaparola: setup', () => {
  it('picks different letters and orders them from A to Z in the Turkish alphabet', () => {
    const state = start();
    expect(state.questions.map((x) => x.letter)).toEqual(['A', 'İ', 'K']);
    expect(pasaPublic(state).letters).toEqual(['A', 'İ', 'K']);
  });

  it('prefers the category, borrows only for letters it cannot fill, and never asks for more questions than exist', () => {
    const general = pickQuestions(POOL, { ...settings, category: 'general', questions: 2 }, createRng(1));
    expect(general.map((x) => x.letter)).toEqual(['A', 'İ']);
    // A letter the category has no question for is borrowed from another category.
    const borrowed = pickQuestions(POOL, { ...settings, category: 'general' }, createRng(1));
    expect(borrowed.map((x) => x.letter)).toEqual(['A', 'İ', 'K']);
    const few = pickQuestions(POOL, { ...settings, questions: 2 }, createRng(1));
    expect(few).toHaveLength(2);
    // Repeated letters are used only when the distinct ones run out.
    const pool = [q('A', 'Ada'), q('A', 'Arı'), q('B', 'Bal')];
    expect(pickQuestions(pool, { ...settings, questions: 2 }, createRng(3)).map((x) => x.letter)).toEqual(['A', 'B']);
    expect(pickQuestions(pool, { ...settings, questions: 3 }, createRng(3)).map((x) => x.letter)).toEqual(['A', 'A', 'B']);
  });

  it('plays the whole alphabet in order, one question per letter', () => {
    const alphabet = Array.from('ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ');
    const pool = alphabet.flatMap((letter) => [
      q(letter, `${letter}bir`, letter === 'Ğ' ? { mode: 'contains', answers: ['Dağ'] } : {}),
      q(letter, `${letter}iki`, letter === 'Ğ' ? { mode: 'contains', answers: ['Yağmur'] } : {}),
    ]);
    for (const seed of [1, 2, 3]) {
      const round = pickQuestions(pool, { ...settings, questions: FULL_ROUND }, createRng(seed));
      expect(round.map((x) => x.letter)).toEqual(alphabet);
    }
    // A short round is a random handful of letters, still from A to Z and never twice the same.
    const short = pickQuestions(pool, { ...settings, questions: 10 }, createRng(5)).map((x) => x.letter);
    expect(short).toHaveLength(10);
    expect(new Set(short).size).toBe(10);
    expect([...short].sort((a, b) => alphabet.indexOf(a) - alphabet.indexOf(b))).toEqual(short);
    expect(pickQuestions(pool, { ...settings, questions: 10 }, createRng(6)).map((x) => x.letter)).not.toEqual(short);
  });

  it('asks "contains" only for letters that have no "starts with" question', () => {
    const pool = [
      q('C', 'Pencere', { mode: 'contains' }),
      q('C', 'Ceviz'),
      q('C', 'Gece', { mode: 'contains' }),
      q('Ğ', 'Dağ', { mode: 'contains' }),
      q('P', 'Pencere'),
    ];
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const round = pickQuestions(pool, { ...settings, questions: 3 }, createRng(seed));
      expect(round.map((x) => [x.letter, x.mode, x.answers[0]])).toEqual([
        ['C', 'starts', 'Ceviz'],
        ['Ğ', 'contains', 'Dağ'],
        ['P', 'starts', 'Pencere'],
      ]);
    }
  });

  it('keeps a ring of marks for every player: right, wrong, passed', () => {
    let s = start(['a', 'b', 'c']);
    s = guess(s, 'a', answer(s), 1000);
    s = guess(s, 'b', 'yanlış bir şey', 1200);
    s = pass(s, 'c', 1500);
    s = pasaTick(s, s.deadline);
    expect(s.phase).toBe('reveal');
    expect(pasaPrivate(s, 'a')?.marks).toEqual(['right']);
    expect(pasaPrivate(s, 'b')?.marks).toEqual(['wrong']);
    expect(pasaPrivate(s, 'c')?.marks).toEqual(['passed']);
    // Someone who sits down later starts with the letters they missed marked as such.
    s = pasaTick(s, s.deadline);
    s = pasaAddPlayer(s, { id: 'd' });
    s = guess(s, 'd', answer(s), s.startedAt + 500);
    s = pasaSkip(s, { now: s.startedAt + 900, rng: createRng(1) });
    expect(pasaPrivate(s, 'd')?.marks).toEqual(['away', 'right']);
    expect(pasaPrivate(s, 'a')?.marks).toEqual(['right', 'passed']);
  });

  it('loads and validates content in init', async () => {
    const players = ['a', 'b'].map((id) => ({ id, name: id, color: '#fff' }));
    const good: ContentLoader = { load: () => Promise.resolve({ version: 1, questions: POOL }) };
    const state = await pasaInit({ players, settings, content: good, ...ctx(500) });
    expect(state.questions).toHaveLength(3);
    expect(state.deadline).toBe(500 + 20_000);
    const bad: ContentLoader = { load: () => Promise.resolve({ questions: [] }) };
    await expect(pasaInit({ players, settings, content: bad, ...ctx(0) })).rejects.toThrow();
  });

  it('clamps settings and validates actions', () => {
    expect(parsePasaSettings({ questions: 999, secondsPerQuestion: 1, category: 'x', difficulty: 'x' })).toEqual({
      questions: 29,
      secondsPerQuestion: 8,
      category: 'mixed',
      difficulty: 'mixed',
    });
    expect(parsePasaSettings(null)).toEqual({ questions: 29, secondsPerQuestion: 20, category: 'mixed', difficulty: 'mixed' });
    expect(parsePasaSettings({ category: 'spor', difficulty: 'hard' })).toMatchObject({ category: 'spor', difficulty: 'hard' });
    expect(parsePasaAction({ type: 'guess', text: '  kafka  ' })).toEqual({ type: 'guess', text: 'kafka' });
    expect(parsePasaAction({ type: 'guess', text: '   ' })).toBeNull();
    expect(parsePasaAction({ type: 'guess', text: 5 })).toBeNull();
    expect(parsePasaAction({ type: 'pass' })).toEqual({ type: 'pass' });
    expect(parsePasaAction({ type: 'cheat' })).toBeNull();
    expect(parsePasaAction({ type: 'guess', text: 'x'.repeat(500) })?.type).toBe('guess');
  });
});

describe('pasaparola: scoring', () => {
  it('pays 1000 × remaining time, never less than 200', () => {
    expect(speedPoints(0, 20_000, 0)).toBe(1000);
    expect(speedPoints(0, 20_000, 5_000)).toBe(750);
    expect(speedPoints(0, 20_000, 17_000)).toBe(200);
    expect(speedPoints(0, 20_000, 19_999)).toBe(200);
  });

  it('gives the first three +100/+50/+25', () => {
    let s = start(['a', 'b', 'c', 'd']);
    for (const id of ['a', 'b', 'c', 'd']) s = guess(s, id, 'ANKARA', 10_000);
    expect(s.phase).toBe('reveal');
    expect(s.scores).toEqual({ a: 600, b: 550, c: 525, d: 500 });
    expect(pasaPublic(s).reveal?.solved.map((x) => [x.id, x.bonus])).toEqual([
      ['a', 100],
      ['b', 50],
      ['c', 25],
      ['d', 0],
    ]);
  });

  it('takes 50 for a wrong guess, once per different word, and forgives a typo', () => {
    let s = start();
    s = guess(s, 'a', 'Adana', 1000);
    expect(s.scores.a).toBe(-50);
    expect(pasaPrivate(s, 'a')).toMatchObject({ status: 'thinking', wrongCount: 1, gained: -50, feedback: { kind: 'wrong', text: 'Adana', n: 1 } });

    s = guess(s, 'a', 'ADANA', 2000);
    expect(s.scores.a).toBe(-50);
    expect(pasaPrivate(s, 'a')?.feedback?.n).toBe(2);

    s = guess(s, 'a', 'Ankra', 3000);
    expect(s.scores.a).toBe(-50);
    expect(pasaPrivate(s, 'a')?.feedback).toMatchObject({ kind: 'close', text: 'Ankra' });

    s = guess(s, 'a', 'ankara', 4000);
    expect(s.scores.a).toBe(-50 + 800 + 100);
    expect(pasaPrivate(s, 'a')).toMatchObject({ status: 'solved', gained: 850 });
    // Other players learn that "a" solved it, but not the answer or the wrong guesses.
    const pub = pasaPublic(s);
    expect(pub.solved).toEqual(['a']);
    expect(pub.reveal).toBeNull();
    expect(JSON.stringify(pub)).not.toContain('Ankara');
  });

  it('stops punishing after ten different wrong guesses on one question', () => {
    let s = start();
    for (let i = 0; i < 15; i++) s = guess(s, 'a', `yanlış${i}`, 1000 + i);
    expect(s.scores.a).toBe(-500);
  });

  it('accepts Turkish spelling variants and alternative answers', () => {
    let s = start();
    s = pasaSkip(pasaSkip(s, ctx(1000)), ctx(2000));
    expect(answer(s)).toBe('İstanbul');
    s = guess(s, 'a', 'istanbul', 2000);
    s = guess(s, 'b', 'ISTANBUL', 2000);
    s = guess(s, 'c', '  İstanbul. ', 2000);
    expect(s.phase).toBe('reveal');
    s = pasaTick(s, s.deadline);
    expect(answer(s)).toBe('Kafka');
    s = guess(s, 'a', 'apache kafka', s.startedAt);
    expect(s.solved.a).toBeDefined();
  });
});

describe('pasaparola: flow', () => {
  it('plays a full game', () => {
    let s = start();
    expect(pasaPublic(s)).toMatchObject({ phase: 'question', index: 0, total: 3, letter: 'A', mode: 'starts' });

    // Question 1: a solves, b passes, c solves → reveal as soon as everyone is done.
    s = guess(s, 'a', 'Ankara', 2000);
    s = pass(s, 'b', 3000);
    expect(s.phase).toBe('question');
    s = guess(s, 'c', 'Ankara', 4000);
    expect(s.phase).toBe('reveal');
    expect(s.deadline).toBe(4000 + REVEAL_MS);
    expect(pasaPublic(s).reveal).toMatchObject({ answer: 'Ankara' });
    expect(pasaPrivate(s, 'b')).toMatchObject({ status: 'passed', gained: 0 });

    // The reveal ends on its own.
    expect(pasaTick(s, s.deadline - 1)).toBe(s);
    s = pasaTick(s, s.deadline);
    expect(s).toMatchObject({ phase: 'question', index: 1 });
    expect(s.solvedOrder).toEqual([]);
    expect(pasaPrivate(s, 'a')).toMatchObject({ status: 'thinking', gained: 0, feedback: null });

    // Question 2 and 3: skipped by the host.
    s = pasaSkip(s, ctx(s.startedAt + 1000));
    expect(s.phase).toBe('reveal');
    s = pasaSkip(s, ctx(s.startedAt + 1000));
    expect(s).toMatchObject({ phase: 'question', index: 2 });
    s = pasaSkip(pasaSkip(s, ctx(s.startedAt + 1)), ctx(s.startedAt + 2));
    expect(s.phase).toBe('done');
    expect(s.scores).toEqual({ a: 900 + 100, b: 0, c: 800 + 50 });
    expect(s.correct).toEqual({ a: 1, b: 0, c: 1 });
    expect(pasaSkip(s, ctx(99_999))).toBe(s);
    expect(pasaTick(s, 99_999_999)).toBe(s);
  });

  it('moves on when time runs out, and ignores late answers', () => {
    let s = start();
    s = guess(s, 'a', 'Ankara', 5000);
    expect(pasaTick(s, 19_999)).toBe(s);
    const late = guess(s, 'b', 'Ankara', 20_000);
    expect(late).toBe(s);
    s = pasaTick(s, 20_000);
    expect(s.phase).toBe('reveal');
    expect(guess(s, 'b', 'Ankara', 20_500)).toBe(s);
    expect(pass(s, 'b', 20_500)).toBe(s);
    expect(pasaPublic(s).reveal?.solved).toHaveLength(1);
  });

  it('ignores strangers, second answers and guesses after passing', () => {
    let s = start();
    expect(guess(s, 'zz', 'Ankara', 1000)).toBe(s);
    s = guess(s, 'a', 'Ankara', 1000);
    expect(guess(s, 'a', 'Ankara', 2000)).toBe(s);
    s = pass(s, 'b', 2000);
    expect(guess(s, 'b', 'Ankara', 3000)).toBe(s);
    expect(pass(s, 'b', 3000)).toBe(s);
  });

  it('does not wait for a player who dropped out', () => {
    let s = start();
    s = guess(s, 'a', 'Ankara', 1000);
    s = guess(s, 'b', 'Ankara', 2000);
    expect(s.phase).toBe('question');
    // c goes to get tea: everyone still here has answered.
    s = pasaSetOnline(s, ['a', 'b'], ctx(3000));
    expect(s.phase).toBe('reveal');

    // Next question: only a and b are waited for; c can still answer after coming back.
    s = pasaTick(s, s.deadline);
    s = guess(s, 'a', 'İstanbul', s.startedAt + 1000);
    expect(s.phase).toBe('question');
    s = pasaSetOnline(s, ['a', 'b', 'c'], ctx(s.startedAt + 2000));
    s = guess(s, 'c', 'İstanbul', s.startedAt + 3000);
    expect(s.solvedOrder).toEqual(['a', 'c']);
    s = pass(s, 'b', s.startedAt + 4000);
    expect(s.phase).toBe('reveal');
  });

  it('keeps the clock running when nobody is at the table, then advances on time', () => {
    let s = start();
    s = pasaSetOnline(s, [], ctx(1000));
    expect(s.phase).toBe('question');
    s = pasaTick(s, 20_000);
    expect(s.phase).toBe('reveal');
    s = pasaTick(s, s.deadline);
    expect(s).toMatchObject({ phase: 'question', index: 1 });
  });

  it('lets a latecomer join from the current question', () => {
    let s = start(['a', 'b']);
    s = pasaAddPlayer(s, { id: 'c' });
    expect(pasaAddPlayer(s, { id: 'c' })).toBe(s);
    expect(s.scores.c).toBe(0);
    s = guess(s, 'a', 'Ankara', 1000);
    s = guess(s, 'b', 'Ankara', 1000);
    expect(s.phase).toBe('question');
    s = guess(s, 'c', 'Ankara', 2000);
    expect(s.phase).toBe('reveal');
    expect(pasaPrivate(s, 'nobody')).toBeNull();
  });
});

describe('pasaparola: leaving the game to look it up', () => {
  it('burns the question for whoever leaves while thinking, and marks it on their ring', () => {
    let s = start();
    expect(parsePasaAction({ type: 'left' })).toEqual({ type: 'left' });
    s = pasaReduce(s, { type: 'left', playerId: 'c' }, ctx(2000));
    expect(pasaPublic(s).left).toEqual(['c']);
    expect(pasaPrivate(s, 'c')).toMatchObject({ status: 'passed', left: true });
    // Coming back with the answer does not help.
    expect(guess(s, 'c', answer(s), 3000)).toBe(s);
    s = guess(s, 'a', answer(s), 4000);
    s = pass(s, 'b', 5000);
    expect(s.phase).toBe('reveal');
    expect(s.scores.c).toBe(0);
    expect(pasaPrivate(s, 'c')?.marks).toEqual(['left']);
    expect(pasaPrivate(s, 'b')?.marks).toEqual(['passed']);
  });

  it('ignores leaving after solving, and starts the next question clean', () => {
    let s = start();
    s = guess(s, 'a', answer(s), 1000);
    expect(pasaReduce(s, { type: 'left', playerId: 'a' }, ctx(2000))).toBe(s);
    s = pasaSkip(s, ctx(3000));
    s = pasaSkip(s, ctx(4000));
    expect(s.phase).toBe('question');
    expect(pasaPublic(s).left).toEqual([]);
  });
});
