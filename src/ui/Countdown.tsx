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

/**
 * The çaycı's walk: a bar that empties as the deadline approaches, with the tea boy walking along it
 * with his tray. He hurries for the last five seconds and stops when time is up.
 */
export function TimeBar({ startedAt, deadline, clock }: { startedAt: number; deadline: number; clock: Clock }) {
  const now = useNow(clock, 100);
  const total = Math.max(1, deadline - startedAt);
  const ratio = Math.min(1, Math.max(0, (deadline - now) / total));
  const left = deadline - now;
  const pace = ratio <= 0 ? 'stop' : left <= 5000 ? 'hurry' : 'walk';
  return (
    <div className="cayci-track" aria-hidden="true">
      <div className="cayci-track__bar">
        <div
          className="h-full origin-left rounded-full bg-mint"
          style={{ transform: `scaleX(${ratio})`, transition: 'transform 100ms linear' }}
        />
      </div>
      <div className={`cayci cayci--${pace}`} style={{ left: `${ratio * 100}%`, transition: 'left 100ms linear' }}>
        <Cayci />
      </div>
    </div>
  );
}

/** The tea boy, walking left with two glasses on his tray. */
function Cayci() {
  return (
    <svg className="cayci__figure" width="54" height="46" viewBox="0 0 40 34">
      <g className="cayci__tray">
        <path d="M4 10h18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <path d="M8 10l-2-5h8l-2 5z" fill="#c4541c" stroke="currentColor" strokeWidth="1.5" />
        <path d="M15 10l-2-5h8l-2 5z" fill="#c4541c" stroke="currentColor" strokeWidth="1.5" />
      </g>
      <circle cx="28" cy="7" r="5" fill="currentColor" />
      <path d="M28 12v12M28 16l-8-6" stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path className="cayci__leg cayci__leg--a" d="M28 24l-5 9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path className="cayci__leg cayci__leg--b" d="M28 24l5 9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
