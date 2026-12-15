import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import type { ContentLoader } from '../types';
import { lexiconFor, parseLexicon, type Lexicon } from './content';
import {
  DRAW_MS,
  POINTS_ALONE,
  POINTS_SAME,
  POINTS_UNIQUE,
  REVEAL_STEP_MS,
  REVEAL_TOTAL_MS,
  STOP_GRACE_MS,
  canStop,
  drawLetters,
  findInList,
  isimAddPlayer,
  isimInit,
  isimPrivate,
  isimPublic,
  isimReduce,
  isimSetOnline,
  isimSkip,
  isimStart,
  isimTick,
  outcome,
  parseIsimAction,
  parseIsimSettings,
  voteMs,
  type Answers,
  type IsimAction,
  type IsimState,
} from './logic';

const LEX: Lexicon = {
  isim: ['Kemal', 'Kerem', 'Ayşe', 'Ali'],
  sehir: ['Kars', 'Konya', 'Kayseri', 'Ankara', 'İzmir', 'Çorum'],
  hayvan: ['Kedi', 'Kurt', 'Aslan'],
  bitki: ['Kiraz', 'Kekik', 'Ayva'],
  unlu: ['Kemal Sunal', 'Ajda Pekkan'],
};

const ctx = (now: number) => ({ now, rng: createRng(7) });

/** A game whose first letter is K, with the draw already over. */
function kGame(players = ['a', 'b', 'c'], rounds = 1): IsimState {
  const s = isimStart(LEX, players, { rounds, secondsPerRound: 60 }, ctx(0));
  const letters = ['K', 'A', 'B'].slice(0, rounds);
  const fixed: IsimState = { ...s, letters, lexicon: lexiconFor(LEX, letters) };
  return isimTick(fixed, DRAW_MS);
}

const T0 = DRAW_MS;

function fill(s: IsimState, id: string, answers: Partial<Answers>, now = T0 + 1000): IsimState {
  return isimReduce(s, { type: 'fill', answers, playerId: id }, ctx(now));
}

const act = (s: IsimState, id: string, a: IsimAction, now: number) => isimReduce(s, { ...a, playerId: id }, ctx(now));

describe('isim-sehir: settings and actions', () => {
  it('clamps settings', () => {
    expect(parseIsimSettings({ rounds: 99, secondsPerRound: 5 })).toEqual({ rounds: 12, secondsPerRound: 30 });
    expect(parseIsimSettings(null)).toEqual({ rounds: 5, secondsPerRound: 90 });
  });

  it('validates actions and trims answers', () => {
    expect(parseIsimAction({ type: 'fill', answers: { isim: '  Kemal  ', hayvan: 3, nope: 'x' } })).toEqual({ type: 'fill', answers: { isim: 'Kemal' } });
    expect(parseIsimAction({ type: 'vote', key: 'isim:x', ok: 'yes' })).toBeNull();
    expect(parseIsimAction({ type: 'stop' })).toEqual({ type: 'stop' });
    expect(parseIsimAction('x')).toBeNull();
  });

  it('draws distinct letters while it can', () => {
    const letters = drawLetters(10, createRng(1));
    expect(new Set(letters).size).toBe(10);
    expect(letters.every((l) => !'ĞJ'.includes(l))).toBe(true);
  });
});

describe('isim-sehir: the word lists', () => {
  it('matches folded spellings and one typo, only for the letter in play', () => {
    expect(findInList('izmir', 'İ', LEX.sehir)).toBe('İzmir');
    expect(findInList('Izmir', 'İ', LEX.sehir)).toBe('İzmir');
    expect(findInList('Kayseryi', 'K', LEX.sehir)).toBe('Kayseri');
    expect(findInList('Corum', 'C', LEX.sehir)).toBeNull();
    expect(findInList('Kar', 'K', LEX.sehir)).toBeNull();
  });

  it('keeps only the words of the letters in play', () => {
    expect(lexiconFor(LEX, ['K']).sehir).toEqual(['Kars', 'Konya', 'Kayseri']);
  });

  it('rejects a malformed content file', () => {
    expect(() => parseLexicon({ categories: { isim: [] } })).toThrow(/sehir/);
    expect(() => parseLexicon({ categories: { ...LEX, bitki: [' Kiraz'] } })).toThrow(/boşluk/);
  });
});

describe('isim-sehir: a round', () => {
  it('draws, writes, stops with DUR and gives the others five seconds', () => {
    let s = isimStart(LEX, ['a', 'b'], { rounds: 1, secondsPerRound: 60 }, ctx(0));
    expect(s.phase).toBe('draw');
    s = isimTick(s, DRAW_MS - 1);
    expect(s.phase).toBe('draw');
    s = kGame(['a', 'b']);
    expect(s.phase).toBe('write');
    expect(s.deadline).toBe(T0 + 60_000);

    // Not every column filled: DUR is refused.
    s = fill(s, 'a', { isim: 'Kemal', sehir: 'Kars' });
    expect(act(s, 'a', { type: 'stop' }, T0 + 2000)).toBe(s);
    s = fill(s, 'a', { hayvan: 'Kedi', bitki: 'Kiraz', unlu: 'Kemal Sunal' });
    expect(canStop(s.answers.a ?? { isim: "", sehir: "", hayvan: "", bitki: "", unlu: "" }, 'K')).toBe(true);
    s = act(s, 'a', { type: 'stop' }, T0 + 3000);
    expect(s.stoppedBy).toBe('a');
    expect(s.deadline).toBe(T0 + 3000 + STOP_GRACE_MS);

    // After DUR, a stopped player cannot write any more; the others still can until time is up.
    expect(fill(s, 'a', { isim: 'Kerem' }, T0 + 3500)).toBe(s);
    s = fill(s, 'b', { isim: 'Kerem' }, T0 + 4000);
    expect(s.answers.b?.isim).toBe('Kerem');
    s = isimTick(s, T0 + 3000 + STOP_GRACE_MS);
    expect(s.phase).toBe('reveal');
  });

  it('ends writing as soon as everyone has said they are done', () => {
    let s = kGame(['a', 'b']);
    s = fill(s, 'a', { isim: 'Kemal', sehir: 'Kars', hayvan: 'Kedi', bitki: 'Kiraz', unlu: 'Kemal Sunal' });
    s = act(s, 'a', { type: 'stop' }, T0 + 2000);
    s = act(s, 'b', { type: 'stop' }, T0 + 2500);
    expect(s.phase).toBe('reveal');
  });

  it('scores 20 alone, 10 for your own word and 5 when shared', () => {
    let s = kGame();
    s = fill(s, 'a', { isim: 'Kemal', sehir: 'Kars', hayvan: 'Kedi' });
    s = fill(s, 'b', { isim: 'Kemal', sehir: 'Konya' });
    s = fill(s, 'c', { isim: 'kemal', sehir: 'Ankara', bitki: 'Kiraz' });
    s = isimTick(s, T0 + 60_000);
    expect(s.phase).toBe('reveal');
    const r = isimPublic(s).results ?? {};
    expect(r.a?.isim).toMatchObject({ points: POINTS_SAME, same: 3 });
    expect(r.a?.sehir.points).toBe(POINTS_UNIQUE);
    expect(r.b?.sehir.points).toBe(POINTS_UNIQUE);
    expect(r.c?.sehir).toMatchObject({ verdict: 'letter', points: 0 });
    expect(r.a?.hayvan).toMatchObject({ points: POINTS_ALONE, alone: true });
    expect(r.c?.bitki.points).toBe(POINTS_ALONE);
    expect(r.b?.unlu).toMatchObject({ verdict: 'empty', points: 0 });
    expect(s.scores).toEqual({ a: 5 + 10 + 20, b: 5 + 10, c: 5 + 20 });
  });

  it('puts unknown words to the table and scores them by its verdict', () => {
    let s = kGame();
    s = fill(s, 'a', { isim: 'Kıvılcım', hayvan: 'Kedi' });
    s = fill(s, 'b', { isim: 'kıvılcım', hayvan: 'Kangal balığı' });
    s = fill(s, 'c', { hayvan: 'Kuş' });
    s = isimTick(s, T0 + 60_000);
    expect(s.phase).toBe('judge');
    const pub = isimPublic(s);
    expect(pub.disputes.map((d) => d.key)).toEqual(['isim:kivilcim', 'hayvan:kangalbaligi', 'hayvan:kus']);
    expect(pub.disputes[0]?.authors).toEqual(['a', 'b']);
    expect(pub.results).toBeNull();

    const t = s.startedAt;
    expect(s.deadline).toBe(t + voteMs(3));
    // Authors cannot vote on their own word.
    expect(act(s, 'a', { type: 'vote', key: 'isim:kivilcim', ok: true }, t + 100)).toBe(s);
    s = act(s, 'c', { type: 'vote', key: 'isim:kivilcim', ok: true }, t + 100);
    s = act(s, 'a', { type: 'vote', key: 'hayvan:kangalbaligi', ok: false }, t + 200);
    s = act(s, 'c', { type: 'vote', key: 'hayvan:kangalbaligi', ok: false }, t + 300);
    s = act(s, 'a', { type: 'vote', key: 'hayvan:kus', ok: true }, t + 400);
    expect(s.phase).toBe('judge');
    expect(isimPrivate(s, 'a')?.votes).toEqual({ 'hayvan:kangalbaligi': false, 'hayvan:kus': true });
    expect(isimPublic(s).votedBy['hayvan:kus']).toEqual(['a']);
    s = act(s, 'b', { type: 'vote', key: 'hayvan:kus', ok: false }, t + 500);
    // Everyone has voted on everything they may: the reveal starts. Kuş: 1–1, the tie goes to yes.
    expect(s.phase).toBe('reveal');
    const r = isimPublic(s).results ?? {};
    expect(r.a?.isim).toMatchObject({ verdict: 'voted', points: POINTS_SAME });
    expect(r.b?.hayvan).toMatchObject({ verdict: 'rejected', points: 0 });
    expect(r.c?.hayvan).toMatchObject({ verdict: 'voted', points: POINTS_UNIQUE });
    expect(r.a?.hayvan.points).toBe(POINTS_UNIQUE);
    expect(s.learned).toEqual([
      { category: 'isim', text: 'Kıvılcım' },
      { category: 'hayvan', text: 'Kuş' },
    ]);
    expect(s.refused).toEqual([{ category: 'hayvan', text: 'Kangal balığı' }]);
  });

  it('turns a word down when nobody votes, but lets it stand at a table of one', () => {
    const d = { key: 'isim:x', category: 'isim' as const, text: 'X', authors: ['a'] };
    expect(outcome(d, {}, ['a', 'b']).accepted).toBe(false);
    expect(outcome(d, {}, ['a']).accepted).toBe(true);
    expect(outcome(d, { b: true, c: false }, ['a', 'b', 'c']).accepted).toBe(true);
    expect(outcome(d, { b: false }, ['a', 'b']).accepted).toBe(false);
  });

  it('closes the vote at its deadline', () => {
    let s = kGame(['a', 'b']);
    s = fill(s, 'a', { isim: 'Kıvılcım' });
    s = isimTick(s, T0 + 60_000);
    expect(s.phase).toBe('judge');
    s = isimTick(s, s.deadline);
    expect(s.phase).toBe('reveal');
    expect(isimPublic(s).results?.a?.isim.verdict).toBe('rejected');
  });

  it('opens the columns one by one, then the totals, then the next round', () => {
    let s = kGame(['a', 'b'], 2);
    s = isimTick(s, T0 + 60_000);
    expect(s.phase).toBe('reveal');
    let t = s.deadline;
    for (let step = 1; step <= 5; step++) {
      s = isimTick(s, t);
      expect(s.revealStep).toBe(step);
      t = s.deadline;
    }
    expect(s.deadline - s.startedAt).toBe(REVEAL_TOTAL_MS);
    s = isimTick(s, t);
    expect(s.phase).toBe('draw');
    expect(s.round).toBe(1);
    expect(isimPublic(s).letter).toBe('A');
    expect(s.answers.a?.isim).toBe('');
    expect(REVEAL_STEP_MS).toBeGreaterThan(0);
  });

  it('ends after the last round', () => {
    let s = kGame(['a']);
    s = isimSkip(s, ctx(T0 + 100));
    expect(s.phase).toBe('reveal');
    s = isimSkip(s, ctx(T0 + 200));
    expect(s.revealStep).toBe(5);
    s = isimSkip(s, ctx(T0 + 300));
    expect(s.phase).toBe('done');
  });
});

describe('isim-sehir: privacy and the table', () => {
  it('never shows anyone else’s words before the reveal', () => {
    let s = kGame();
    s = fill(s, 'a', { isim: 'Kemal', sehir: 'Kars' });
    const pub = isimPublic(s);
    expect(JSON.stringify(pub)).not.toContain('Kemal');
    expect(pub.filled).toEqual({ a: 2, b: 0, c: 0 });
    expect(isimPrivate(s, 'a')?.answers.isim).toBe('Kemal');
    expect(isimPrivate(s, 'b')?.answers.isim).toBe('');
    expect(isimPrivate(s, 'z')).toBeNull();
  });

  it('does not wait for a voter who left', () => {
    let s = kGame();
    s = fill(s, 'a', { isim: 'Kıvılcım' });
    s = isimTick(s, T0 + 60_000);
    s = act(s, 'b', { type: 'vote', key: 'isim:kivilcim', ok: true }, s.startedAt + 100);
    expect(s.phase).toBe('judge');
    s = isimSetOnline(s, ['a', 'b'], ctx(s.startedAt + 200));
    expect(s.phase).toBe('reveal');
    expect(isimPublic(s).results?.a?.isim.verdict).toBe('voted');
  });

  it('seats a late player with an empty paper', () => {
    let s = kGame(['a']);
    s = isimAddPlayer(s, { id: 'n' });
    expect(s.players).toEqual(['a', 'n']);
    expect(s.scores.n).toBe(0);
    s = fill(s, 'n', { isim: 'Kerem' });
    expect(s.answers.n?.isim).toBe('Kerem');
  });

  it('remembers a word the table accepted for later rounds of the same letter only', () => {
    let s = kGame(['a', 'b'], 2);
    s = { ...s, learned: [{ category: 'hayvan', text: 'Kuş' }] };
    s = fill(s, 'a', { hayvan: 'Kuş' });
    s = isimTick(s, T0 + 60_000);
    expect(s.phase).toBe('reveal');
    expect(isimPublic(s).results?.a?.hayvan.verdict).toBe('list');
  });

  it('loads the word lists through the content loader', async () => {
    const content: ContentLoader = { load: async () => ({ categories: LEX }) };
    const s = await isimInit({ ...ctx(0), players: [{ id: 'a', name: 'A', color: '#000' }], settings: { rounds: 3, secondsPerRound: 60 }, content });
    expect(s.letters).toHaveLength(3);
    expect(s.phase).toBe('draw');
  });
});
