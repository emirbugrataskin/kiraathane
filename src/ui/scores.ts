import type { PlayerId } from '../games/types';
import type { PublicPlayer } from '../room/types';

export interface ScoreRow {
  player: PublicPlayer;
  score: number;
  /** 1-based rank; players with equal scores share a place. */
  place: number;
  /** Points gained in the game that just ended, if any. */
  delta?: number;
}

export function rankScores(players: PublicPlayer[], scores: Record<PlayerId, number>, deltas?: Record<PlayerId, number> | null): ScoreRow[] {
  const sorted = players
    .map((player) => ({ player, score: scores[player.id] ?? 0, delta: deltas ? deltas[player.id] : undefined }))
    .sort((a, b) => b.score - a.score || a.player.name.localeCompare(b.player.name, 'tr'));
  const rows: ScoreRow[] = [];
  for (const [index, row] of sorted.entries()) {
    const above = rows[index - 1];
    rows.push({ ...row, place: above && above.score === row.score ? above.place : index + 1 });
  }
  return rows;
}

export const formatScore = (n: number): string => n.toLocaleString('tr-TR');
