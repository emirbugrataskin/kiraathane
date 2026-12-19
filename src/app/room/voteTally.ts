import type { PublicPlayer, PublicRoomState } from '../../room/types';

export interface VoteTally {
  /** Voters per game id, in seating order. */
  byGame: Map<string, PublicPlayer[]>;
  /** The game(s) with the most votes; empty while nobody has voted. */
  leaders: string[];
  top: number;
  total: number;
}

export function tallyVotes(pub: PublicRoomState): VoteTally {
  const votes = pub.votes ?? {};
  const byGame = new Map<string, PublicPlayer[]>();
  for (const p of pub.players) {
    const gameId = votes[p.id];
    if (!gameId) continue;
    byGame.set(gameId, [...(byGame.get(gameId) ?? []), p]);
  }
  let top = 0;
  for (const voters of byGame.values()) top = Math.max(top, voters.length);
  const leaders = top > 0 ? [...byGame].filter(([, v]) => v.length === top).map(([id]) => id) : [];
  return { byGame, leaders, top, total: [...byGame.values()].reduce((n, v) => n + v.length, 0) };
}
