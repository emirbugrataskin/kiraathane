import { describe, expect, it } from 'vitest';
import type { PublicRoomState } from '../../room/types';
import { tallyVotes } from './voteTally';

const player = (id: string) => ({ id, name: id, color: '#fff', online: true });

describe('tallyVotes', () => {
  it('counts seated voters per game and finds the favourite, ties included', () => {
    const pub = { players: ['a', 'b', 'c', 'd'].map(player), votes: { a: 'x', b: 'y', c: 'x', gone: 'y' } } as unknown as PublicRoomState;
    const t = tallyVotes(pub);
    expect(t.byGame.get('x')?.map((p) => p.id)).toEqual(['a', 'c']);
    expect(t.leaders).toEqual(['x']);
    expect(t.total).toBe(3);
    const tie = tallyVotes({ ...pub, votes: { a: 'x', b: 'y' } });
    expect(tie.leaders.sort()).toEqual(['x', 'y']);
    expect(tallyVotes({ ...pub, votes: undefined }).leaders).toEqual([]);
  });
});
