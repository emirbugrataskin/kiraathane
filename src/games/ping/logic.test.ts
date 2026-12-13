import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import type { ContentLoader } from '../types';
import {
  pingAddPlayer,
  pingInit,
  pingPrivate,
  pingPublic,
  pingReduce,
  pingSetOnline,
  pingTick,
  parsePingAction,
  parsePingSettings,
} from './logic';

const content: ContentLoader = { load: () => Promise.resolve(null) };
const players = ['a', 'b', 'c'].map((id) => ({ id, name: id, color: '#fff' }));
const start = () => pingInit({ players, settings: { rounds: 2, secondsPerRound: 10 }, rng: createRng(1), now: 1000, content });
const ctx = (now: number) => ({ now, rng: createRng(2) });

describe('ping', () => {
  it('plays a full game: faster presses score more, rounds advance when all pressed', () => {
    let s = start();
    s = pingReduce(s, { type: 'ping', playerId: 'a' }, ctx(1000));
    s = pingReduce(s, { type: 'ping', playerId: 'b' }, ctx(6000));
    expect(s.round).toBe(1);
    expect(pingPublic(s).pressed.sort()).toEqual(['a', 'b']);
    s = pingReduce(s, { type: 'ping', playerId: 'c' }, ctx(10999));
    expect(s.round).toBe(2);
    expect(s.scores).toEqual({ a: 100, b: 50, c: 10 });

    for (const id of ['a', 'b', 'c']) s = pingReduce(s, { type: 'ping', playerId: id }, ctx(11000));
    expect(s.done).toBe(true);
    expect(s.scores.a).toBe(200);
  });

  it('ignores double presses, strangers and late presses', () => {
    let s = start();
    s = pingReduce(s, { type: 'ping', playerId: 'a' }, ctx(2000));
    const again = pingReduce(s, { type: 'ping', playerId: 'a' }, ctx(3000));
    expect(again).toBe(s);
    expect(pingReduce(s, { type: 'ping', playerId: 'zzz' }, ctx(3000))).toBe(s);
    expect(pingReduce(s, { type: 'ping', playerId: 'b' }, ctx(11000))).toBe(s);
  });

  it('advances on the deadline even if nobody pressed', () => {
    let s = start();
    expect(pingTick(s, 10999)).toBe(s);
    s = pingTick(s, 11000);
    expect(s.round).toBe(2);
    s = pingTick(s, 21000);
    expect(s.done).toBe(true);
  });

  it('does not wait for a player who dropped out', () => {
    let s = start();
    s = pingReduce(s, { type: 'ping', playerId: 'a' }, ctx(2000));
    s = pingReduce(s, { type: 'ping', playerId: 'b' }, ctx(2000));
    expect(s.round).toBe(1);
    s = pingSetOnline(s, ['a', 'b'], ctx(2500));
    expect(s.round).toBe(2);
  });

  it('lets a late joiner in with zero points and their own private view', () => {
    let s = start();
    s = pingAddPlayer(s, { id: 'd' }, ctx(2000));
    expect(s.scores.d).toBe(0);
    expect(pingPrivate(s, 'd')?.lucky).toBeGreaterThan(0);
    expect(pingPrivate(s, 'nobody')).toBeNull();
  });

  it('validates actions and settings', () => {
    expect(parsePingAction({ type: 'ping', extra: 1 })).toEqual({ type: 'ping' });
    expect(parsePingAction({ type: 'pong' })).toBeNull();
    expect(parsePingAction('ping')).toBeNull();
    expect(parsePingSettings({ rounds: 999, secondsPerRound: 'x' })).toEqual({ rounds: 10, secondsPerRound: 8 });
  });
});
