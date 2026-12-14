import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import type { ContentLoader } from '../types';
import { fibbageQuestionProblems, parseFibbageContent, type FibbageQuestion } from './content';
import {
  FINAL_STEP_MS,
  FOOL_POINTS,
  STEP_MS,
  TRUTH_POINTS,
  buildOptions,
  fibbageAddPlayer,
  fibbageInit,
  fibbagePrivate,
  fibbagePublic,
  fibbageReduce,
  fibbageSetOnline,
  fibbageSkip,
  fibbageStart,
  fibbageTick,
  isTheTruth,
  parseFibbageAction,
  parseFibbageSettings,
  type FibbageSettings,
  type FibbageState,
} from './logic';

const q = (answer: string, extra: Partial<FibbageQuestion> = {}): FibbageQuestion => ({
  prompt: `Deneme sorusunun cevabı ___ olarak bilinir (${answer}).`,
  answer,
  alternatives: ['örümcek', 'karınca', 'sinek', 'toz'],
  category: 'tech',
  ...extra,
});

const POOL = [q('güve'), q('kahve makinesi', { category: 'general' }), q('ahşap')];
const settings: FibbageSettings = { rounds: 3, secondsToWrite: 60, secondsToVote: 30, category: 'mixed' };
const ctx = (now: number) => ({ now, rng: createRng(7) });
const start = (ids = ['a', 'b', 'c'], s = settings) => fibbageStart(POOL, ids, s, ctx(0));
const lie = (state: FibbageState, playerId: string, text: string, now = 1000) => fibbageReduce(state, { type: 'lie', text, playerId }, ctx(now));
const vote = (state: FibbageState, playerId: string, option: string, now = 2000) => fibbageReduce(state, { type: 'vote', option, playerId }, ctx(now));
const answer = (state: FibbageState) => state.questions[state.round]?.answer ?? '';
const truthId = (state: FibbageState) => state.options.find((o) => o.truth)?.id ?? '';
const lieId = (state: FibbageState, author: string) => state.options.find((o) => o.authors.includes(author))?.id ?? '';

/** Everyone writes "<id> yalanı"; the phase closes itself. */
function allWrite(state: FibbageState, ids = state.players): FibbageState {
  let s = state;
  for (const id of ids) s = lie(s, id, `${id} yalanı`);
  return s;
}

describe('yalancı: content and input', () => {
  it('accepts a good question and explains a bad one', () => {
    expect(fibbageQuestionProblems(q('güve'))).toEqual([]);
    expect(fibbageQuestionProblems({ ...q('güve'), prompt: 'Boşluğu olmayan bir cümle burada.' })[0]).toContain('___');
    expect(fibbageQuestionProblems({ ...q('güve'), prompt: 'İki ___ boşluklu bir ___ cümle burada.' })[0]).toContain('___');
    expect(fibbageQuestionProblems({ ...q('güve'), answer: '' })[0]).toContain('answer');
    expect(fibbageQuestionProblems({ ...q('güve'), alternatives: ['a', 'b'] })[0]).toContain('alternatives');
    expect(fibbageQuestionProblems({ ...q('güve'), alternatives: ['Güve', 'sinek', 'arı'] })[0]).toContain('aynı');
    expect(fibbageQuestionProblems({ ...q('güve'), alternatives: ['sinek', 'SİNEK', 'arı'] })[0]).toContain('aynı');
    expect(fibbageQuestionProblems({ ...q('güve'), category: 'x' })[0]).toContain('category');
    expect(() => parseFibbageContent({ questions: [q('güve'), { ...q('x'), answer: 5 }] })).toThrow(/2\. soru/);
    expect(() => parseFibbageContent({ questions: [] })).toThrow();
    expect(parseFibbageContent({ questions: POOL })).toHaveLength(3);
  });

  it('clamps settings and validates actions', () => {
    expect(parseFibbageSettings({ rounds: 99, secondsToWrite: 1, secondsToVote: 999, category: '?' })).toEqual({
      rounds: 10,
      secondsToWrite: 20,
      secondsToVote: 120,
      category: 'mixed',
    });
    expect(parseFibbageSettings(null)).toEqual(settings && { rounds: 5, secondsToWrite: 60, secondsToVote: 30, category: 'mixed' });
    expect(parseFibbageAction({ type: 'lie', text: '  bir   yalan ' })).toEqual({ type: 'lie', text: 'bir yalan' });
    expect(parseFibbageAction({ type: 'vote', option: 'o2' })).toEqual({ type: 'vote', option: 'o2' });
    for (const bad of [null, {}, { type: 'lie' }, { type: 'lie', text: '   ' }, { type: 'lie', text: '?!' }, { type: 'lie', text: 5 }, { type: 'vote', option: 3 }, { type: 'x' }]) {
      expect(parseFibbageAction(bad), JSON.stringify(bad)).toBeNull();
    }
    expect(parseFibbageAction({ type: 'lie', text: 'x'.repeat(100) })?.type).toBe('lie');
    expect(parseFibbageAction({ type: 'lie', text: 'x'.repeat(500) })).toBeNull();
  });

  it('knows the truth when it sees it, typos and Turkish letters included', () => {
    expect(isTheTruth('Güve', 'güve')).toBe(true);
    expect(isTheTruth('GUVE', 'güve')).toBe(true);
    expect(isTheTruth('kahve makinası', 'kahve makinesi')).toBe(true);
    expect(isTheTruth('kahve', 'kahve makinesi')).toBe(false);
    // Short answers get no typo allowance: "1971" and "1972" are different claims.
    expect(isTheTruth('1972', '1971')).toBe(false);
    expect(isTheTruth('güveç', 'güve')).toBe(false);
  });
});

describe('yalancı: writing', () => {
  it('refuses the truth as a lie, counts the refusal, and takes the next attempt', () => {
    let s = start();
    const truth = answer(s);
    s = lie(s, 'a', truth);
    expect(s.lies.a).toBeUndefined();
    expect(fibbagePrivate(s, 'a')).toMatchObject({ lie: null, refused: 1 });
    s = lie(s, 'a', 'bambaşka bir şey');
    expect(fibbagePrivate(s, 'a')).toMatchObject({ lie: 'bambaşka bir şey', refused: 1 });
    // One lie per round.
    expect(lie(s, 'a', 'ikinci yalan')).toBe(s);
  });

  it('moves on when everyone here has written, or when time is up', () => {
    let s = allWrite(start(), ['a', 'b']);
    expect(s.phase).toBe('write');
    expect(fibbagePublic(s).wrote).toEqual(['a', 'b']);
    expect(fibbagePublic(s).options).toEqual([]);
    s = lie(s, 'c', 'c yalanı');
    expect(s.phase).toBe('vote');

    let t = lie(start(), 'a', 'tek yalan');
    expect(fibbageTick(t, ctx(59_999))).toBe(t);
    t = fibbageTick(t, ctx(60_000));
    expect(t.phase).toBe('vote');
    expect(t.deadline).toBe(90_000);
    // Late lies are ignored.
    expect(lie(start(), 'a', 'geç kaldım', 60_000).lies.a).toBeUndefined();
  });

  it('does not wait for a player who left', () => {
    let s = allWrite(start(), ['a', 'b']);
    s = fibbageSetOnline(s, ['a', 'b'], ctx(5000));
    expect(s.phase).toBe('vote');
  });

  it('ignores strangers', () => {
    const s = start();
    expect(lie(s, 'zed', 'ben kimim')).toBe(s);
  });
});

describe('yalancı: options', () => {
  it('lists the truth and every lie once, uppercased, without saying which is which', () => {
    const s = allWrite(start());
    const pub = fibbagePublic(s);
    expect(pub.options).toHaveLength(4);
    expect(pub.options.map((o) => o.text).sort()).toEqual(['A YALANI', 'B YALANI', 'C YALANI', answer(s).toLocaleUpperCase('tr')].sort());
    expect(Object.keys(pub.options[0] ?? {})).toEqual(['id', 'text']);
    expect(pub.reveal).toBeNull();
  });

  it('merges identical lies and pads with ready-made ones', () => {
    const question = q('güve');
    const options = buildOptions(question, { a: 'Örümcek', b: 'ÖRÜMCEK!', c: 'arı' }, ['a', 'b', 'c'], ctx(0));
    const spider = options.find((o) => o.text === 'ÖRÜMCEK');
    expect(spider?.authors).toEqual(['a', 'b']);
    // truth + örümcek + arı + one ready-made lie that is not "örümcek"
    expect(options).toHaveLength(4);
    expect(options.filter((o) => o.authors.length === 0 && !o.truth)).toHaveLength(1);
    expect(new Set(options.map((o) => o.id)).size).toBe(4);

    const alone = buildOptions(question, {}, [], ctx(0));
    expect(alone).toHaveLength(4);
    expect(alone.filter((o) => o.truth)).toHaveLength(1);
  });
});

describe('yalancı: voting and scoring', () => {
  it('pays for the truth and for every player fooled', () => {
    let s = allWrite(start());
    s = vote(s, 'a', truthId(s));
    s = vote(s, 'b', lieId(s, 'c'));
    expect(s.phase).toBe('vote');
    expect(fibbagePublic(s).voted).toEqual(['a', 'b']);
    s = vote(s, 'c', lieId(s, 'a'));
    expect(s.phase).toBe('reveal');
    expect(s.roundPoints).toEqual({ a: TRUTH_POINTS + FOOL_POINTS, c: FOOL_POINTS });
    expect(s.scores).toEqual({ a: 1500, b: 0, c: 500 });
  });

  it('pays both authors of a shared lie, and nobody for a ready-made one', () => {
    let s = start(['a', 'b', 'c', 'd']);
    s = lie(s, 'a', 'aynı fikir');
    s = lie(s, 'b', 'Aynı Fikir');
    s = lie(s, 'c', 'c yalanı');
    s = fibbageTick(s, ctx(60_000));
    expect(s.phase).toBe('vote');
    const decoy = s.options.find((o) => !o.truth && o.authors.length === 0)?.id ?? '';
    expect(decoy).not.toBe('');
    s = vote(s, 'c', lieId(s, 'a'));
    s = vote(s, 'd', decoy);
    s = fibbageTick(s, ctx(90_000));
    expect(s.roundPoints).toEqual({ a: FOOL_POINTS, b: FOOL_POINTS });
  });

  it('does not let anyone pick their own lie, vote twice, or vote for nothing', () => {
    let s = allWrite(start());
    expect(vote(s, 'a', lieId(s, 'a'))).toBe(s);
    expect(vote(s, 'a', 'o99')).toBe(s);
    expect(fibbagePrivate(s, 'a')?.own).toBe(lieId(s, 'a'));
    s = vote(s, 'a', truthId(s));
    expect(vote(s, 'a', lieId(s, 'b'))).toBe(s);
    expect(fibbagePrivate(s, 'a')?.vote).toBe(truthId(s));
  });

  it('closes the vote on time and when the rest have left', () => {
    let s = allWrite(start());
    s = vote(s, 'a', truthId(s));
    expect(fibbageTick(s, ctx(1000 + 29_999))).toBe(s);
    expect(fibbageTick(s, ctx(1000 + 30_000)).phase).toBe('reveal');
    expect(fibbageSetOnline(s, ['a'], ctx(2000)).phase).toBe('reveal');
  });
});

describe('yalancı: reveal', () => {
  const played = () => {
    let s = allWrite(start(['a', 'b', 'c', 'd']));
    s = vote(s, 'a', truthId(s));
    s = vote(s, 'b', lieId(s, 'a'));
    s = vote(s, 'c', lieId(s, 'a'));
    return vote(s, 'd', lieId(s, 'b'));
  };

  it('opens the lies that fooled someone one by one, least successful first, truth last', () => {
    let s = played();
    expect(s.steps).toEqual([lieId(s, 'b'), lieId(s, 'a'), truthId(s)]);
    let pub = fibbagePublic(s);
    expect(pub.reveal?.total).toBe(3);
    expect(pub.reveal?.steps).toEqual([{ id: lieId(s, 'b'), text: 'B YALANI', truth: false, authors: ['b'], voters: ['d'] }]);
    // Nothing of what is still closed leaks: no points, and the header keeps the old scores.
    expect(pub.reveal?.points).toBeNull();
    expect(pub.scores).toEqual({ a: 0, b: 0, c: 0, d: 0 });

    const opened = s.startedAt;
    expect(fibbageTick(s, ctx(opened + STEP_MS - 1))).toBe(s);
    s = fibbageTick(s, ctx(opened + STEP_MS));
    pub = fibbagePublic(s);
    expect(pub.reveal?.steps.map((x) => x.voters)).toEqual([['d'], ['b', 'c']]);
    expect(pub.scores.a).toBe(0);

    s = fibbageTick(s, ctx(opened + 2 * STEP_MS));
    pub = fibbagePublic(s);
    expect(pub.reveal?.steps[2]).toMatchObject({ truth: true, voters: ['a'], authors: [] });
    expect(pub.reveal?.points).toEqual({ a: TRUTH_POINTS + 2 * FOOL_POINTS, b: FOOL_POINTS });
    expect(pub.scores).toEqual({ a: 2000, b: 500, c: 0, d: 0 });
    expect(s.deadline).toBe(opened + 2 * STEP_MS + FINAL_STEP_MS);

    s = fibbageTick(s, ctx(s.deadline));
    expect(s.phase).toBe('write');
    expect(s.round).toBe(1);
    expect(s.lies).toEqual({});
    expect(fibbagePublic(s).reveal).toBeNull();
  });

  it('goes straight to the truth when nobody was fooled', () => {
    let s = allWrite(start());
    for (const id of ['a', 'b', 'c']) s = vote(s, id, truthId(s));
    expect(s.steps).toEqual([truthId(s)]);
    expect(fibbagePublic(s).reveal?.points).toEqual({ a: 1000, b: 1000, c: 1000 });
  });

  it('skips phase by phase, and keeps the points when the reveal is cut short', () => {
    let s = lie(start(), 'a', 'tek yalan');
    s = fibbageSkip(s, ctx(2000));
    expect(s.phase).toBe('vote');
    s = vote(s, 'b', lieId(s, 'a'), 3000);
    s = fibbageSkip(s, ctx(4000));
    expect(s.phase).toBe('reveal');
    s = fibbageSkip(s, ctx(5000));
    expect(s.phase).toBe('write');
    expect(s.scores).toEqual({ a: FOOL_POINTS, b: 0, c: 0 });
  });
});

describe('yalancı: whole game', () => {
  it('plays every round and ends with the totals', () => {
    let s = start(['a', 'b'], { ...settings, rounds: 2 });
    for (let round = 0; round < 2; round++) {
      const t0 = s.startedAt;
      s = lie(s, 'a', `a ${round}`, t0 + 1);
      s = lie(s, 'b', `b ${round}`, t0 + 2);
      s = vote(s, 'a', truthId(s), t0 + 3);
      s = vote(s, 'b', lieId(s, 'a'), t0 + 4);
      expect(s.phase).toBe('reveal');
      while (s.phase === 'reveal') s = fibbageTick(s, ctx(s.deadline));
    }
    expect(s.phase).toBe('done');
    expect(s.scores).toEqual({ a: 2 * (TRUTH_POINTS + FOOL_POINTS), b: 0 });
    expect(fibbagePublic(s).reveal?.points).not.toBeNull();
    expect(fibbageTick(s, ctx(10 ** 9))).toBe(s);
    expect(fibbageSkip(s, ctx(10 ** 9))).toBe(s);
  });

  it('seats a late player, who can write and vote from then on', () => {
    let s = lie(start(['a', 'b']), 'a', 'a yalanı');
    s = fibbageAddPlayer(s, { id: 'n' });
    expect(fibbageAddPlayer(s, { id: 'n' })).toBe(s);
    expect(s.scores.n).toBe(0);
    expect(fibbagePrivate(s, 'n')).toEqual({ lie: null, refused: 0, vote: null, own: null });
    expect(fibbagePrivate(s, 'stranger')).toBeNull();
    s = lie(s, 'n', 'n yalanı');
    s = lie(s, 'b', 'b yalanı');
    expect(s.phase).toBe('vote');
    s = vote(s, 'n', lieId(s, 'a'));
    expect(s.votes.n).toBe(lieId(s, 'a'));
  });

  it('loads and filters its content', async () => {
    const content: ContentLoader = { load: () => Promise.resolve({ questions: POOL }) };
    const players = [
      { id: 'a', name: 'A', color: '#fff' },
      { id: 'b', name: 'B', color: '#fff' },
    ];
    const s = await fibbageInit({ ...ctx(0), players, settings: { ...settings, rounds: 5, category: 'general' }, content });
    expect(s.questions.map((x) => x.answer)).toEqual(['kahve makinesi']);
    expect(fibbagePublic(s).rounds).toBe(1);
    await expect(fibbageInit({ ...ctx(0), players, settings, content: { load: () => Promise.resolve({}) } })).rejects.toThrow(/questions/);
  });
});
