import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import { countOf, damaInit, damaLose, damaPublic, damaReduce, damaScores, damaTick, legalMoves, parseDamaAction, parseDamaSettings, QUIET_LIMIT, START_BOARD, type DamaState } from './logic';

const ctx = (now = 0) => ({ now, rng: createRng(1) });
const start = (sure = 0): DamaState =>
  damaInit({
    ...ctx(),
    settings: { sure },
    content: { load: () => Promise.resolve(null) },
    players: ['a', 'b'].map((id) => ({ id, name: id, color: '#fff' })),
  });
/** A board from eight rows of text. */
const board = (...rows: string[]) => rows.join('');
const E = '........';
const at = (state: DamaState, b: string, turn: 'm' | 'o' = 'm'): DamaState => ({ ...state, board: b, turn, seen: [turn + b] });
const sq = (r: number, c: number) => r * 8 + c;
const go = (s: DamaState, playerId: string, ...path: number[]) => damaReduce(s, { t: 'oyna', path, playerId }, ctx());

describe('dama rules', () => {
  it('starts with sixteen men each and only forward steps for the front row', () => {
    expect(countOf(START_BOARD, 'm')).toBe(16);
    expect(countOf(START_BOARD, 'o')).toBe(16);
    expect(legalMoves(START_BOARD, 'm')).toHaveLength(8);
    expect(legalMoves(START_BOARD, 'o')).toHaveLength(8);
  });

  it('moves men forward and sideways, never back', () => {
    const b = board(E, E, E, E, '...m....', E, E, 'o.......');
    expect(legalMoves(b, 'm').map((m) => m.path[1]).sort((x, y) => (x ?? 0) - (y ?? 0))).toEqual([sq(3, 3), sq(4, 2), sq(4, 4)]);
  });

  it('forces the capture that takes the most', () => {
    // The man at (4,3) takes two going up; the one at (4,7) could take only one.
    const b = board(E, '...o....', E, '...o...o', '...m...m', E, E, E);
    const moves = legalMoves(b, 'm');
    expect(moves).toHaveLength(1);
    expect(moves[0]?.path).toEqual([sq(4, 3), sq(2, 3), sq(0, 3)]);
    expect(moves[0]?.caps).toEqual([sq(3, 3), sq(1, 3)]);
    expect(moves[0]?.board[sq(0, 3)]).toBe('M');
    expect(countOf(moves[0]?.board ?? '', 'o')).toBe(1);
  });

  it('lets a dama take from afar and land on any free square behind', () => {
    const b = board('M...o...', E, E, E, E, E, E, '.......o');
    const landings = legalMoves(b, 'm').map((m) => m.path[m.path.length - 1]);
    // Landing on the last column would open a second capture, so that is the only legal route.
    expect(legalMoves(b, 'm').every((m) => m.caps.length === 1)).toBe(true);
    expect(landings.sort((x, y) => (x ?? 0) - (y ?? 0))).toEqual([sq(0, 5), sq(0, 6), sq(0, 7)]);
    const deeper = board('M...o...', E, E, E, '.......o', E, E, E);
    expect(legalMoves(deeper, 'm').every((m) => m.caps.length === 2)).toBe(true);
  });

  it('does not turn straight back during a chain', () => {
    // Taking to the right, the piece on the far left is behind and out of reach.
    const b = board(E, E, E, '.o.M.o..', E, E, E, E);
    expect(legalMoves(b, 'm').every((m) => m.caps.length === 1)).toBe(true);
  });
});

describe('dama game', () => {
  it('takes turns and ignores anything illegal', () => {
    const s = start();
    expect(go(s, 'b', sq(2, 0), sq(3, 0))).toBe(s);
    expect(go(s, 'a', sq(5, 0), sq(3, 0))).toBe(s);
    const next = go(s, 'a', sq(5, 0), sq(4, 0));
    expect(next.turn).toBe('o');
    expect(next.last?.path).toEqual([sq(5, 0), sq(4, 0)]);
    expect(go(next, 'a', sq(5, 1), sq(4, 1))).toBe(next);
  });

  it('ends when the last piece is taken, one point to the winner', () => {
    const s = go(at(start(), board(E, E, E, '..o.....', '..m.....', E, E, E)), 'a', sq(4, 2), sq(2, 2));
    expect(s.result).toEqual({ winner: 'a', why: 'tas' });
    expect(damaScores(s)).toEqual({ a: 1, b: 0 });
  });

  it('ends when the side to move is blocked', () => {
    // The lone man at (1,0) is hemmed in once the last gap below it closes.
    const shut = go(at(start(), board('m.......', 'omm.....', 'm.......', E, 'm.......', E, E, E)), 'a', sq(4, 0), sq(3, 0));
    expect(shut.result).toEqual({ winner: 'a', why: 'kilit' });
  });

  it('draws one dama against one dama, and a game that goes nowhere', () => {
    const lone = go(at(start(), board('M.......', E, E, E, E, E, E, '...O....')), 'a', sq(0, 0), sq(1, 0));
    expect(lone.result).toEqual({ winner: null, why: 'yalniz' });

    let s = at(start(), board('MM......', E, E, E, E, E, E, '......OO'));
    for (let i = 0; i < 2 && !s.result; i++) {
      s = go(s, 'a', sq(0, 0), sq(1, 0));
      s = go(s, 'b', sq(7, 7), sq(6, 7));
      s = go(s, 'a', sq(1, 0), sq(0, 0));
      s = go(s, 'b', sq(6, 7), sq(7, 7));
    }
    expect(s.result).toEqual({ winner: null, why: 'tekrar' });
    expect(QUIET_LIMIT).toBeGreaterThan(8);
  });

  it('resigns, agrees a draw and turns one down by playing on', () => {
    const s = start();
    expect(damaReduce(s, { t: 'pes', playerId: 'a' }, ctx()).result).toEqual({ winner: 'b', why: 'pes' });
    const offered = damaReduce(s, { t: 'beraberlik', kabul: true, playerId: 'b' }, ctx());
    expect(offered.offer).toBe('b');
    expect(damaReduce(offered, { t: 'beraberlik', kabul: true, playerId: 'b' }, ctx())).toBe(offered);
    expect(damaReduce(offered, { t: 'beraberlik', kabul: true, playerId: 'a' }, ctx()).result).toEqual({ winner: null, why: 'anlasma' });
    expect(go(offered, 'a', sq(5, 0), sq(4, 0)).offer).toBeNull();
    expect(damaReduce(s, { t: 'pes', playerId: 'izleyici' }, ctx())).toBe(s);
  });

  it('loses on time and when a player leaves', () => {
    const s = start(30);
    expect(damaTick(s, 29_999)).toBe(s);
    expect(damaTick(s, 30_000).result).toEqual({ winner: 'b', why: 'sure' });
    expect(damaTick(start(), 1e9).result).toBeNull();
    expect(damaLose(s, 'b', 'kalkti').result).toEqual({ winner: 'a', why: 'kalkti' });
  });

  it('plays random games to an end without ever breaking', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const rng = createRng(seed);
      let s = start();
      while (!s.result) {
        const moves = legalMoves(s.board, s.turn);
        const move = moves[Math.floor(rng.next() * moves.length)];
        if (!move) throw new Error('a side without moves should have lost');
        const next = go(s, s.turn === 'm' ? 'a' : 'b', ...move.path);
        expect(next).not.toBe(s);
        s = next;
      }
      expect(s.moves).toBeGreaterThan(10);
      expect('seen' in damaPublic(s)).toBe(false);
    }
  });

  it('validates what comes from the network', () => {
    expect(parseDamaAction({ t: 'oyna', path: [1, 2] })).toEqual({ t: 'oyna', path: [1, 2] });
    for (const bad of [null, {}, { t: 'oyna' }, { t: 'oyna', path: [1] }, { t: 'oyna', path: [1, 64] }, { t: 'oyna', path: ['1', 2] }, { t: 'beraberlik' }]) {
      expect(parseDamaAction(bad)).toBeNull();
    }
    expect(parseDamaSettings({ sure: 60 })).toEqual({ sure: 60 });
    expect(parseDamaSettings({ sure: 7 })).toEqual({ sure: 0 });
  });
});
