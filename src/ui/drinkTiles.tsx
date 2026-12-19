import { useId, type ReactNode } from 'react';
import type { OkeyTone } from './okeyTone';

/**
 * The letter tiles of the two coffee worlds, in place of okey tiles (design: "Okey taşının
 * kahvedeki karşılığı"). Türk kahvesi: a cube of lokum seen a little from the side, dusted with
 * powdered sugar, the letter on its cut face. Filtre kahve: a cup seen from above with the letter
 * drawn in the milk foam (latte art). Purely visual, like `OkeyTile`.
 */

export type TileResult = 'right' | 'wrong';

const EDGE = '#3a1c12';

/** Lokum flavours, one per okey colour so neighbouring tiles still differ. [light, mid, side, ink]. */
const FLAVOUR: Record<OkeyTone, readonly [string, string, string, string]> = {
  orange: ['#fff09a', '#f2bd1f', '#b47a08', '#5a3500'], // limon
  red: ['#ffb3c7', '#e2537c', '#a92b50', '#5e0f2a'], // gül
  blue: ['#d6f5d0', '#7cc47a', '#3f8a48', '#173d1d'], // nane
  black: ['#fbf0d6', '#e7cc96', '#b8955a', '#3f2a10'], // fıstıklı
};

/** Powdered sugar specks: fixed positions (fractions of the face), so tiles never shimmer on re-render. */
const SPECKS: readonly (readonly [number, number, number])[] = [
  [0.12, 0.1, 1.2], [0.3, 0.06, 0.9], [0.55, 0.12, 1.3], [0.8, 0.08, 1], [0.92, 0.2, 0.8], [0.2, 0.28, 0.8],
  [0.68, 0.3, 1], [0.08, 0.55, 1.1], [0.9, 0.5, 1.2], [0.16, 0.82, 1.2], [0.4, 0.9, 0.9], [0.62, 0.86, 1.3],
  [0.86, 0.88, 1], [0.48, 0.18, 0.7], [0.74, 0.7, 0.8], [0.26, 0.66, 0.7],
];

/** One lokum: `w` × `h` front face in a box 18 wider and 16 taller for the top and side faces. */
function LokumShape({ text, tone, w, h, fontSize, result }: { text: ReactNode; tone: OkeyTone; w: number; h: number; fontSize: number; result?: TileResult }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [light, mid, side, ink] = FLAVOUR[tone];
  const x0 = 4;
  const y0 = 16;
  const right = x0 + w;
  const far = right + 10;
  const bite = result === 'wrong';
  return (
    <>
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={mid} />
        </linearGradient>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".95" />
          <stop offset=".38" stopColor="#fff" stopOpacity=".25" />
          <stop offset=".7" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity=".35" />
        </linearGradient>
        {bite ? (
          <mask id={`${id}m`}>
            <rect x="-10" y="-20" width={far + 20} height={h + 60} fill="#fff" />
            <circle cx={far - 2} cy="6" r="13" fill="#000" />
            <circle cx={far - 17} cy="3" r="8" fill="#000" />
          </mask>
        ) : null}
      </defs>
      {/* the little drift of sugar it sits in */}
      <ellipse cx={(far + x0) / 2} cy={y0 + h + 3} rx={(far - x0) / 2 + 2} ry="4.5" fill="#fff" opacity=".95" />
      <g mask={bite ? `url(#${id}m)` : undefined}>
        <path d={`M${right} ${y0 + 1}L${far} ${y0 - 11}V${y0 + h - 12}L${right} ${y0 + h}Z`} fill={side} stroke={EDGE} strokeWidth="2.2" strokeLinejoin="round" />
        <path d={`M${right} ${y0 + 1}L${far} ${y0 - 11}V${y0 + h - 12}L${right} ${y0 + h}Z`} fill="#fff" opacity=".35" />
        <path d={`M${x0 + 2} ${y0}L${x0 + 12} ${y0 - 11}H${far}L${right} ${y0}Z`} fill="#fffaf5" stroke={EDGE} strokeWidth="2.2" strokeLinejoin="round" />
        <rect x={x0} y={y0} width={w} height={h} rx="6" fill={`url(#${id}g)`} stroke={EDGE} strokeWidth="2.2" />
        <rect x={x0 + 5} y={y0 + 6} width={w - 10} height={h - 11} rx="4" fill={light} opacity=".35" />
        <rect x={x0} y={y0} width={w} height={h} rx="6" fill={`url(#${id}p)`} />
        {SPECKS.map(([fx, fy, r], i) => (
          <circle key={i} cx={x0 + 2 + fx * (w - 4)} cy={y0 + 2 + fy * (h - 4)} r={r} fill="#fff" opacity=".85" />
        ))}
        {tone === 'black'
          ? [
              [x0 + 6, y0 + 6],
              [right - 9, y0 + h - 8],
              [right - 8, y0 + 8],
              [x0 + 7, y0 + h - 9],
            ].map(([x, y], i) => <path key={i} d={`M${x} ${y}l3 -2 3 1 0 3 -3 2 -3 -1z`} fill="#6aa33a" stroke="#2f5a1d" strokeWidth="1" />)
          : null}
        <path d={`M${x0 + 4} ${y0 + 5}v${h * 0.45}`} stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity=".55" />
        <text
          x={x0 + w / 2}
          y={y0 + h / 2 + fontSize * 0.36}
          textAnchor="middle"
          fontFamily="var(--font-display)"
          fontWeight="800"
          fontSize={fontSize}
          fill={ink}
          stroke="#fff"
          strokeWidth="3"
          paintOrder="stroke"
          strokeLinejoin="round"
        >
          {text}
        </text>
      </g>
      {bite
        ? [
            [far - 6, y0 + h - 4],
            [far - 14, y0 + h - 8],
            [far - 2, y0 + h + 2],
          ].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.6" fill={mid} stroke={EDGE} strokeWidth=".8" />)
        : null}
      {result === 'right' ? (
        <>
          <path d={`M${x0 + w / 2 + 4} ${y0 - 6}L${x0 + w / 2 + 16} -12`} stroke={EDGE} strokeWidth="4.5" strokeLinecap="round" />
          <path d={`M${x0 + w / 2 + 4} ${y0 - 6}L${x0 + w / 2 + 16} -12`} stroke="#e8c48a" strokeWidth="2.2" strokeLinecap="round" />
        </>
      ) : null}
    </>
  );
}

/** A lokum letter tile, `height` tall. */
export function LokumTile({ face, tone, height, result }: { face: ReactNode; tone: OkeyTone; height: number; result?: TileResult }) {
  return (
    <svg className="dtile__art" viewBox="-2 -16 66 80" width={Math.round((height * 66) / 80)} height={height} aria-hidden="true" focusable="false">
      <LokumShape text={face} tone={tone} w={42} h={42} fontSize={28} result={result} />
    </svg>
  );
}

/** A latte seen from above, the letter drawn in the foam. */
export function LatteTile({ face, height, result }: { face: ReactNode; height: number; result?: TileResult }) {
  const wrong = result === 'wrong';
  return (
    <svg className="dtile__art" viewBox="0 0 64 64" width={height} height={height} aria-hidden="true" focusable="false">
      <circle cx="31" cy="33" r="29" fill="#fff" stroke="#1f1a17" strokeWidth="2.2" />
      <circle cx="31" cy="33" r="24" fill="none" stroke="#e9e2d6" strokeWidth="1.5" />
      {wrong ? <path d="M40 44c8 2 15 6 12 11-3 4-11 1-14-3z" fill="#8a5232" stroke="#1f1a17" strokeWidth="1.6" /> : null}
      <rect x="49" y="27" width="12" height="9" rx="4.5" fill="#fff" stroke="#1f1a17" strokeWidth="2.2" />
      <circle cx="31" cy="31" r="20" fill="#fff" stroke="#1f1a17" strokeWidth="2.4" />
      <circle cx="31" cy="31" r="16" fill={wrong ? '#6b3a22' : '#8a5232'} />
      <circle cx="31" cy="31" r="15" fill="none" stroke="#c48a5a" strokeWidth="2.5" />
      {result === 'right' ? (
        <path d="M31 43c-9-6-12-10-12-14 0-4 3-6 6-6 3 0 5 2 6 4 1-2 3-4 6-4 3 0 6 2 6 6 0 4-3 8-12 14z" fill="#f6e3c8" />
      ) : null}
      <text
        x="31"
        y={result === 'right' ? 38 : 39}
        textAnchor="middle"
        fontFamily="var(--font-display)"
        fontWeight="800"
        fontSize={result === 'right' ? 18 : 21}
        fill={result === 'right' ? '#6b3a22' : '#fff3e0'}
      >
        {face}
      </text>
      <path d="M22 22q4-4 9-4" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".5" />
    </svg>
  );
}
