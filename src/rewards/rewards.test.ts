import { describe, expect, it } from 'vitest';
import { GAME_PUL, WELCOME_PUL } from './catalog';
import { gameRewards, parseLedger, places, tournamentRewards, type LedgerEvent } from './rules';
import { applyChange, changeFor, newKese, parseKese } from './wallet';

const names = (id: string) => ({ a: 'Ali', b: 'Ayşe', c: 'Can' })[id] ?? id;

describe('rewards rules', () => {
  it('ranks with shared places', () => {
    expect(places({ a: 10, b: 30, c: 10, d: 5 })).toEqual({ b: 1, a: 2, c: 2, d: 4 });
  });

  it('pays the podium more and everyone something', () => {
    const r = gameRewards({ a: 900, b: 500, c: 100, d: 0 });
    expect(r.pul).toEqual({ a: GAME_PUL.first, b: GAME_PUL.second, c: GAME_PUL.third, d: GAME_PUL.played });
  });

  it('pays a solo game only for playing', () => {
    expect(gameRewards({ a: 900 }).pul).toEqual({ a: GAME_PUL.played });
  });

  it('gives trophies to the top three of the tournament, ties share', () => {
    const r = tournamentRewards({ a: 100, b: 100, c: 50, d: 10, e: 0 });
    expect(r?.kupa).toEqual({ a: 'tabak', b: 'tabak', c: 'kasik' });
    expect(tournamentRewards({ a: 100 })).toBeNull();
  });

  it('drops malformed ledger entries', () => {
    expect(parseLedger([{ n: 1, t: 'ikram', from: 'a', to: 'b', item: 'simit' }, { n: 2, t: 'x' }, null])).toHaveLength(1);
  });
});

describe('kese', () => {
  it('starts with a welcome bonus and survives a round trip', () => {
    const k = newKese();
    expect(k.pul).toBe(WELCOME_PUL);
    expect(parseKese(JSON.parse(JSON.stringify(k)))).toEqual(k);
    expect(parseKese({ v: 2 })).toBeNull();
  });

  it('applies each ledger entry exactly once', () => {
    const ev: LedgerEvent = { n: 1, t: 'oyun', gameId: 'ping', place: { a: 1, b: 2 }, pul: { a: 10, b: 6 } };
    let k = newKese();
    k = applyChange(k, 'T#1', changeFor(ev, 'a', names), 0);
    const again = applyChange(k, 'T#1', changeFor(ev, 'a', names), 0);
    expect(again).toBe(k);
    expect(k.pul).toBe(WELCOME_PUL + 10);
    expect(k.games).toBe(1);
  });

  it('moves pul from the giver and the treat to the receiver', () => {
    const ev: LedgerEvent = { n: 2, t: 'ikram', from: 'a', to: 'b', item: 'simit' };
    const giver = applyChange(newKese(), 'T#2', changeFor(ev, 'a', names), 0);
    const taker = applyChange(newKese(), 'T#2', changeFor(ev, 'b', names), 0);
    expect(giver.pul).toBe(WELCOME_PUL - 3);
    expect(taker.pul).toBe(WELCOME_PUL);
    expect(taker.alinan.simit).toBe(1);
    expect(taker.log[0]?.text).toBe('Ali sana bir simit ısmarladı');
    expect(changeFor(ev, 'c', names)).toBeNull();
  });

  it('puts a trophy on the shelf', () => {
    const ev: LedgerEvent = { n: 3, t: 'turnuva', games: 3, place: { a: 1 }, kupa: { a: 'tabak' }, pul: { a: 25 } };
    const k = applyChange(newKese(), 'T#3', changeFor(ev, 'a', names), 0);
    expect(k.kupa.tabak).toBe(1);
    expect(k.pul).toBe(WELCOME_PUL + 25);
  });
});
