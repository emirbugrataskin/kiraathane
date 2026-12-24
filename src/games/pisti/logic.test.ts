import { beforeAll, describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import { createMemoryStore } from '../../lib/storage';
import { DesteBellek } from '../shared/kart/bellek';
import { owed, shuffler } from '../shared/kart/deste';
import { kart, rankOf } from '../shared/kart/kartlar';
import { COUNT_MS, parsePistiAction, parsePistiSettings, pistiInit, pistiLose, pistiPoints, pistiReduce, pistiScores, pistiTick, waitingFor, worth, type PistiAction, type PistiState, type Seat } from './logic';

const ctx = (now = 0) => ({ now, rng: createRng(1) });
const start = (hedef = 0, sure = 0): PistiState =>
  pistiInit({ ...ctx(), settings: { hedef, sure }, content: { load: () => Promise.resolve(null) }, players: ['a', 'b'].map((id) => ({ id, name: id, color: '#fff' })) });
const act = (s: PistiState, seat: Seat, a: PistiAction, now = 0) => pistiReduce(s, { ...a, playerId: s.players[seat] }, ctx(now));
const browsers = () => [new DesteBellek(createMemoryStore()), new DesteBellek(createMemoryStore())] as const;

/** What the two browsers do by themselves: shuffle, lock and give up locks until a player is needed. */
function serve(state: PistiState, [a, b]: readonly [DesteBellek, DesteBellek]): PistiState {
  let s = state;
  for (let guard = 0; guard < 50; guard++) {
    const who = shuffler(s.deste);
    const seat = (who ?? ([0, 1] as const).find((x) => owed(s.deste, x).length > 0) ?? null) as Seat | null;
    if (seat === null) return s;
    const mine = seat === 0 ? a : b;
    const action = who !== null ? mine.round(s.deste, seat) : { t: 'kilit' as const, hand: s.deste.hand, k: owed(s.deste, seat).map((p): [number, string] => [p, mine.lock(s.deste, seat, p) ?? '']) };
    if (!action) throw new Error('no action');
    const next = act(s, seat, action);
    if (next === s) throw new Error(`refused ${action.t}`);
    s = next;
  }
  return s;
}

describe('pişti', () => {
  let both: readonly [DesteBellek, DesteBellek];
  let dealt: PistiState;
  beforeAll(() => {
    both = browsers();
    dealt = serve(start(), both);
  });

  it('deals four cards each and opens one that is not a jack', () => {
    expect(dealt.phase).toBe('oyna');
    expect(both[0].hand(dealt.deste, 0).size).toBe(4);
    expect(both[1].hand(dealt.deste, 1).size).toBe(4);
    expect(dealt.pile.length + dealt.closed.length).toBe(4);
    expect(rankOf(dealt.pile.at(-1) ?? 10)).not.toBe(11);
  });

  it('keeps each hand closed to the other browser, and to one with the wrong lock', () => {
    expect(both[0].hand({ ...dealt.deste, names: [...dealt.deste.names].reverse() }, 1).size).toBe(0);
    const p = dealt.hands[0][0] ?? 0;
    const wrong = both[0].lock(dealt.deste, 0, p + 1) ?? '';
    expect(act(dealt, 0, { t: 'oyna', hand: 1, p, k: wrong })).toBe(dealt);
  });

  it('takes only one card, from the hand whose turn it is', () => {
    const p = dealt.hands[1][0] ?? 0;
    expect(act(dealt, 1, { t: 'oyna', hand: 1, p, k: both[1].lock(dealt.deste, 1, p) ?? '' })).toBe(dealt);
    expect(act(dealt, 0, { t: 'oyna', hand: 1, p, k: both[0].lock(dealt.deste, 0, p) ?? '' })).toBe(dealt);
  });

  it('knows a pişti, a jack pişti and a plain jack', () => {
    const [p] = dealt.hands[0];
    const card = both[0].hand(dealt.deste, 0).get(p ?? -1) ?? 0;
    const k = both[0].lock(dealt.deste, 0, p ?? 0) ?? '';
    const same = kart(card < 13 ? 'kupa' : 'sinek', rankOf(card));
    const s = act({ ...dealt, closed: [], pile: [same] }, 0, { t: 'oyna', hand: 1, p: p ?? 0, k });
    expect(s.last).toMatchObject({ card, took: 2, pisti: rankOf(card) === 11 ? 20 : 10 });
    expect(s.pile).toEqual([]);
    expect(s.won[0].kart).toBe(2);
    const more = act({ ...dealt, closed: [], pile: [30, same] }, 0, { t: 'oyna', hand: 1, p: p ?? 0, k });
    expect(more.last).toMatchObject({ took: 3, pisti: 0 });
  });

  it('counts the cards that matter', () => {
    expect([worth(kart('karo', 10)), worth(kart('sinek', 2)), worth(kart('kupa', 1)), worth(kart('maca', 11)), worth(kart('kupa', 10))]).toEqual([3, 2, 1, 1, 0]);
    expect(Array.from({ length: 52 }, (_, c) => worth(c)).reduce((x, y) => x + y, 0)).toBe(13);
    expect(pistiPoints({ kart: 0, puan: 0, pisti: 2, valePisti: 1 })).toBe(40);
  });

  it('plays a whole deal: every card is won and every point is counted', () => {
    const rng = createRng(5);
    const pair = browsers();
    let s = serve(start(51), pair);
    for (let i = 0; i < 48; i++) {
      const seat = s.turn;
      const p = rng.pick(s.hands[seat]);
      const next = act(s, seat, { t: 'oyna', hand: 1, p, k: pair[seat].lock(s.deste, seat, p) ?? '' });
      expect(next).not.toBe(s);
      expect(pair[other(seat)].honest(next.deste, next.shown)).toBe(true);
      s = serve(next, pair);
    }
    expect(s.phase).toBe('sayim');
    expect(s.won[0].kart + s.won[1].kart).toBe(52);
    expect(s.won[0].puan + s.won[1].puan).toBe(13);
    const extra = s.won.reduce((sum, k) => sum + pistiPoints(k), 0) + (s.won[0].kart === 26 ? 0 : 3);
    expect(s.totals[0] + s.totals[1]).toBe(13 + extra);
    // The next deal starts with the other player, from a new deck.
    if (!s.result) {
      const next = pistiTick(s, COUNT_MS);
      expect(next).toMatchObject({ phase: 'kar', first: 1, turn: 1 });
      const again = serve(next, pair);
      expect(again.phase).toBe('oyna');
      expect(again.deste.d).not.toEqual(s.deste.d);
    }
  });

  it('notices a deck that was changed under the cards', () => {
    const me = new DesteBellek(createMemoryStore());
    expect(me.honest(dealt.deste, dealt.shown)).toBe(true);
    const lie = dealt.shown.map((o) => ({ ...o, card: (o.card + 1) % 52 }));
    expect(me.honest(dealt.deste, lie)).toBe(false);
  });

  it('hurries whoever owes something', () => {
    const s = { ...dealt, deadline: 1000 };
    expect(waitingFor(s)).toBe(0);
    expect(pistiTick(s, 999)).toBe(s);
    expect(pistiTick(s, 1000).result).toEqual({ winner: 'b', why: 'sure' });
    expect(pistiScores(pistiLose(s, 'b', 'pes'))).toEqual({ a: 1, b: 0 });
  });

  it('parses only well formed input', () => {
    for (const bad of [null, { t: 'oyna', hand: 1, p: 1, k: 'x' }, { t: 'devam' }, { t: 'kar', hand: 1, pass: 0, name: 'x', d: [] }, { t: 'kilit', hand: 1, k: [[1]] }]) expect(parsePistiAction(bad)).toBeNull();
    expect(parsePistiSettings({ hedef: 7 })).toEqual({ hedef: 51, sure: 0 });
  });
});

const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);
