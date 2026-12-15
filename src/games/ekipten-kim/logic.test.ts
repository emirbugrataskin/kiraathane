import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import {
  GUESS_POINTS,
  MAX_FACTS,
  OWNER_MS,
  OWNER_POINTS,
  PICKS_MS,
  buildDeck,
  ekipAddPlayer,
  ekipPrivate,
  ekipPublic,
  ekipReduce,
  ekipSetOnline,
  ekipSkip,
  ekipStart,
  ekipTick,
  parseEkipAction,
  parseEkipSettings,
  type EkipSettings,
  type EkipState,
} from './logic';

const settings: EkipSettings = { kind: 'facts', factsPerPlayer: 2, secondsToWrite: 120, secondsToGuess: 25 };
const ctx = (now: number) => ({ now, rng: createRng(3) });
const start = (ids = ['a', 'b', 'c'], s = settings) => ekipStart(ids, s, ctx(0));
const write = (state: EkipState, playerId: string, texts = [`${playerId} bilgisi bir`, `${playerId} bilgisi iki`], now = 1000) =>
  ekipReduce(state, { type: 'facts', texts, playerId }, ctx(now));
const guess = (state: EkipState, playerId: string, player: string, now = state.startedAt + 1) => ekipReduce(state, { type: 'guess', player, playerId }, ctx(now));
const owner = (state: EkipState) => state.deck[state.index]?.owner ?? '';
const others = (state: EkipState) => state.players.filter((id) => id !== owner(state));

function collected(ids = ['a', 'b', 'c'], s = settings): EkipState {
  let state = start(ids, s);
  for (const id of ids) state = write(state, id, Array.from({ length: s.factsPerPlayer }, (_, i) => `${id} bilgisi ${i + 1}`));
  return state;
}

describe('kim söyledi: the same game with sprint quotes', () => {
  it('takes its kind from the game, never from the table', () => {
    expect(parseEkipSettings({ kind: 'facts', factsPerPlayer: 2 }, 'quotes')).toEqual({ kind: 'quotes', factsPerPlayer: 2, secondsToWrite: 90, secondsToGuess: 25 });
    expect(parseEkipSettings('x', 'quotes')).toEqual({ kind: 'quotes', factsPerPlayer: 1, secondsToWrite: 90, secondsToGuess: 25 });
    expect(parseEkipSettings({ kind: 'quotes' })).toMatchObject({ kind: 'facts' });
  });

  it('plays a whole round with one sentence each and tells the screens which words to use', () => {
    const quotes: EkipSettings = { kind: 'quotes', factsPerPlayer: 1, secondsToWrite: 90, secondsToGuess: 25 };
    let s = start(['a', 'b', 'c'], quotes);
    expect(ekipPublic(s).kind).toBe('quotes');
    for (const id of ['a', 'b', 'c']) s = write(s, id, [`${id}: bende çalışıyordu`]);
    expect(s.phase).toBe('guess');
    expect(s.deck).toHaveLength(3);
    const o = owner(s);
    for (const id of others(s)) s = guess(s, id, o);
    expect(s.phase).toBe('reveal');
    expect(s.scores[others(s)[0] ?? '']).toBe(GUESS_POINTS);
  });
});

describe('ekipten kim: input', () => {
  it('clamps settings and validates actions', () => {
    expect(parseEkipSettings({ factsPerPlayer: 9, secondsToWrite: 1, secondsToGuess: 999 })).toEqual({ kind: 'facts', factsPerPlayer: 3, secondsToWrite: 30, secondsToGuess: 90 });
    expect(parseEkipSettings('x')).toEqual({ kind: 'facts', factsPerPlayer: 2, secondsToWrite: 120, secondsToGuess: 25 });
    expect(parseEkipAction({ type: 'facts', texts: ['  Lisede   rock grubum vardı ', 'Üç dil biliyorum'] })).toEqual({
      type: 'facts',
      texts: ['Lisede rock grubum vardı', 'Üç dil biliyorum'],
    });
    expect(parseEkipAction({ type: 'guess', player: 'p1' })).toEqual({ type: 'guess', player: 'p1' });
    for (const bad of [
      null,
      { type: 'facts' },
      { type: 'facts', texts: [] },
      { type: 'facts', texts: ['kısa'] },
      { type: 'facts', texts: ['?!?!?!?!'] },
      { type: 'facts', texts: ['aynı bilgi', 'Aynı Bilgi'] },
      { type: 'facts', texts: ['bir bilgi', 5] },
      { type: 'facts', texts: ['bir', 'iki', 'üç', 'dört'].map((t) => `${t} numaralı bilgi`) },
      { type: 'guess', player: '' },
      { type: 'guess' },
    ]) {
      expect(parseEkipAction(bad), JSON.stringify(bad)).toBeNull();
    }
  });
});

describe('ekipten kim: collecting', () => {
  it('takes exactly the asked number of facts, once', () => {
    let s = start();
    expect(write(s, 'a', ['tek bir bilgi yazdım'])).toBe(s);
    s = write(s, 'a');
    expect(write(s, 'a', ['başka bir bilgi', 'bir başkası daha'])).toBe(s);
    expect(ekipPrivate(s, 'a')?.facts).toEqual(['a bilgisi bir', 'a bilgisi iki']);
    expect(ekipPublic(s).wrote).toEqual(['a']);
    expect(ekipPublic(s).fact).toBe('');
    expect(write(s, 'zed')).toBe(s);
  });

  it('starts guessing when everyone here has written, or when time is up', () => {
    let s = write(write(start(), 'a'), 'b');
    expect(s.phase).toBe('collect');
    expect(write(s, 'c').phase).toBe('guess');
    expect(ekipSetOnline(s, ['a', 'b'], ctx(5000)).phase).toBe('guess');
    expect(ekipTick(s, ctx(119_999))).toBe(s);
    s = ekipTick(s, ctx(120_000));
    expect(s.phase).toBe('guess');
    expect(s.deck).toHaveLength(4);
    expect(s.deadline).toBe(145_000);
  });

  it('ends at once when nobody wrote anything', () => {
    const s = ekipTick(start(), ctx(120_000));
    expect(s.phase).toBe('done');
    expect(ekipPublic(s).total).toBe(0);
    expect(ekipPublic(s).reveal).toBeNull();
  });
});

describe('ekipten kim: the deck', () => {
  it('holds every fact once and avoids the same owner twice in a row', () => {
    const facts = Object.fromEntries(['a', 'b', 'c', 'd'].map((id) => [id, [`${id}1`, `${id}2`, `${id}3`]]));
    for (let seed = 1; seed <= 40; seed++) {
      const deck = buildDeck(facts, ['a', 'b', 'c', 'd'], createRng(seed));
      expect(deck.map((f) => f.text).sort()).toEqual(Object.values(facts).flat().sort());
      const repeats = deck.filter((f, i) => i > 0 && deck[i - 1]?.owner === f.owner).length;
      // The greedy pass can only be forced into a repeat at the very end.
      expect(repeats, `seed ${seed}`).toBeLessThanOrEqual(1);
    }
  });

  it('trims a full table evenly', () => {
    const ids = Array.from({ length: 10 }, (_, i) => `p${i}`);
    const facts = Object.fromEntries(ids.map((id) => [id, [`${id} x`, `${id} y`, `${id} z`]]));
    const deck = buildDeck(facts, ids, createRng(5));
    expect(deck).toHaveLength(MAX_FACTS);
    const perOwner = ids.map((id) => deck.filter((f) => f.owner === id).length);
    expect(Math.min(...perOwner)).toBe(2);
    expect(Math.max(...perOwner)).toBe(3);
  });
});

describe('ekipten kim: guessing and scoring', () => {
  it('pays right guesses, and the owner for every wrong one', () => {
    let s = collected(['a', 'b', 'c', 'd']);
    const o = owner(s);
    const [x = '', y = '', z = ''] = others(s);
    s = guess(s, x, o);
    s = guess(s, y, z);
    expect(s.phase).toBe('guess');
    s = guess(s, z, x);
    expect(s.phase).toBe('reveal');
    expect(s.roundPoints).toEqual({ [x]: GUESS_POINTS, [o]: 2 * OWNER_POINTS });
    expect(s.scores[o]).toBe(400);
  });

  it('gives the owner nothing for people who did not answer', () => {
    let s = collected(['a', 'b', 'c', 'd']);
    const o = owner(s);
    const [x = ''] = others(s);
    s = guess(s, x, o);
    s = ekipTick(s, ctx(s.deadline));
    expect(s.roundPoints).toEqual({ [x]: GUESS_POINTS });
  });

  it('keeps the owner out of the guessing, and rejects impossible guesses', () => {
    const s = collected();
    const o = owner(s);
    const [x = '', y = ''] = others(s);
    expect(guess(s, o, x)).toBe(s);
    expect(guess(s, x, x)).toBe(s);
    expect(guess(s, x, 'nobody')).toBe(s);
    const once = guess(s, x, y);
    expect(guess(once, x, o)).toBe(once);
    expect(guess(s, x, o, s.deadline)).toBe(s);
    expect(ekipPrivate(s, o)).toMatchObject({ isOwner: true, guess: null });
    expect(ekipPrivate(once, x)).toMatchObject({ isOwner: false, guess: y });
  });

  it('never tells the public who the owner is before the reveal', () => {
    let s = collected(['a', 'b', 'c', 'd']);
    const o = owner(s);
    const [x = '', y = '', z = ''] = others(s);
    s = guess(s, x, y);
    let pub = ekipPublic(s);
    expect(pub.reveal).toBeNull();
    expect(pub).toMatchObject({ answered: 1, expected: 3, total: 8, index: 0 });
    expect(JSON.stringify(pub)).not.toContain(`"owner":"${o}"`);

    s = guess(guess(s, y, o), z, y);
    pub = ekipPublic(s);
    // First the counts only: no pickers (the missing one would be the owner), no points.
    expect(pub.reveal).toEqual({ tally: { [y]: 2, [o]: 1 }, owner: null, guesses: null, points: null });
    expect(Object.values(pub.scores).every((n) => n === 0)).toBe(true);

    expect(ekipTick(s, ctx(s.startedAt + PICKS_MS - 1))).toBe(s);
    s = ekipTick(s, ctx(s.startedAt + PICKS_MS));
    pub = ekipPublic(s);
    expect(pub.reveal?.owner).toBe(o);
    expect(pub.reveal?.guesses).toEqual({ [x]: y, [y]: o, [z]: y });
    expect(pub.reveal?.points).toEqual({ [y]: GUESS_POINTS, [o]: 2 * OWNER_POINTS });
    expect(pub.scores[o]).toBe(400);
    expect(s.deadline).toBe(s.startedAt + OWNER_MS);
  });

  it('does not wait for the owner, or for people who left', () => {
    let s = collected();
    const o = owner(s);
    const [x = '', y = ''] = others(s);
    s = guess(s, x, o);
    expect(ekipSetOnline(s, [o, x], ctx(s.startedAt + 5)).phase).toBe('reveal');
    // Only the owner is here: nobody to wait for, so the clock decides.
    const lonely = ekipSetOnline(collected(), [o], ctx(200_000));
    expect(lonely.phase).toBe('guess');
    expect(ekipPublic(lonely).expected).toBe(0);
    expect(y).not.toBe('');
  });
});

describe('ekipten kim: whole game', () => {
  it('asks every fact and ends with the totals', () => {
    let s = collected(['a', 'b', 'c'], { ...settings, factsPerPlayer: 1 });
    expect(s.deck).toHaveLength(3);
    let asked = 0;
    while (s.phase !== 'done') {
      expect(s.phase).toBe('guess');
      asked += 1;
      for (const id of others(s)) s = guess(s, id, owner(s));
      expect(s.phase).toBe('reveal');
      s = ekipTick(s, ctx(s.deadline));
      expect(s.step).toBe(1);
      s = ekipTick(s, ctx(s.deadline));
    }
    expect(asked).toBe(3);
    // Everyone guessed two facts right and nobody was ever wrong.
    expect(s.scores).toEqual({ a: 1000, b: 1000, c: 1000 });
    expect(ekipPublic(s).reveal?.owner).not.toBeNull();
    expect(ekipTick(s, ctx(10 ** 9))).toBe(s);
    expect(ekipSkip(s, ctx(10 ** 9))).toBe(s);
  });

  it('skips phase by phase and keeps the points', () => {
    let s = write(start(), 'a');
    s = ekipSkip(s, ctx(2000));
    expect(s.phase).toBe('guess');
    expect(owner(s)).toBe('a');
    s = guess(s, 'b', 'c');
    s = ekipSkip(s, ctx(3000));
    expect(s.phase).toBe('reveal');
    s = ekipSkip(s, ctx(4000));
    expect(s.phase).toBe('guess');
    expect(s.index).toBe(1);
    expect(s.scores.a).toBe(OWNER_POINTS);
  });

  it('seats a late player as a guesser', () => {
    let s = collected();
    s = ekipAddPlayer(s, { id: 'n' });
    expect(ekipAddPlayer(s, { id: 'n' })).toBe(s);
    expect(ekipPrivate(s, 'n')).toEqual({ facts: null, isOwner: false, guess: null });
    expect(ekipPrivate(s, 'stranger')).toBeNull();
    s = guess(s, 'n', owner(s));
    expect(s.guesses.n).toBe(owner(s));
    expect(ekipPublic(s).expected).toBe(3);
  });
});
