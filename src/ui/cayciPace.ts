/** How the çaycı moves: he walks, starts running once a third of the time is left, and stops at zero. */
export type CayciPace = 'walk' | 'run' | 'stop';

export function cayciPace(leftMs: number, totalMs: number): CayciPace {
  if (leftMs <= 0) return 'stop';
  return leftMs * 3 <= Math.max(1, totalMs) ? 'run' : 'walk';
}
