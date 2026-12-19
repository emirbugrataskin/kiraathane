import { useId } from 'react';
import { secondsLeft, useNow } from '../app/clock';
import type { Clock } from '../games/types';
import { cayciPace } from './cayciPace';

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
 * The çaycı's walk: a bar that empties as the deadline approaches, with Bardak Bey carrying a tray
 * of tea along it. He runs for the last third of the time and sits on his saucer at zero: "Buyrun!".
 */
export function TimeBar({ startedAt, deadline, clock }: { startedAt: number; deadline: number; clock: Clock }) {
  const now = useNow(clock, 100);
  const total = Math.max(1, deadline - startedAt);
  const ratio = Math.min(1, Math.max(0, (deadline - now) / total));
  const pace = cayciPace(deadline - now, total);
  return (
    <div className={`cayci-track cayci-track--${pace}`} aria-hidden="true">
      <div className="cayci-track__bar">
        <div
          className={`cayci-track__fill h-full origin-left rounded-full ${pace === 'walk' ? 'bg-mint' : 'bg-accent'}`}
          style={{ transform: `scaleX(${ratio})`, transition: 'transform 100ms linear, background-color 400ms' }}
        />
      </div>
      <div
        className={`cayci cayci--${pace}`}
        style={{ left: `calc(28px + ${ratio} * (100% - 28px))`, transition: 'left 100ms linear' }}
      >
        <BardakBeyRunner />
      </div>
    </div>
  );
}

/** Bardak Bey's tulip-glass outline (same shape as `BardakBey`), drawn at 2.2× round his body. */
const GLASS =
  'M9 13h14c0 5-3 6.5-3 10.8 0 3.7 3.2 5 3.2 9a2.7 2.7 0 0 1-2.7 2.7h-9A2.7 2.7 0 0 1 8.8 32.8c0-4 3.2-5.3 3.2-9C12 19.5 9 18 9 13z';

/** One small ince belli glass on its saucer, on the tray he carries; the tea sloshes as he moves. */
function Glass({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(.78)`}>
      <ellipse cx="0" cy="11.4" rx="5.6" ry="1.5" fill="#fff" stroke="#d1252c" strokeWidth="1.3" />
      <g className="bb-tea">
        <path
          d="M-2.6 2.6h5.2c-.6 1.4-1.4 1.9-1.4 3s1.7 2 1.9 5h-6.2c.2-3 1.9-3.9 1.9-5s-.8-1.6-1.4-3z"
          fill="#c4541c"
        />
      </g>
      <path
        d="M-3.4 0h6.8c-.4 2.6-1.8 3.4-1.8 5.4s2 2.6 2 5.6h-7.2c0-3 2-3.6 2-5.6S-3 2.6-3.4 0z"
        fill="#fff"
        fillOpacity=".35"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <g
        className="bb-steam"
        fill="none"
        stroke="currentColor"
        strokeOpacity=".55"
        strokeWidth="1"
        strokeLinecap="round"
      >
        <path d="M-1 -1.5q-1.6-2.2 0-4.4t0-4.4" />
        <path d="M1.4 -1.5q-1.6-2.2 0-4.4" />
      </g>
    </g>
  );
}

/**
 * Bardak Bey running with a tray of three glasses over his head. A small rig: thighs and shins bend
 * at the knee, the body squashes on each step and the tea inside him sloshes, the tray follows a beat
 * late. The CSS in index.css (`.bb-*`) drives it per pace.
 */
function BardakBeyRunner() {
  const clip = `bb-glass-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg className="bb-fig" viewBox="0 0 120 100" width="86" height="72">
      <defs>
        <clipPath id={clip}>
          <path transform="translate(22.8 -1) scale(2.2)" d={GLASS} />
        </clipPath>
      </defs>
      <ellipse className="bb-shadow" cx="58" cy="95.5" rx="17" ry="2.6" fill="currentColor" opacity=".14" />
      <g className="bb-fx bb-fx--run bb-lines" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
        <path d="M86 34h14" />
        <path d="M90 50h18" />
        <path d="M86 66h11" />
      </g>
      <g className="bb-fx bb-fx--run bb-dust" fill="#efe4d6" stroke="currentColor" strokeWidth="1.4">
        <circle cx="74" cy="91" r="4" />
        <circle cx="82" cy="93" r="3" />
        <circle cx="79" cy="88" r="2.4" />
      </g>
      <g className="bb-fx bb-fx--stop bb-saucer">
        <ellipse cx="58" cy="90" rx="26" ry="5.5" fill="#fff" stroke="currentColor" strokeWidth="2.2" />
        <ellipse
          cx="58"
          cy="90"
          rx="19"
          ry="3.4"
          fill="none"
          stroke="#d1252c"
          strokeWidth="2.4"
          strokeDasharray="5 3"
        />
      </g>
      <g className="bb-lean">
        <g className="bb-squash">
          <g className="bb-bob">
            <g className="bb-legs">
              <g className="bb-thigh bb-leg-b">
                <path className="bb-limb bb-limb--back" d="M62 75v8" strokeWidth="3.6" strokeLinecap="round" />
                <g className="bb-shin">
                  <path className="bb-limb bb-limb--back" d="M62 83v6.5" strokeWidth="3.4" strokeLinecap="round" />
                  <path
                    className="bb-shoe"
                    d="M55 91.5q0-4 5-4h4q2 0 2 3v1z"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                  <path d="M55 91.6h11" stroke="#fff" strokeWidth="1.2" />
                </g>
              </g>
              <g className="bb-thigh bb-leg-a">
                <path className="bb-limb" d="M54 75v8" strokeWidth="3.6" strokeLinecap="round" />
                <g className="bb-shin">
                  <path className="bb-limb" d="M54 83v6.5" strokeWidth="3.4" strokeLinecap="round" />
                  <path
                    className="bb-shoe"
                    d="M47 91.5q0-4 5-4h4q2 0 2 3v1z"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                  <path d="M47 91.6h11" stroke="#fff" strokeWidth="1.2" />
                </g>
              </g>
            </g>
            <g className="bb-body">
              <g clipPath={`url(#${clip})`}>
                <rect x="20" y="0" width="80" height="90" fill="#fff" />
                <g className="bb-slosh">
                  <rect x="10" y="38" width="100" height="60" fill="#c4541c" />
                  <path d="M10 38q12-4 25 0t25 0t25 0t25 0" fill="#e07a4a" />
                </g>
              </g>
              <path
                transform="translate(22.8 -1) scale(2.2)"
                d={GLASS}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              <path d="M45 32q1 6 4 9" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" fill="none" opacity=".9" />
              <g className="bb-face">
                <g className="bb-eyes">
                  <g className="bb-eye bb-eye--l">
                    <circle cx="51" cy="47" r="5" fill="#fff" stroke="currentColor" strokeWidth="1.8" />
                    <circle className="bb-pupil" cx="49.6" cy="47.6" r="2.3" fill="#2b2240" />
                  </g>
                  <g className="bb-eye bb-eye--r">
                    <circle cx="64" cy="47" r="5" fill="#fff" stroke="currentColor" strokeWidth="1.8" />
                    <circle className="bb-pupil" cx="62.6" cy="47.6" r="2.3" fill="#2b2240" />
                  </g>
                </g>
                <path
                  className="bb-fx bb-fx--stop"
                  d="M47 47.5q4-4 8 0"
                  stroke="#2b2240"
                  strokeWidth="2"
                  fill="none"
                  strokeLinecap="round"
                />
                <g className="bb-fx bb-fx--run" stroke="#2b2240" strokeWidth="2" strokeLinecap="round">
                  <path d="M45.5 40.5l9 2.4" />
                  <path d="M69.5 40.5l-9 2.4" />
                </g>
                <path
                  className="bb-smile"
                  d="M51 56q6.5 5 13 0"
                  stroke="#2b2240"
                  strokeWidth="2"
                  fill="#fff"
                  strokeLinecap="round"
                />
                <ellipse className="bb-fx bb-fx--run bb-pant" cx="57.5" cy="57.5" rx="3.6" ry="2.8" fill="#2b2240" />
                <circle cx="47" cy="54" r="2.4" fill="#ff8c78" opacity=".55" />
                <circle cx="68" cy="54" r="2.4" fill="#ff8c78" opacity=".55" />
              </g>
            </g>
            <g className="bb-carry">
              <path
                className="bb-arm-l"
                d="M46 40Q36 34 40 20"
                stroke="currentColor"
                strokeWidth="3.2"
                fill="none"
                strokeLinecap="round"
              />
              <path
                className="bb-arm-r"
                d="M70 40Q80 34 76 20"
                stroke="currentColor"
                strokeWidth="3.2"
                fill="none"
                strokeLinecap="round"
              />
              <g className="bb-tray">
                <Glass x={49} y={9.2} />
                <Glass x={58} y={8.6} />
                <Glass x={67} y={9.2} />
                <ellipse cx="58" cy="19.2" rx="21" ry="3.6" fill="#ece5d6" stroke="currentColor" strokeWidth="2" />
                <path d="M38 20.5q20 5 40 0" fill="none" stroke="#c9a227" strokeWidth="1" />
                <g className="bb-fx bb-fx--run bb-spill" fill="#c4541c">
                  <circle cx="72" cy="12" r="1.3" />
                  <circle cx="60" cy="8" r="1" />
                </g>
              </g>
              <circle cx="40" cy="19.6" r="3.4" fill="#ffc94d" stroke="currentColor" strokeWidth="1.6" />
              <circle cx="76" cy="19.6" r="3.4" fill="#ffc94d" stroke="currentColor" strokeWidth="1.6" />
            </g>
            <g className="bb-fx bb-fx--run bb-sweat" fill="#9fd8ff" stroke="currentColor" strokeWidth="1">
              <path d="M78 30q2.4 3.4 0 5.2q-2.4-1.8 0-5.2z" />
              <path d="M82 38q1.8 2.6 0 4q-1.8-1.4 0-4z" />
            </g>
          </g>
        </g>
      </g>
      <g className="bb-fx bb-fx--stop bb-bubble">
        <rect x="74" y="2" width="44" height="17" rx="8.5" fill="#ffc94d" stroke="#2b2240" strokeWidth="2" />
        <path d="M80 18l-4 6 8-5" fill="#ffc94d" stroke="#2b2240" strokeWidth="2" strokeLinejoin="round" />
        <text x="96" y="13.8" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#2b2240">
          Buyrun!
        </text>
      </g>
    </svg>
  );
}
