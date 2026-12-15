import { useMemo } from 'react';
import { encode } from 'uqr';

const BORDER = 2;
const POSITION = 2;

/**
 * A QR code drawn for this app: dark modules on paper, rounded finder eyes and a tea glass in the
 * middle (high error correction keeps it readable). The modules ripple in from the centre once,
 * when the code first appears.
 */
export function QrCode({ value, size = 240, label }: { value: string; size?: number; label: string }) {
  const qr = useMemo(() => encode(value, { ecc: 'H', border: BORDER }), [value]);
  const n = qr.size;
  const centre = (n - 1) / 2;
  // The glass sits on a paper square about a fifth of the code wide, well inside what level H restores.
  const hole = Math.ceil(n * 0.2) | 1;
  const holeStart = (n - hole) / 2;
  const inHole = (x: number, y: number) => x >= holeStart && x < holeStart + hole && y >= holeStart && y < holeStart + hole;
  const maxDist = Math.hypot(centre, centre);

  const modules: React.ReactNode[] = [];
  qr.data.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (!dark || qr.types[y]?.[x] === POSITION || inHole(x, y)) return;
      const delay = Math.round((Math.hypot(x - centre, y - centre) / maxDist) * 520);
      modules.push(
        <rect
          key={`${x}-${y}`}
          x={x + 0.08}
          y={y + 0.08}
          width={0.84}
          height={0.84}
          rx={0.28}
          className="kd-qr-mod"
          style={{ animationDelay: `${delay}ms` }}
        />,
      );
    }),
  );

  const eyes = [
    [BORDER, BORDER],
    [n - BORDER - 7, BORDER],
    [BORDER, n - BORDER - 7],
  ] as const;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${n} ${n}`}
      role="img"
      aria-label={label}
      className="kd-qr block rounded-md"
      shapeRendering="geometricPrecision"
    >
      <rect width={n} height={n} fill="var(--color-paper)" />
      <g fill="var(--color-paper-ink)">{modules}</g>
      {eyes.map(([x, y], i) => (
        <g key={i} className="kd-qr-eye" style={{ animationDelay: `${560 + i * 90}ms`, transformOrigin: `${x + 3.5}px ${y + 3.5}px` }}>
          <rect x={x + 0.5} y={y + 0.5} width={6} height={6} rx={1.8} fill="none" stroke="var(--color-paper-ink)" strokeWidth={1} />
          <rect x={x + 2} y={y + 2} width={3} height={3} rx={0.9} fill="var(--color-paper-ink)" />
        </g>
      ))}
      <g className="kd-qr-eye" style={{ animationDelay: '760ms', transformOrigin: `${n / 2}px ${n / 2}px` }}>
        <rect x={holeStart + 0.3} y={holeStart + 0.3} width={hole - 0.6} height={hole - 0.6} rx={1.4} fill="var(--color-paper)" />
        {/* The app's tea glass, scaled into the hole. */}
        <g transform={`translate(${n / 2 - hole * 0.32} ${holeStart + hole * 0.1}) scale(${(hole * 0.64) / 32})`}>
          <path
            d="M10.2 17.5h11.6c-.5 2.3-2 3.7-2 6.3 0 3.4 3 4.8 3 8.7a2 2 0 0 1-2 2h-9.6a2 2 0 0 1-2-2c0-3.900 3-5.300 3-8.700 0-2.600-1.500-4-2-6.300z"
            fill="var(--color-tea)"
          />
          <path
            d="M9 13h14c0 5-3 6.5-3 10.8 0 3.7 3.2 5 3.2 9a2.7 2.7 0 0 1-2.7 2.7h-9A2.7 2.7 0 0 1 8.8 32.8c0-4 3.2-5.3 3.2-9C12 19.5 9 18 9 13z"
            fill="none"
            stroke="var(--color-paper-ink)"
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
          <path d="M5 38.5h22" stroke="var(--color-paper-ink)" strokeWidth={1.8} strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}
