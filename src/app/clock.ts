import { useEffect, useMemo, useState } from 'react';
import type { Clock } from '../games/types';
import type { RoomView } from '../room/types';

/**
 * Game time as this client estimates it: the host's wall clock minus all paused time,
 * standing still during a pause. Deadlines in a game's public view are in this time.
 */
export function useGameClock(view: RoomView): Clock {
  const offset = view.clockOffset;
  const pausedAt = view.pub?.game?.pausedAt ?? null;
  const pausedTotal = view.pub?.game?.pausedTotal ?? 0;
  return useMemo<Clock>(
    () => ({ now: () => (pausedAt ?? Date.now() + offset) - pausedTotal }),
    [offset, pausedAt, pausedTotal],
  );
}

/** Re-render on an interval with the clock's current time (for countdowns). */
export function useNow(clock: Clock, intervalMs = 200): number {
  const [now, setNow] = useState(() => clock.now());
  useEffect(() => {
    const update = () => setNow(clock.now());
    const kickoff = setTimeout(update, 0);
    const timer = setInterval(update, intervalMs);
    return () => {
      clearTimeout(kickoff);
      clearInterval(timer);
    };
  }, [clock, intervalMs]);
  return now;
}

/** Whole seconds left until `deadline`, never negative. */
export function secondsLeft(deadline: number, now: number): number {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}
