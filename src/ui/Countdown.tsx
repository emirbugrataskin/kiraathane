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
 * The çaycı's walk: a bar that empties as the deadline approaches, with the tea boy carrying his
 * askılı tepsi along it. He runs for the last third of the time and says "Çaylar geldi!" at zero.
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
      <div className={`cayci cayci--${pace}`} style={{ left: `calc(28px + ${ratio} * (100% - 28px))`, transition: 'left 100ms linear' }}>
        <Cayci />
      </div>
    </div>
  );
}

const SKIN = '#f2c19a';

/** One ince belli glass of tea on its red-rimmed saucer; the tea sloshes as he moves. */
function Glass({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 53.6)`}>
      <ellipse cx="0" cy="11.4" rx="5.6" ry="1.5" fill="#fff" stroke="#d1252c" strokeWidth="1.3" />
      <g className="cy-tea">
        <path d="M-2.6 2.6h5.2c-.6 1.4-1.4 1.9-1.4 3s1.7 2 1.9 5h-6.2c.2-3 1.9-3.9 1.9-5s-.8-1.6-1.4-3z" fill="#c4541c" />
      </g>
      <path
        d="M-3.4 0h6.8c-.4 2.6-1.8 3.4-1.8 5.4s2 2.6 2 5.6h-7.2c0-3 2-3.6 2-5.6S-3 2.6-3.4 0z"
        fill="#fff"
        fillOpacity=".35"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <g className="cy-steam" fill="none" stroke="currentColor" strokeOpacity=".55" strokeWidth="1" strokeLinecap="round">
        <path d="M-1 -1.5q-1.6-2.2 0-4.4t0-4.4" />
        <path d="M1.4 -1.5q-1.6-2.2 0-4.4" />
      </g>
    </g>
  );
}

/**
 * The tea boy in kasket and yelek, carrying an askılı tepsi of two glasses. A small rig: thighs and
 * shins bend at the knee, the body squashes on each step, head and cap follow a beat late, the tray
 * swings and the tea sloshes. The CSS in index.css (`.cy-*`) drives it per pace.
 */
function Cayci() {
  return (
    <svg className="cy-fig" viewBox="0 0 120 100" width="84" height="70">
    <ellipse className="cy-shadow" cx="58" cy="95.5" rx="17" ry="2.6" fill="currentColor" opacity=".14" />
    <g className="cy-fx cy-fx--run cy-lines" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M86 30h14" /><path d="M90 46h18" /><path d="M86 62h11" /></g>
    <g className="cy-fx cy-fx--run cy-dust" fill="#efe4d6" stroke="currentColor" strokeWidth="1.4"><circle cx="74" cy="91" r="4" /><circle cx="82" cy="93" r="3" /><circle cx="79" cy="88" r="2.4" /></g>
    <g className="cy-lean"><g className="cy-squash"><g className="cy-bob">
    <g className="cy-thigh cy-leg-b"><path className="cy-cloth cy-cloth--back" d="M60 61v14" strokeWidth="6.4" strokeLinecap="round" /><g className="cy-shin"><path className="cy-cloth cy-cloth--back" d="M60 75v15" strokeWidth="5.6" strokeLinecap="round" /><path className="cy-cloth cy-cloth--back" d="M53.5 92.2h8" strokeWidth="5" strokeLinecap="round" /></g></g>
    <g className="cy-arm"><path d="M64 38l3 8.5" stroke="currentColor" strokeWidth="7.5" strokeLinecap="round" /><path d="M64 38l3 8.5" stroke="#fff" strokeWidth="4" strokeLinecap="round" /><g className="cy-fore"><path d="M67 46.5l1.5 7.5" stroke="currentColor" strokeWidth="7" strokeLinecap="round" /><path d="M67 46.5l1.5 7.5" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" /><circle cx="68.8" cy="55" r="3" fill={SKIN} stroke="currentColor" strokeWidth="1.5" /></g></g>
    <g className="cy-torso">
    <path d="M48.5 35.5q9.5-5 19 0l2 26h-23z" fill="#fff" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
    <path className="cy-vest" d="M48.5 35.5q3.5-2.2 7-2.8l.6 28.8h-9.6z" /><path className="cy-vest" d="M67.5 35.5q-3.5-2.2-7-2.8l-.6 28.8h9.6z" />
    <circle cx="58" cy="42" r=".9" fill="currentColor" /><circle cx="58" cy="48" r=".9" fill="currentColor" />
    <path d="M53.5 33.5l4.5 3 4.5-3" fill="none" stroke="#d1252c" strokeWidth="2" strokeLinejoin="round" />
    </g>
    <g className="cy-thigh cy-leg-a"><path className="cy-cloth" d="M56 61v14" strokeWidth="6.4" strokeLinecap="round" /><g className="cy-shin"><path className="cy-cloth" d="M56 75v15" strokeWidth="5.6" strokeLinecap="round" /><path className="cy-cloth" d="M49.5 92.2h8" strokeWidth="5" strokeLinecap="round" /></g></g>
    <path className="cy-cloth" d="M46 59.5h24" strokeWidth="5" strokeLinecap="round" />
    <g className="cy-head">
    <path d="M55 30v4" stroke={SKIN} strokeWidth="5" />
    <circle cx="57" cy="22" r="10" fill={SKIN} stroke="currentColor" strokeWidth="2.5" />
    <path d="M63 25q3 3 2 6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
    <circle cx="61.5" cy="23.5" r="2.1" fill={SKIN} stroke="currentColor" strokeWidth="1.4" />
    <ellipse className="cy-eye" cx="51.3" cy="21.5" rx="1.5" ry="1.6" fill="currentColor" />
    <path className="cy-fx cy-fx--stop" d="M49.6 21.6q1.7-1.6 3.4 0" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    <path className="cy-fx cy-fx--run" d="M48.6 17.6l5 1.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <circle cx="52" cy="26.4" r="2.1" fill="#ff8c78" opacity=".55" />
    <path className="cy-smile" d="M48 27.6q2.2 1.8 4.3.2" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    <ellipse className="cy-fx cy-fx--run" cx="50" cy="28.2" rx="1.7" ry="1.4" fill="currentColor" />
    <g className="cy-cap"><path d="M46.8 19.2q1.2-9.4 10.6-9.6q9.8 0 9.6 8.8z" fill="#6b6180" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" /><path d="M39.8 19.6q5.2-2.2 11-1" stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none" /><path d="M52 12.5q5-1.4 10 0" stroke="#fff" strokeOpacity=".4" strokeWidth="1.2" fill="none" /></g>
    <g className="cy-fx cy-fx--run cy-sweat" fill="#9fd8ff" stroke="currentColor" strokeWidth="1"><path d="M70 11q2.4 3.4 0 5.2q-2.4-1.8 0-5.2z" /><path d="M73.5 18q1.8 2.6 0 4q-1.8-1.4 0-4z" /></g>
    </g>
    <g className="cy-front"><path d="M51 37.5l-12 7" stroke="currentColor" strokeWidth="7.5" strokeLinecap="round" /><path d="M51 37.5l-12 7" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    <g className="cy-tray">
    <path d="M24 65.5L38.5 44.5L53 65.5" fill="none" stroke="#a89c86" strokeWidth="2" strokeLinejoin="round" />
    <path d="M38.5 44.5V65" stroke="#a89c86" strokeWidth="1.6" />
    <Glass x={31}  /><Glass x={46}  />
    <ellipse cx="38.5" cy="66" rx="16" ry="3.4" fill="#ece5d6" stroke="currentColor" strokeWidth="2" />
    <path d="M24.5 66.5q14 4 28 0" fill="none" stroke="#c9a227" strokeWidth="1" />
    <circle cx="38.5" cy="44.5" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
    <g className="cy-fx cy-fx--run cy-spill" fill="#c4541c"><circle cx="50" cy="54" r="1.3" /><circle cx="35" cy="54" r="1.1" /></g>
    </g>
    <circle cx="38.6" cy="44.6" r="3.4" fill={SKIN} stroke="currentColor" strokeWidth="1.5" /></g>
    </g></g></g>
    <g className="cy-fx cy-fx--stop cy-bubble"><rect x="30" y="-16" width="62" height="17" rx="8.5" fill="#ffc94d" stroke="#2b2240" strokeWidth="2" /><path d="M50 1l3 5 2-5" fill="#ffc94d" stroke="#2b2240" strokeWidth="2" strokeLinejoin="round" /><text x="61" y="-4.4" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#2b2240">Çaylar geldi!</text></g>
    </svg>
  );
}
