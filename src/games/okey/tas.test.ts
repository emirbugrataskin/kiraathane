import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import { ciftler, enIyi, islenir, okeyOf, okuSira, perOf, tasOf } from './tas';

const [S, K, M, Y] = [0, 1, 2, 3];
// Yellow 8 turned up: yellow 9 is the okey.
const okey = okeyOf(tasOf(S, 8));
const W = tasOf(S, 9);
const W2 = tasOf(S, 9, 1);
const FAKE = 104;
const run = (renk: number, ...n: number[]) => n.map((x) => tasOf(renk, x));

describe('okey taşları', () => {
  it('takes the next number as okey, and one after thirteen', () => {
    expect(okey).toEqual({ renk: S, sayi: 9 });
    expect(okeyOf(tasOf(M, 13))).toEqual({ renk: M, sayi: 1 });
  });

  it('knows runs, sets and pairs', () => {
    expect(perOf(run(K, 4, 5, 6), okey, false)).toEqual({ tur: 'seri', deger: 15 });
    expect(perOf(run(K, 4, 5, 7), okey, false)).toBeNull();
    expect(perOf([tasOf(K, 4), tasOf(K, 5), tasOf(M, 6)], okey, false)).toBeNull();
    expect(perOf([tasOf(S, 7), tasOf(K, 7), tasOf(Y, 7)], okey, false)).toEqual({ tur: 'ayni', deger: 21 });
    expect(perOf([tasOf(S, 7), tasOf(K, 7), tasOf(K, 7, 1)], okey, false)).toBeNull();
    expect(perOf([tasOf(M, 7), tasOf(M, 7, 1)], okey, false)).toEqual({ tur: 'cift', deger: 14 });
  });

  it('closes a run with a one after thirteen only where that is allowed', () => {
    expect(perOf(run(K, 12, 13, 1), okey, true)?.tur).toBe('seri');
    expect(perOf(run(K, 12, 13, 1), okey, false)).toBeNull();
    expect(perOf(run(K, 13, 1, 2), okey, true)).toBeNull();
  });

  it('lets the okey stand for anything, and the false one for the okey only', () => {
    expect(perOf([tasOf(K, 4), W, tasOf(K, 6)], okey, false)).toEqual({ tur: 'seri', deger: 15 });
    expect(perOf([tasOf(K, 12), tasOf(K, 13), W], okey, false)).toBeNull();
    expect(perOf([W, tasOf(K, 12), tasOf(K, 13)], okey, false)).toEqual({ tur: 'seri', deger: 36 });
    expect(perOf([tasOf(S, 8), FAKE, tasOf(S, 10)], okey, false)).toEqual({ tur: 'seri', deger: 27 });
    expect(perOf([tasOf(K, 4), FAKE, tasOf(K, 6)], okey, false)).toBeNull();
    expect(perOf([W, W2], okey, false)?.tur).toBe('cift');
  });

  it('adds to a group on the table at the right end', () => {
    expect(islenir(run(K, 4, 5, 6), tasOf(K, 7), okey)).toBe('son');
    expect(islenir(run(K, 4, 5, 6), tasOf(K, 3), okey)).toBe('bas');
    expect(islenir(run(K, 4, 5, 6), tasOf(K, 8), okey)).toBeNull();
    expect(islenir([tasOf(S, 7), tasOf(K, 7), tasOf(Y, 7)], tasOf(M, 7), okey)).toBe('son');
    expect(islenir([tasOf(M, 7), tasOf(M, 7, 1)], tasOf(M, 7), okey)).toBeNull();
  });

  it('reads groups that touch each other on the rack', () => {
    const row = [...run(K, 4, 5, 6), ...run(M, 11, 12, 13), tasOf(Y, 2)];
    expect(okuSira(row, okey, { cift: false, donus: false, points: true }).map((p) => [p.from, p.to])).toEqual([[0, 3], [3, 6]]);
    expect(okuSira(run(K, 6, 5, 4), okey, { cift: false, donus: false, points: true })).toHaveLength(1);
  });

  it('finds the whole hand when there is one', () => {
    // A set that shares its numbers with two runs, an okey, and 12-13-1.
    const hand = [...run(K, 5, 6, 7), tasOf(K, 7, 1), tasOf(M, 7), tasOf(Y, 7), ...run(M, 10, 11), W, tasOf(M, 13), ...run(Y, 12, 13, 1), tasOf(S, 2)];
    const groups = enIyi(hand, okey, { donus: true, points: false });
    expect(groups.flat()).toHaveLength(13);
    expect(groups.every((g) => perOf(g, okey, true))).toBe(true);
  });

  it('arranges any hand into valid groups, quickly', () => {
    const rng = createRng(7);
    const started = Date.now();
    for (let i = 0; i < 60; i++) {
      const pack = Array.from({ length: 106 }, (_, t) => t);
      for (let j = 105; j > 0; j--) {
        const k = rng.int(j + 1);
        [pack[j], pack[k]] = [pack[k] ?? 0, pack[j] ?? 0];
      }
      const hand = pack.slice(0, 22);
      const groups = enIyi(hand, okey, { donus: false, points: i % 2 === 0 });
      expect(groups.every((g) => g.length >= 3 && perOf(g, okey, false))).toBe(true);
      expect(new Set(groups.flat()).size).toBe(groups.flat().length);
      expect(groups.flat().every((t) => hand.includes(t))).toBe(true);
    }
    expect(Date.now() - started).toBeLessThan(6000);
  });

  it('pairs tiles, completing singles with okeys', () => {
    expect(ciftler([tasOf(M, 7), tasOf(M, 7, 1), tasOf(K, 3), tasOf(K, 12), W], okey)).toEqual([[tasOf(M, 7), tasOf(M, 7, 1)], [tasOf(K, 12), W]]);
  });
});
