import { useId } from 'react';

/**
 * Bardak Bey: the kıraathane's mascot, a gold-rimmed ince belli tea glass with a magnificent
 * handlebar moustache, a rosy nose and bushy brows, standing on his red-and-white saucer.
 * Decorative only: whatever he "says" is always written next to him as text too.
 *
 * `mood` sets his face, moustache and arms:
 * - `selam` waves hello,
 * - `tebrikler` cheers with his tea brewed to tavşan kanı,
 * - `hayaksi` panics, moustache drooping,
 * - `sayiyor` counts down with a raised finger,
 * - `dusunuyor` twirls his moustache, wondering what to play.
 */
export type BardakMood = 'selam' | 'tebrikler' | 'hayaksi' | 'sayiyor' | 'dusunuyor';

const INK = 'var(--color-edge, #2b2240)';
const TEA = '#c4541c';
/** Deep ruby: the perfectly brewed "tavşan kanı". */
export const TAVSAN_KANI = '#a3121f';
const GOLD = '#e0b13a';
const STACHE = '#2b2240';

/** The glass: a wide head, a pinched waist, a round belly. */
const BODY =
  'M46 60H154C154 100 128 118 126 150C124 170 152 180 150 206C149 220 140 224 128 224H72C60 224 51 220 50 206C48 180 76 170 74 150C72 118 46 100 46 60Z';

/** Handlebar moustache: right half (mirrored for the left), curled up or drooping. */
const STACHE_UP =
  'M100 116C112 110 130 111 142 117C155 123 167 120 171 108C173 100 167 94 161 98C165 102 163 109 156 109C146 109 136 126 120 130C110 132 104 129 100 124Z';
const STACHE_DOWN =
  'M100 116C112 112 130 115 142 123C153 131 165 139 167 151C168 159 161 163 157 157C161 153 157 146 150 144C142 142 132 133 120 132C110 132 104 129 100 124Z';

function Stache({ droop }: { droop: boolean }) {
  const d = droop ? STACHE_DOWN : STACHE_UP;
  return (
    <g className="bb__stache">
      <path d={d} fill={STACHE} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d={d} transform="matrix(-1 0 0 1 200 0)" fill={STACHE} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M108 118q14-4 28 2M92 118q-14-4-28 2" stroke="#fff" strokeOpacity=".35" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </g>
  );
}

/** A cartoon glove at the end of a noodle arm. */
function Arm({ d, hand, className }: { d: string; hand: [number, number]; className?: string }) {
  const [x, y] = hand;
  return (
    <g className={className}>
      <path d={d} stroke={INK} strokeWidth="7" strokeLinecap="round" fill="none" />
      <circle cx={x} cy={y} r="11" fill="#fff" stroke={INK} strokeWidth="4" />
      <path d={`M${x - 5} ${y - 2}q4 3 0 7`} stroke={INK} strokeWidth="2.5" strokeLinecap="round" fill="none" />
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

function Brows({ mood }: { mood: BardakMood }) {
  const d =
    mood === 'sayiyor'
      ? ['M66 70l30 10', 'M134 70l-30 10']
      : mood === 'hayaksi'
        ? ['M68 64q14-10 28-2', 'M132 64q-14-10-28-2']
        : mood === 'dusunuyor'
          ? ['M68 74q14-6 28 0', 'M106 64q14-12 28-2']
          : ['M68 70q14-10 28-2', 'M132 70q-14-10-28-2'];
  return (
    <g stroke={STACHE} strokeWidth="8" strokeLinecap="round" fill="none">
      <path d={d[0]} />
      <path d={d[1]} />
    </g>
  );
}

function Eyes({ mood }: { mood: BardakMood }) {
  if (mood === 'tebrikler') {
    return (
      <g stroke={INK} strokeWidth="6" strokeLinecap="round" fill="none">
        <path d="M70 96q12-16 24 0" />
        <path d="M106 96q12-16 24 0" />
      </g>
    );
  }
  const [px, py, pr] = mood === 'dusunuyor' ? [4, -6, 7] : mood === 'hayaksi' ? [0, 0, 3.5] : mood === 'sayiyor' ? [0, 2, 7] : [1, 3, 7.5];
  const ry = mood === 'hayaksi' ? 18 : 16;
  return (
    <g>
      <ellipse cx="82" cy="92" rx="14" ry={ry} fill="#fff" stroke={INK} strokeWidth="4" />
      <ellipse cx="118" cy="92" rx="14" ry={ry} fill="#fff" stroke={INK} strokeWidth="4" />
      <circle className="bb__pupil" cx={82 + px} cy={92 + py} r={pr} fill="#2b2240" />
      <circle className="bb__pupil" cx={118 + px} cy={92 + py} r={pr} fill="#2b2240" />
      {pr > 4 ? (
        <>
          <circle cx={85 + px} cy={88 + py} r="2.4" fill="#fff" />
          <circle cx={121 + px} cy={88 + py} r="2.4" fill="#fff" />
        </>
      ) : null}
    </g>
  );
}

function Mouth({ mood }: { mood: BardakMood }) {
  switch (mood) {
    case 'tebrikler':
      return (
        <g>
          <path d="M84 134q16 28 32 0z" fill="#6b1d1d" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M91 146q9 7 18 0q-9-5-18 0z" fill="#ff8c78" />
        </g>
      );
    case 'hayaksi':
      return <ellipse cx="100" cy="143" rx="8" ry="9" fill="#6b1d1d" stroke={INK} strokeWidth="4" />;
    case 'sayiyor':
      return <path d="M88 137q12 9 24 0z" fill="#fff" stroke={INK} strokeWidth="4" strokeLinejoin="round" />;
    case 'dusunuyor':
      return <path d="M94 140q8-4 14 0" stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none" />;
    default:
      return (
        <g>
          <path d="M86 135q14 18 28 0z" fill="#6b1d1d" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M88 136h24v4q-12 3-24 0z" fill="#fff" />
        </g>
      );
  }
}

function Arms({ mood }: { mood: BardakMood }) {
  switch (mood) {
    case 'tebrikler':
      return (
        <>
          <Arm className="bb__arm bb__arm--l" d="M68 128q-26-6-32-44" hand={[34, 78]} />
          <Arm className="bb__arm bb__arm--r" d="M132 128q26-6 32-44" hand={[166, 78]} />
        </>
      );
    case 'hayaksi':
      return (
        <>
          <Arm className="bb__arm bb__arm--l" d="M68 128q-30 4-34-22" hand={[34, 102]} />
          <Arm className="bb__arm bb__arm--r" d="M132 128q34-2 36-30" hand={[168, 94]} />
        </>
      );
    case 'sayiyor':
      return (
        <>
          <Arm className="bb__arm bb__arm--l" d="M70 132q-22 16-12 40" hand={[60, 176]} />
          <g className="bb__arm bb__arm--count">
            <Arm d="M132 128q28-8 32-48" hand={[166, 74]} />
            <path d="M166 63v-16" stroke={INK} strokeWidth="8" strokeLinecap="round" />
            <path d="M166 63v-16" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
          </g>
        </>
      );
    case 'dusunuyor':
      return (
        <>
          <Arm className="bb__arm bb__arm--l" d="M70 132q-22 16-12 40" hand={[60, 176]} />
          <Arm className="bb__arm bb__arm--r bb__arm--twirl" d="M132 130q30 6 30-16" hand={[164, 108]} />
        </>
      );
    default:
      return (
        <>
          <Arm className="bb__arm bb__arm--l" d="M70 132q-22 16-12 40" hand={[60, 176]} />
          <Arm className="bb__arm bb__arm--r bb__arm--wave" d="M132 128q28-10 32-46" hand={[166, 76]} />
        </>
      );
  }
}

export function BardakBey({
  size = 96,
  className = '',
  mood = 'selam',
  tea,
  spill = false,
}: {
  size?: number;
  className?: string;
  mood?: BardakMood;
  /** Tea colour; defaults to tavşan kanı when he cheers, and plain tea otherwise. */
  tea?: string;
  /** Draw a puddle of tea beside the saucer, for when he tips over. */
  spill?: boolean;
}) {
  const clip = useId();
  const fill = tea ?? (mood === 'tebrikler' ? TAVSAN_KANI : TEA);
  return (
    <svg
      className={`bardak-bey bb--${mood} ${className}`}
      width={(size * 200) / 250}
      height={size}
      viewBox="0 0 200 250"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={clip}>
          <path d={BODY} />
        </clipPath>
      </defs>
      {spill ? <ellipse className="bb__spill" cx="200" cy="232" rx="58" ry="10" fill={TEA} opacity=".85" /> : null}
      <g className="bb__saucer">
        <ellipse cx="100" cy="236" rx="86" ry="11" fill="#2b2240" opacity=".14" />
        <ellipse cx="100" cy="228" rx="90" ry="16" fill="#fff" stroke={INK} strokeWidth="5" />
        <ellipse cx="100" cy="228" rx="68" ry="10" fill="none" stroke="#d1252c" strokeWidth="7" strokeDasharray="13 7" />
        <ellipse cx="100" cy="228" rx="80" ry="13" fill="none" stroke={GOLD} strokeWidth="2.5" strokeDasharray="2 6" />
      </g>
      <g className="bb__body">
        <path className="bb__tuft" d="M104 56c-18-8-4-26 8-18c8 6-2 14-8 8" stroke={INK} strokeWidth="5" strokeLinecap="round" fill="none" opacity=".5" />
        <path d={BODY} fill="#fff" fillOpacity=".6" />
        <g clipPath={`url(#${clip})`}>
          <rect className="bb__tea" x="30" y="100" width="140" height="130" fill={fill} />
          <path d="M40 101q60 8 120 0" stroke="#fff" strokeOpacity=".35" strokeWidth="4" fill="none" />
        </g>
        <path d={BODY} fill="none" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        <path d="M46 60H154" stroke={GOLD} strokeWidth="7" strokeLinecap="round" />
        <path d="M74 150q26 7 52 0" stroke={GOLD} strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M58 74q-2 16 8 30" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".85" />
        <path d="M60 188q-2 12 5 22" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".6" />
        <circle cx="66" cy="114" r="9" fill="#ff8c78" opacity=".55" />
        <circle cx="134" cy="114" r="9" fill="#ff8c78" opacity=".55" />
        <Brows mood={mood} />
        <Eyes mood={mood} />
        <Mouth mood={mood} />
        <Stache droop={mood === 'hayaksi'} />
        <ellipse cx="100" cy="110" rx="12" ry="10" fill="#e4573d" stroke={INK} strokeWidth="4" />
        <ellipse cx="96" cy="106" rx="3.5" ry="2.5" fill="#fff" opacity=".7" />
        <Arms mood={mood} />
        {mood === 'hayaksi' ? (
          <>
            <path className="bb__sweat" d="M150 64q-8 11 0 16q8-5 0-16z" fill="#8fd3ff" stroke={INK} strokeWidth="3" />
            <path className="bb__sweat bb__sweat--2" d="M44 70q-6 9 0 13q6-4 0-13z" fill="#8fd3ff" stroke={INK} strokeWidth="3" />
          </>
        ) : null}
      </g>
      {mood === 'tebrikler' ? (
        <>
          <Star x={22} y={40} />
          <Star x={180} y={34} r={11} />
          <Star x={186} y={136} r={7} />
        </>
      ) : null}
      {mood === 'dusunuyor' ? (
        <text className="bb__q" x="28" y="52" fontFamily="'Baloo 2 Variable', 'Baloo 2', sans-serif" fontWeight="800" fontSize="40" fill={INK}>
          ?
        </text>
      ) : null}
    </svg>
  );
}
