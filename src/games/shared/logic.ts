import type { PlayerId } from '../types';

/** Read a numeric setting: rounded and kept inside [min, max]; `fallback` when it is not a number. */
export const clampInt = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

/**
 * "Has everyone answered?" for the people who are actually at the table.
 * `expected` narrows who is asked (e.g. everyone but the owner of a fact). When nobody who is
 * asked is here, the answer is no: the phase then simply runs to its deadline.
 */
export function everyoneHere(
  players: readonly PlayerId[],
  online: readonly PlayerId[],
  done: (id: PlayerId) => boolean,
  expected: (id: PlayerId) => boolean = () => true,
): boolean {
  const here = players.filter((id) => online.includes(id) && expected(id));
  return here.length > 0 && here.every(done);
}

/** Add `points` to a score table without touching the original. */
export function addScores(scores: Record<PlayerId, number>, points: Record<PlayerId, number>): Record<PlayerId, number> {
  const next = { ...scores };
  for (const [id, p] of Object.entries(points)) next[id] = (next[id] ?? 0) + p;
  return next;
}
