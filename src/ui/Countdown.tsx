import { secondsLeft, useNow } from '../app/clock';
import type { Clock } from '../games/types';

/** Seconds left until a deadline, in tabular figures. Pulses for the last five seconds. */
export function Countdown({ deadline, clock, className = '' }: { deadline: number; clock: Clock; className?: string }) {
  const now = useNow(clock);
  const left = secondsLeft(deadline, now);
  return (
    <span
      role="timer"
      aria-label={`Kalan süre ${left} saniye`}
      className={`num whitespace-nowrap ${left <= 5 && left > 0 ? 'animate-pulse-soft' : ''} ${className}`}
    >
      {left}
      <span aria-hidden="true"> sn</span>
    </span>
  );
}

/** A thin bar that empties as the deadline approaches. */
export function TimeBar({ startedAt, deadline, clock }: { startedAt: number; deadline: number; clock: Clock }) {
  const now = useNow(clock, 100);
  const total = Math.max(1, deadline - startedAt);
  const ratio = Math.min(1, Math.max(0, (deadline - now) / total));
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--line)]" aria-hidden="true">
      <div
        className="h-full origin-left rounded-full bg-[var(--action)]"
        style={{ transform: `scaleX(${ratio})`, transition: 'transform 100ms linear' }}
      />
    </div>
  );
}
