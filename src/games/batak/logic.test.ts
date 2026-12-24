import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import { createMemoryStore } from '../../lib/storage';
import { DesteBellek } from '../shared/kart/bellek';
import { owed, shuffler } from '../shared/kart/deste';
import { kart } from '../shared/kart/kartlar';
import { handPoints, legalCards, ruleBreaker, winnerOf } from './kural';
import { batakInit, batakLose, batakReduce, batakScores, batakTick, COUNT_MS, GRACE_MS, parseBatakAction, parseBatakSettings, waitingFor, type BatakAction, type BatakState } from './logic';

const ctx = (now = 0) => ({ now, rng: createRng(1) });
const start = (sure = 0): BatakState =>
  batakInit({ ...ctx(), settings: { el: 4, sure }, content: { load: () => Promise.resolve(null) }, players: ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id, color: '#fff' })) });
const act = (s: BatakState, seat: number, a: BatakAction, now = 0) => batakReduce(s, { ...a, playerId: s.players[seat] ?? '' }, ctx(now));

function serve(state: BatakState, browsers: DesteBellek[]): BatakState {
  let s = state;
  for (let guard = 0; guard < 40; guard++) {
    const who = shuffler(s.deste);
    const seat = who ?? [0, 1, 2, 3].find((x) => owed(s.deste, x).length > 0);
    if (seat === undefined) return s;
    const mine = browsers[seat];
    const action = who !== null ? mine?.round(s.deste, seat) : { t: 'kilit' as const, hand: s.deste.hand, k: owed(s.deste, seat).map((p): [number, string] => [p, mine?.lock(s.deste, seat, p) ?? '']) };
    if (!action) throw new Error('no action');
    const next = act(s, seat, action);
    if (next === s) throw new Error(`refused ${action.t}`);
    s = next;
  }
  return s;
}
const bidding = (sure = 0): BatakState => ({ ...start(sure), phase: 'ihale' });
const say = (s: BatakState, ...bids: number[]) => bids.reduce((x, n) => act(x, x.turn, { t: 'ihale', hand: 1, n }), s);

describe('batak kuralları', () => {
  const [s3, s9, sA] = [kart('sinek', 3), kart('sinek', 9), kart('sinek', 1)];
  const [m2, m5, mK] = [kart('maca', 2), kart('maca', 5), kart('maca', 13)];
  const [k7, k8] = [kart('karo', 7), kart('karo', 8)];

  it('follows suit and goes over when it can', () => {
    expect(legalCards([s3, sA, m2], [s9], 'maca', false)).toEqual([sA]);
    expect(legalCards([s3, m2], [s9], 'maca', false)).toEqual([s3]);
    // Trumped already: no need to go over.
    expect(legalCards([s3, sA], [s9, m2], 'maca', true)).toEqual([s3, sA]);
  });

  it('trumps without the suit, over the highest trump when it can', () => {
    expect(legalCards([k7, m2, mK], [s9], 'maca', false)).toEqual([m2, mK]);
    expect(legalCards([k7, m2, mK], [s9, m5], 'maca', true)).toEqual([mK]);
    expect(legalCards([k7, m2], [s9, m5], 'maca', true)).toEqual([m2]);
    expect(legalCards([k7, k8], [s9], 'maca', false)).toEqual([k7, k8]);
  });

  it('does not lead trumps before one has fallen', () => {
    expect(legalCards([k7, m2], [], 'maca', false)).toEqual([k7]);
    expect(legalCards([m5, m2], [], 'maca', false)).toEqual([m5, m2]);
    expect(legalCards([k7, m2], [], 'maca', true)).toEqual([k7, m2]);
  });

  it('gives the trick to the highest trump, else to the highest of the suit', () => {
    expect(winnerOf([s9, sA, k8, s3], 'maca')).toBe(1);
    expect(winnerOf([s9, sA, m2, s3], 'maca')).toBe(2);
  });

  it('finds a card that should not have been played once the hand is over', () => {
    const fair = [
      { first: 0, cards: [s9, sA, k7, k8] },
      { first: 1, cards: [m2, kart('karo', 2), kart('karo', 3), s3] },
    ];
    expect(ruleBreaker(fair, 'maca')).toBeNull();
    // Seat 1 threw a diamond on the club led, and had a club after all.
    const foul = [
      { first: 0, cards: [s9, k7, kart('kupa', 4), kart('kupa', 5)] },
      { first: 0, cards: [s3, sA, kart('kupa', 6), kart('kupa', 7)] },
    ];
    expect(ruleBreaker(foul, 'maca')).toBe(1);
  });

  it('counts: bid won or lost, a point a trick, and the bid lost without one', () => {
    expect(handPoints([7, 4, 2, 0], 0, 7, null)).toEqual([7, 4, 2, -7]);
    expect(handPoints([6, 4, 2, 1], 0, 7, null)).toEqual([-7, 4, 2, 1]);
    expect(handPoints([6, 7, 0, 0], 0, 7, 1)).toEqual([7, -7, 0, 0]);
  });
});

describe('batak', () => {
  it('sells to the highest bidder', () => {
    const s = say(bidding(), 5, 0, 7, 0);
    expect(s).toMatchObject({ phase: 'koz', bidder: 2, bid: 7, turn: 2 });
    expect(act(s, 1, { t: 'koz', hand: 1, tur: 'kupa' })).toBe(s);
    expect(act(s, 2, { t: 'koz', hand: 1, tur: 'kupa' })).toMatchObject({ phase: 'oyna', koz: 'kupa', turn: 2 });
  });

  it('refuses a bid that is not higher, and gives four to the first when all pass', () => {
    const s = say(bidding(), 6);
    expect(act(s, 1, { t: 'ihale', hand: 1, n: 6 })).toBe(s);
    expect(act(bidding(), 0, { t: 'ihale', hand: 1, n: 4 }).bids[0]).toBeNull();
    expect(say(bidding(), 0, 0, 0, 0)).toMatchObject({ phase: 'koz', bidder: 0, bid: 4 });
    expect(say(bidding(), 13)).toMatchObject({ phase: 'koz', bidder: 0, bid: 13 });
  });

  it('plays a whole hand on a locked deck and goes on to the next', () => {
    const browsers = [0, 1, 2, 3].map(() => new DesteBellek(createMemoryStore()));
    let s = serve(start(), browsers);
    expect(s.phase).toBe('ihale');
    expect(browsers.map((b, i) => b.hand(s.deste, i).size)).toEqual([13, 13, 13, 13]);
    s = act(say(s, 0, 5, 0, 0), 1, { t: 'koz', hand: 1, tur: 'maca' });
    for (let n = 0; n < 52; n++) {
      const seat = s.turn;
      const mine = browsers[seat]?.hand(s.deste, seat) ?? new Map<number, number>();
      const card = legalCards([...mine.values()], s.trick.cards, 'maca', s.broken)[0];
      const p = [...mine].find(([, c]) => c === card)?.[0] ?? -1;
      const next = act(s, seat, { t: 'oyna', hand: 1, p, k: browsers[seat]?.lock(s.deste, seat, p) ?? '' });
      expect(next).not.toBe(s);
      s = next;
    }
    expect(s).toMatchObject({ phase: 'sayim', cheat: null, result: null });
    expect(s.took.reduce((a, b) => a + b)).toBe(13);
    expect(s.totals).toEqual(s.count);
    expect(browsers.every((b) => b.honest(s.deste, s.shown))).toBe(true);
    const next = batakTick(s, COUNT_MS);
    expect(next).toMatchObject({ phase: 'kar', first: 1, turn: 1, count: null });
    expect(next.deste.hand).toBe(2);
    expect(next.totals).toEqual(s.totals);
  }, 20_000);

  it('passes for a late bidder, and drops a player who is gone for good', () => {
    const s = { ...bidding(30), deadline: 30_000 };
    expect(batakTick(s, 29_999)).toBe(s);
    expect(batakTick(s, 30_000)).toMatchObject({ turn: 1, bids: [0, null, null, null] });
    const play: BatakState = { ...s, phase: 'oyna', koz: 'maca', turn: 2, totals: [3, 9, 20, 1] };
    expect(batakTick(play, 30_000)).toBe(play);
    expect(waitingFor(play)).toBe(2);
    const over = batakTick(play, 30_000 + GRACE_MS);
    expect(over.result).toEqual({ winners: ['b'], why: 'sure' });
    expect(batakScores(over)).toEqual({ a: 0, b: 1, c: 0, d: 0 });
    expect(batakLose(over, 'a', 'kalkti')).toBe(over);
  });

  it('reads only well-formed actions and settings', () => {
    expect(parseBatakAction({ t: 'ihale', hand: 1, n: 5, x: 1 })).toEqual({ t: 'ihale', hand: 1, n: 5 });
    expect(parseBatakAction({ t: 'koz', hand: 1, tur: 'joker' })).toBeNull();
    expect(parseBatakAction({ t: 'oyna', hand: 1, p: 3, k: 'x' })).toBeNull();
    expect(parseBatakAction({ t: 'ihale', n: 5 })).toBeNull();
    expect(parseBatakSettings({ el: 5, sure: 30 })).toEqual({ el: 4, sure: 30 });
  });
});
