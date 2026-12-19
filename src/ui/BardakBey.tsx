/**
 * Bardak Bey: the talking tea glass on his saucer, host of the Soytarı theme. Decorative only:
 * whatever he "says" is always written next to him as text too.
 *
 * - `look` dresses him: `biyikli` (the kahvehane regular: moustache and a curl of steam),
 *   `fesli` (fez with a tassel) or `kasketli` (the young apprentice in a flat cap).
 * - `mood` sets his face and arms: `selam` waves, `masallah` cheers with tavşan kanı tea,
 *   `hayaksi` panics, `sayiyor` counts down, `dusunuyor` ponders the next game.
 */
export type BardakLook = 'biyikli' | 'fesli' | 'kasketli';
export type BardakMood = 'selam' | 'masallah' | 'hayaksi' | 'sayiyor' | 'dusunuyor';

const INK = 'var(--color-edge, #2b2240)';
const TEA = '#c4541c';
/** Deep ruby: the perfectly brewed "tavşan kanı". */
export const TAVSAN_KANI = '#a3121f';

const GLASS =
  'M9 13h14c0 5-3 6.5-3 10.8 0 3.7 3.2 5 3.2 9a2.7 2.7 0 0 1-2.7 2.7h-9A2.7 2.7 0 0 1 8.8 32.8c0-4 3.2-5.3 3.2-9C12 19.5 9 18 9 13z';
const TEA_FILL =
  'M10.2 17.5h11.6c-.5 2.3-2 3.7-2 6.3 0 3.4 3 4.8 3 8.7a2 2 0 0 1-2 2h-9.6a2 2 0 0 1-2-2c0-3.9 3-5.3 3-8.7 0-2.6-1.5-4-2-6.3z';

function Arm({ d, hand, className }: { d: string; hand: [number, number]; className?: string }) {
  return (
    <g className={className}>
      <path d={d} stroke={INK} strokeWidth="6" strokeLinecap="round" fill="none" />
      <circle cx={hand[0]} cy={hand[1]} r="8.5" fill="#fff" stroke={INK} strokeWidth="4" />
    </g>
  );
}

function Star({ x, y, r = 9 }: { x: number; y: number; r?: number }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    return `${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`;
  }).join(' ');
  return <polygon className="bb__star" points={pts} fill="#ffc94d" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />;
}

function Eyes({ mood }: { mood: BardakMood }) {
  if (mood === 'masallah') {
    return (
      <g stroke={INK} strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M74 110q10-13 20 0" />
        <path d="M106 110q10-13 20 0" />
      </g>
    );
  }
  if (mood === 'hayaksi') {
    return (
      <g stroke={INK} strokeWidth="4.5" strokeLinecap="round">
        <circle cx="84" cy="106" r="13" fill="#fff" />
        <circle cx="116" cy="106" r="13" fill="#fff" />
        <path d="M84 106m-5 0a5 5 0 1 0 5-5" fill="none" strokeWidth="3" />
        <path d="M116 106m-5 0a5 5 0 1 0 5-5" fill="none" strokeWidth="3" />
      </g>
    );
  }
  const [lx, ly] = mood === 'dusunuyor' ? [3, -4] : mood === 'sayiyor' ? [0, 1] : [0, 2];
  return (
    <g>
      <circle cx="84" cy="106" r="13" fill="#fff" stroke={INK} strokeWidth="4" />
      <circle cx="116" cy="106" r="13" fill="#fff" stroke={INK} strokeWidth="4" />
      <circle className="bb__pupil" cx={84 + lx} cy={106 + ly} r="6" fill="#2b2240" />
      <circle className="bb__pupil" cx={116 + lx} cy={106 + ly} r="6" fill="#2b2240" />
      <circle cx={86.5 + lx} cy={104 + ly} r="1.6" fill="#fff" />
      <circle cx={118.5 + lx} cy={104 + ly} r="1.6" fill="#fff" />
      {mood === 'sayiyor' ? (
        <g stroke={INK} strokeWidth="4" strokeLinecap="round">
          <path d="M72 89l16 6" />
          <path d="M128 89l-16 6" />
        </g>
      ) : null}
      {mood === 'dusunuyor' ? (
        <g stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none">
          <path d="M73 91q10-5 20 0" />
          <path d="M106 86q10-7 21-1" />
        </g>
      ) : null}
    </g>
  );
}

function Mouth({ mood, moustache }: { mood: BardakMood; moustache: boolean }) {
  const y = moustache ? 6 : 0;
  switch (mood) {
    case 'masallah':
      return (
        <g transform={`translate(0 ${y})`}>
          <path d="M84 126q16 24 32 0z" fill="#6b1d1d" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M92 136q8 5 16 0q-8-4-16 0z" fill="#ff8c78" />
        </g>
      );
    case 'hayaksi':
      return <path d={`M84 ${136 + y}q4-6 8 0t8 0t8 0t8 0`} stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none" />;
    case 'sayiyor':
      return <path d={`M88 ${130 + y}q12 7 24 0`} stroke={INK} strokeWidth="4.5" strokeLinecap="round" fill="none" />;
    case 'dusunuyor':
      return <ellipse cx="106" cy={133 + y} rx="4.5" ry="5.5" fill="#6b1d1d" stroke={INK} strokeWidth="3.5" />;
    default:
      return <path d={`M87 ${128 + y}q13 14 26 0`} stroke={INK} strokeWidth="4.5" strokeLinecap="round" fill="#fff" />;
  }
}

function Arms({ mood }: { mood: BardakMood }) {
  switch (mood) {
    case 'masallah':
      return (
        <>
          <Arm className="bb__arm bb__arm--l" d="M72 150q-22-16-30-48" hand={[42, 98]} />
          <Arm className="bb__arm bb__arm--r" d="M128 150q22-16 30-48" hand={[158, 98]} />
        </>
      );
    case 'hayaksi':
      return (
        <>
          <Arm className="bb__arm bb__arm--l" d="M72 150q-26 2-34-26" hand={[38, 120]} />
          <Arm className="bb__arm bb__arm--r" d="M128 150q28-10 30-40" hand={[160, 106]} />
        </>
      );
    case 'sayiyor':
      return (
        <>
          <Arm className="bb__arm bb__arm--l" d="M70 156q-18 8-20 26" hand={[50, 184]} />
          <Arm className="bb__arm bb__arm--r bb__arm--count" d="M128 150q26-12 30-58" hand={[158, 88]} />
          <path d="M158 79v-14" stroke={INK} strokeWidth="6" strokeLinecap="round" />
        </>
      );
    case 'dusunuyor':
      return (
        <>
          <Arm className="bb__arm bb__arm--l" d="M70 156q-18 8-20 26" hand={[50, 184]} />
          <Arm className="bb__arm bb__arm--r" d="M130 154q22-2 6-16" hand={[132, 140]} />
        </>
      );
    default:
      return (
        <>
          <Arm className="bb__arm bb__arm--l" d="M70 156q-18 8-20 26" hand={[50, 184]} />
          <Arm className="bb__arm bb__arm--r bb__arm--wave" d="M128 150q24-14 28-50" hand={[158, 96]} />
        </>
      );
  }
}

function Hat({ look }: { look: BardakLook }) {
  if (look === 'fesli') {
    return (
      <g className="bb__hat" transform="rotate(-7 100 84)">
        <path d="M62 84l8-38h60l8 38z" fill="#c8322b" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <ellipse cx="100" cy="46" rx="30" ry="4.5" fill="#a81f1c" stroke={INK} strokeWidth="4" />
        <path className="bb__tassel" d="M100 44q26-8 34 6l2 22" stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none" />
        <path className="bb__tassel" d="M132 68l4 16 6-16z" fill="#2b2240" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      </g>
    );
  }
  if (look === 'kasketli') {
    return (
      <g className="bb__hat">
        <path d="M50 86q4-42 52-42q44 0 48 36z" fill="#6b6180" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M74 60q24-12 52-2" stroke="#2b2240" strokeWidth="3" strokeOpacity=".35" fill="none" />
        <circle cx="102" cy="47" r="4" fill="#6b6180" stroke={INK} strokeWidth="3" />
        <path d="M138 82q30-6 40 8q-22 6-44-2z" fill="#4e4562" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      </g>
    );
  }
  return (
    <g className="bb__steam" stroke={INK} strokeWidth="5" strokeLinecap="round" fill="none" opacity=".55">
      <path d="M88 70c-10-10 10-18 0-30" />
      <path d="M112 70c-10-10 10-18 0-30" />
    </g>
  );
}

export function BardakBey({
  size = 96,
  className = '',
  look = 'biyikli',
  mood = 'selam',
  tea,
  spill = false,
}: {
  size?: number;
  className?: string;
  look?: BardakLook;
  mood?: BardakMood;
  /** Tea colour; defaults to tavşan kanı when he cheers, and plain tea otherwise. */
  tea?: string;
  /** Draw a puddle of tea beside the saucer, for when he tips over. */
  spill?: boolean;
}) {
  const moustache = look !== 'kasketli';
  const fill = tea ?? (mood === 'masallah' ? TAVSAN_KANI : TEA);
  return (
    <svg
      className={`bardak-bey bb--${mood} ${className}`}
      width={(size * 200) / 250}
      height={size}
      viewBox="0 0 200 250"
      aria-hidden="true"
      focusable="false"
    >
      {spill ? <ellipse className="bb__spill" cx="200" cy="230" rx="56" ry="9" fill={TEA} opacity=".85" /> : null}
      <g className="bb__saucer">
        <ellipse cx="100" cy="224" rx="84" ry="16" fill="#fff" stroke={INK} strokeWidth="5" />
        <ellipse cx="100" cy="224" rx="64" ry="10" fill="none" stroke="#d1252c" strokeWidth="6" strokeDasharray="12 7" />
        <ellipse cx="100" cy="224" rx="74" ry="13" fill="none" stroke="#e0b13a" strokeWidth="2" strokeDasharray="2 6" />
      </g>
      <g className="bb__body">
        <g transform="translate(-12 4) scale(7 6)">
          <path d={GLASS} fill="#fff" fillOpacity=".55" />
          <path className="bb__tea" d={TEA_FILL} fill={fill} />
          <path d={GLASS} fill="none" stroke={INK} strokeWidth="5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </g>
        <path d="M142 90q-2 16-10 26" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".8" />
        <path d="M144 176q4 14-2 30" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".6" />
        <Hat look={look} />
        {look === 'kasketli' ? (
          <g fill="#6b1d1d" opacity=".55">
            <circle cx="62" cy="126" r="1.8" />
            <circle cx="68" cy="130" r="1.8" />
            <circle cx="132" cy="130" r="1.8" />
            <circle cx="138" cy="126" r="1.8" />
          </g>
        ) : null}
        <circle cx="64" cy="122" r="7" fill="#ff8c78" opacity=".6" />
        <circle cx="136" cy="122" r="7" fill="#ff8c78" opacity=".6" />
        <Eyes mood={mood} />
        {moustache ? (
          <path
            d="M100 119c-5-6-17-7-24 1c-3 4 0 8 4 6c6-3 13-2 20-6c7 4 14 3 20 6c4 2 7-2 4-6c-7-8-19-7-24-1z"
            fill="#2b2240"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        ) : null}
        <Mouth mood={mood} moustache={moustache} />
        <Arms mood={mood} />
        {mood === 'hayaksi' ? <path className="bb__sweat" d="M150 70q-7 10 0 14q7-4 0-14z" fill="#8fd3ff" stroke={INK} strokeWidth="3" /> : null}
      </g>
      {mood === 'masallah' ? (
        <>
          <Star x={26} y={70} />
          <Star x={176} y={56} r={11} />
          <Star x={172} y={150} r={7} />
        </>
      ) : null}
      {mood === 'dusunuyor' ? (
        <text className="bb__q" x="160" y="70" fontFamily="'Baloo 2 Variable', 'Baloo 2', sans-serif" fontWeight="800" fontSize="40" fill={INK}>
          ?
        </text>
      ) : null}
    </svg>
  );
}
