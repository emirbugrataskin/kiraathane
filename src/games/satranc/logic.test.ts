import type { Square } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import {
  lead, legalMoves, parseSatrancAction, parseSatrancSettings, satrancInit, satrancLose, satrancPublic, satrancReduce, satrancScores, satrancTick, squaresOf, START_FEN,
  type SatrancState, type Terfi,
} from './logic';

const ctx = (now = 0) => ({ now, rng: createRng(1) });
const start = (sure = 0): SatrancState =>
  satrancInit({ ...ctx(), settings: { sure }, content: { load: () => Promise.resolve(null) }, players: ['a', 'b'].map((id) => ({ id, name: id, color: '#fff' })) });
/** Plays "e2e4 e7e5 …", each side in turn; a fifth letter is the promotion. */
const go = (s: SatrancState, text: string, now = 0) =>
  text.split(' ').reduce(
    (at, m) => satrancReduce(at, { t: 'oyna', from: m.slice(0, 2) as Square, to: m.slice(2, 4) as Square, ...(m[4] ? { terfi: m[4] as Terfi } : {}), playerId: at.turn === 'w' ? 'a' : 'b' }, ctx(now)),
    s,
  );
const at = (fen: string, extra: Partial<SatrancState> = {}): SatrancState => ({ ...start(), fen, turn: fen.split(' ')[1] as 'w' | 'b', seen: [], ...extra });

describe('satranç', () => {
  it('lets only the side to move play, and only legal moves', () => {
    const s = start();
    expect(satrancReduce(s, { t: 'oyna', from: 'e7', to: 'e5', playerId: 'b' }, ctx())).toBe(s);
    expect(go(s, 'e2e5')).toBe(s);
    expect(go(s, 'e2e4').turn).toBe('b');
    expect(legalMoves(START_FEN)).toHaveLength(20);
  });

  it('ends with mate, and the winner gets the point', () => {
    const s = go(start(), 'f2f3 e7e5 g2g4 d8h4');
    expect(s.result).toEqual({ winner: 'b', why: 'mat' });
    expect(s.check).toBe(true);
    expect(satrancScores(s)).toEqual({ a: 0, b: 1 });
    expect(go(s, 'e2e4')).toBe(s);
  });

  it('castles, takes en passant and promotes to the chosen piece', () => {
    expect(go(start(), 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 e1g1').last).toMatchObject({ rok: true, to: 'g1' });
    expect(go(start(), 'e2e4 a7a6 e4e5 d7d5 e5d6').last?.took).toBe(true);
    const pawn = at('8/P6k/8/8/8/8/7K/8 w - - 0 1');
    expect(go(pawn, 'a7a8')).toBe(pawn);
    expect(squaresOf(go(pawn, 'a7a8n').fen)[0]).toBe('N');
  });

  it('knows the draws', () => {
    expect(go(at('7k/5Q2/8/8/8/8/8/K7 w - - 0 1'), 'f7g6 h8g8 g6f6 g8h7 f6f7 h7h8 a1b1').result?.why).toBe('pat');
    expect(go(at('7k/8/8/8/8/8/1p6/K7 w - - 0 1'), 'a1b2').result?.why).toBe('yetersiz');
    expect(go(start(), 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8').result?.why).toBe('tekrar');
    expect(go(at('7k/8/8/8/8/8/R7/K7 w - - 99 80'), 'a2a3').result?.why).toBe('elli');
    const offer = satrancReduce(start(), { t: 'beraberlik', kabul: true, playerId: 'a' }, ctx());
    expect(satrancReduce(offer, { t: 'beraberlik', kabul: true, playerId: 'a' }, ctx())).toBe(offer);
    expect(satrancReduce(offer, { t: 'beraberlik', kabul: true, playerId: 'b' }, ctx()).result).toEqual({ winner: null, why: 'anlasma' });
  });

  it('runs a clock for each side', () => {
    const one = go(start(5), 'e2e4', 60_000);
    expect(one.left).toEqual([240_000, 300_000]);
    expect(one.deadline).toBe(360_000);
    expect(satrancTick(one, 359_999)).toBe(one);
    expect(satrancTick(one, 360_000).result).toEqual({ winner: 'a', why: 'sure' });
    const bare = at('7k/8/8/8/8/8/R7/K7 w - - 0 1', { left: [1000, 1000], deadline: 1000 });
    expect(satrancTick(bare, 1000).result).toEqual({ winner: null, why: 'yetersiz' });
    expect(satrancTick(start(), 1e9).result).toBeNull();
  });

  it('gives the game to the rival of whoever leaves', () => {
    expect(satrancLose(start(), 'a', 'kalkti').result).toEqual({ winner: 'b', why: 'kalkti' });
  });

  it('counts material and keeps its history to itself', () => {
    expect(lead(START_FEN, 'w')).toBe(0);
    expect(lead('7k/8/8/8/8/8/R7/K7 w - - 0 1', 'b')).toBe(-5);
    expect('seen' in satrancPublic(start())).toBe(false);
    expect(squaresOf('<b>')).toEqual(squaresOf(START_FEN));
  });

  it('parses only well formed input', () => {
    expect(parseSatrancAction({ t: 'oyna', from: 'a7', to: 'a8', terfi: 'q' })).toEqual({ t: 'oyna', from: 'a7', to: 'a8', terfi: 'q' });
    for (const bad of [null, { t: 'oyna', from: 'i1', to: 'a1' }, { t: 'oyna', from: 'a7', to: 'a8', terfi: 'k' }, { t: 'beraberlik' }]) expect(parseSatrancAction(bad)).toBeNull();
    expect(parseSatrancSettings({ sure: 7 })).toEqual({ sure: 0 });
  });
});
