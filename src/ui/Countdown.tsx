import { useId } from 'react';
import { secondsLeft, useNow } from '../app/clock';
import type { Clock } from '../games/types';
import { cayciPace } from './cayciPace';
import { escapeSvgText, useDrink, useMyName } from './drinkCore';
import { RUNNER_SVG } from './drinkArt';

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
        <DrinkRunner />
      </div>
    </div>
  );
}

/**
 * The runner of the player's drink, on the same rig: Bardak Bey with three glasses of tea, Diva
 * Falcı with a tray of fincans ("Kahveler hazır!"), Stajyer Bardak with the orders, his own name
 * on his sleeve ("Siparişler hazır!").
 */
function DrinkRunner() {
  const drink = useDrink();
  const name = useMyName();
  if (drink === 'cay') return <BardakBeyRunner />;
  const who = escapeSvgText((name ?? 'Stajyer').trim().slice(0, 10) || 'Stajyer');
  return (
    <svg
      className="bbr-fig bbr-fig--art"
      viewBox="-20 -80 260 350"
      width="68"
      height="92"
      dangerouslySetInnerHTML={{ __html: RUNNER_SVG[drink].replaceAll('{{AD}}', who) }}
    />
  );
}

/** Bardak Bey's glass and handlebar moustache, the same shapes as the mascot in `BardakBey`. */
const BODY =
  'M46 60H154C154 100 128 118 126 150C124 170 152 180 150 206C149 220 140 224 128 224H72C60 224 51 220 50 206C48 180 76 170 74 150C72 118 46 100 46 60Z';
const STACHE =
  'M100 116C112 110 130 111 142 117C155 123 167 120 171 108C173 100 167 94 161 98C165 102 163 109 156 109C146 109 136 126 120 130C110 132 104 129 100 124Z';

/** One ince belli glass on its saucer, on the tray he carries; the tea sloshes as he moves. */
function Glass({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} -14) scale(2.3)`}>
      <ellipse cx="0" cy="11.4" rx="5.6" ry="1.5" fill="#fff" stroke="#d1252c" strokeWidth="1.3" />
      <g className="bbr-tea">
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
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <g
        className="bbr-steam"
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
 * Bardak Bey (pala bıyık, kırmızı burun, white gloves) running with a tray of three glasses over his
 * head. A small rig: thighs and shins bend at the knee, the body squashes on each step and the tea
 * inside him sloshes, his moustache bounces, the tray follows a beat late. The CSS in index.css
 * (`.bbr-*`) drives it per pace.
 */
function BardakBeyRunner() {
  const clip = `bbr-glass-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg className="bbr-fig" viewBox="-20 -60 260 330" width="68" height="86">
      <defs>
        <clipPath id={clip}>
          <path d={BODY} />
        </clipPath>
      </defs>
      <ellipse className="bbr-shadow" cx="100" cy="266" rx="46" ry="6" fill="currentColor" opacity=".14" />
      <g className="bbr-fx bbr-fx--run bbr-lines" stroke="currentColor" strokeWidth="5" strokeLinecap="round">
        <path d="M182 80h34" />
        <path d="M190 130h40" />
        <path d="M182 180h26" />
      </g>
      <g className="bbr-fx bbr-fx--run bbr-dust" fill="#efe4d6" stroke="currentColor" strokeWidth="3">
        <circle cx="160" cy="256" r="10" />
        <circle cx="182" cy="262" r="7" />
        <circle cx="176" cy="246" r="6" />
      </g>
      <g className="bbr-fx bbr-fx--stop bbr-saucer">
        <ellipse cx="100" cy="258" rx="90" ry="16" fill="#fff" stroke="currentColor" strokeWidth="5" />
        <ellipse
          cx="100"
          cy="258"
          rx="68"
          ry="10"
          fill="none"
          stroke="#d1252c"
          strokeWidth="7"
          strokeDasharray="13 7"
        />
        <ellipse
          cx="100"
          cy="258"
          rx="80"
          ry="13"
          fill="none"
          stroke="#e0b13a"
          strokeWidth="2.5"
          strokeDasharray="2 6"
        />
      </g>
      <g className="bbr-lean">
        <g className="bbr-squash">
          <g className="bbr-bob">
            <g className="bbr-legs">
              <g className="bbr-thigh bbr-leg-b">
                <path className="bbr-limb bbr-limb--back" d="M114 218v20" strokeWidth="9" strokeLinecap="round" />
                <g className="bbr-shin">
                  <path className="bbr-limb bbr-limb--back" d="M114 238v17" strokeWidth="8.5" strokeLinecap="round" />
                  <path
                    className="bbr-shoe"
                    d="M96 263q0-10 12-10h10q5 0 5 7v3z"
                    strokeWidth="4"
                    strokeLinejoin="round"
                  />
                  <path d="M96 263.3h27" stroke="#fff" strokeWidth="3" />
                </g>
              </g>
              <g className="bbr-thigh bbr-leg-a">
                <path className="bbr-limb" d="M86 218v20" strokeWidth="9" strokeLinecap="round" />
                <g className="bbr-shin">
                  <path className="bbr-limb" d="M86 238v17" strokeWidth="8.5" strokeLinecap="round" />
                  <path
                    className="bbr-shoe"
                    d="M68 263q0-10 12-10h10q5 0 5 7v3z"
                    strokeWidth="4"
                    strokeLinejoin="round"
                  />
                  <path d="M68 263.3h27" stroke="#fff" strokeWidth="3" />
                </g>
              </g>
            </g>
            <g className="bbr-body">
              <path d={BODY} fill="#fff" fillOpacity=".6" />
              <g clipPath={`url(#${clip})`}>
                <g className="bbr-slosh">
                  <rect x="10" y="100" width="180" height="140" fill="#c4541c" />
                  <path d="M10 100q22-8 45 0t45 0t45 0t45 0" fill="#e07a4a" />
                </g>
              </g>
              <path d={BODY} fill="none" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" />
              <path d="M46 60H154" stroke="#e0b13a" strokeWidth="7" strokeLinecap="round" />
              <path d="M74 150q26 7 52 0" stroke="#e0b13a" strokeWidth="4" fill="none" strokeLinecap="round" />
              <path
                d="M58 74q-2 16 8 30"
                stroke="#fff"
                strokeWidth="5"
                strokeLinecap="round"
                fill="none"
                opacity=".85"
              />
              <circle cx="66" cy="114" r="9" fill="#ff8c78" opacity=".55" />
              <circle cx="134" cy="114" r="9" fill="#ff8c78" opacity=".55" />
              <g className="bbr-calm" stroke="#2b2240" strokeWidth="8" strokeLinecap="round" fill="none">
                <path d="M68 70q14-10 28-2" />
                <path d="M132 70q-14-10-28-2" />
              </g>
              <g className="bbr-fx bbr-fx--run" stroke="#2b2240" strokeWidth="8" strokeLinecap="round" fill="none">
                <path d="M66 70l30 10" />
                <path d="M134 70l-30 10" />
              </g>
              <g className="bbr-eyes">
                <g className="bbr-eye bbr-eye--l">
                  <ellipse cx="82" cy="92" rx="14" ry="16" fill="#fff" stroke="currentColor" strokeWidth="4" />
                  <g className="bbr-pupil">
                    <circle cx="83" cy="95" r="7.5" fill="#2b2240" />
                    <circle cx="86" cy="91" r="2.4" fill="#fff" />
                  </g>
                </g>
                <g className="bbr-eye bbr-eye--r">
                  <ellipse cx="118" cy="92" rx="14" ry="16" fill="#fff" stroke="currentColor" strokeWidth="4" />
                  <g className="bbr-pupil">
                    <circle cx="119" cy="95" r="7.5" fill="#2b2240" />
                    <circle cx="122" cy="91" r="2.4" fill="#fff" />
                  </g>
                </g>
              </g>
              <path
                className="bbr-fx bbr-fx--stop"
                d="M70 96q12-16 24 0"
                stroke="currentColor"
                strokeWidth="6"
                strokeLinecap="round"
                fill="none"
              />
              <g className="bbr-smile">
                <path
                  d="M86 135q14 18 28 0z"
                  fill="#6b1d1d"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
                <path d="M88 136h24v4q-12 3-24 0z" fill="#fff" />
              </g>
              <ellipse
                className="bbr-fx bbr-fx--run bbr-pant"
                cx="100"
                cy="143"
                rx="8"
                ry="9"
                fill="#6b1d1d"
                stroke="currentColor"
                strokeWidth="4"
              />
              <g className="bbr-stache">
                <path d={STACHE} fill="#2b2240" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
                <path
                  d={STACHE}
                  transform="matrix(-1 0 0 1 200 0)"
                  fill="#2b2240"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <path
                  d="M108 118q14-4 28 2M92 118q-14-4-28 2"
                  stroke="#fff"
                  strokeOpacity=".35"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
              <ellipse cx="100" cy="110" rx="12" ry="10" fill="#e4573d" stroke="currentColor" strokeWidth="4" />
              <ellipse cx="96" cy="106" rx="3.5" ry="2.5" fill="#fff" opacity=".7" />
            </g>
            <g className="bbr-carry">
              <g className="bbr-arm-l">
                <path
                  d="M56 108q-30-22-22-82"
                  stroke="currentColor"
                  strokeWidth="7"
                  strokeLinecap="round"
                  fill="none"
                />
                <circle cx="34" cy="22" r="11" fill="#fff" stroke="currentColor" strokeWidth="4" />
                <path d="M29 20q4 3 0 7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" fill="none" />
              </g>
              <g className="bbr-arm-r">
                <path
                  d="M144 108q30-22 22-82"
                  stroke="currentColor"
                  strokeWidth="7"
                  strokeLinecap="round"
                  fill="none"
                />
                <circle cx="166" cy="22" r="11" fill="#fff" stroke="currentColor" strokeWidth="4" />
                <path d="M161 20q4 3 0 7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" fill="none" />
              </g>
              <g className="bbr-tray">
                <Glass x={70} />
                <Glass x={100} />
                <Glass x={130} />
                <ellipse cx="100" cy="16" rx="66" ry="9" fill="#ece5d6" stroke="currentColor" strokeWidth="5" />
                <path d="M38 19q62 14 124 0" fill="none" stroke="#e0b13a" strokeWidth="2.5" />
                <g className="bbr-fx bbr-fx--run bbr-spill" fill="#c4541c">
                  <circle cx="140" cy="-6" r="3.5" />
                  <circle cx="112" cy="-16" r="2.6" />
                </g>
              </g>
              <circle cx="34" cy="22" r="11" fill="#fff" stroke="currentColor" strokeWidth="4" />
              <circle cx="166" cy="22" r="11" fill="#fff" stroke="currentColor" strokeWidth="4" />
            </g>
            <g className="bbr-fx bbr-fx--run bbr-drops" fill="#8fd3ff" stroke="currentColor" strokeWidth="3">
              <path d="M164 60q-8 11 0 16q8-5 0-16z" />
              <path d="M178 84q-6 9 0 13q6-4 0-13z" />
            </g>
          </g>
        </g>
      </g>
      <g className="bbr-fx bbr-fx--stop bbr-bubble">
        <rect x="150" y="-52" width="104" height="40" rx="20" fill="#ffc94d" stroke="#2b2240" strokeWidth="4.5" />
        <path d="M164 -14l-10 16 22-14" fill="#ffc94d" stroke="#2b2240" strokeWidth="4.5" strokeLinejoin="round" />
        <text x="202" y="-24" textAnchor="middle" fontSize="22" fontWeight="800" fill="#2b2240">
          Buyrun!
        </text>
      </g>
    </svg>
  );
}
