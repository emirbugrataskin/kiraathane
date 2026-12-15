import { useId } from 'react';
import type { IkramId, KupaId } from './catalog';

/**
 * The drawings of the tea table. Everything here is hand-written SVG in the illustration palette
 * (`--color-saucer-*`, `--color-gold`, `--color-crust`… in index.css), which never appears in
 * the interface itself. All drawings are decoration: callers put the words next to them.
 */

const v = (name: string) => `var(--color-${name})`;

// ---------------------------------------------------------------------------------------------
// The saucer: the classic white kıraathane tabağı with ten red panels, gold sprigs between them
// and a black flower in the middle. Drawn top-down around (0, 0) with a radius of 48, so it can
// be squashed into perspective under a glass or spun as a loader.
// ---------------------------------------------------------------------------------------------

/** Scalloped rim: 24 soft waves around the edge. */
const RIM = (() => {
  const pts: string[] = [];
  const steps = 192;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = 47 + 1.1 * Math.cos(a * 24);
    pts.push(`${(Math.sin(a) * r).toFixed(2)},${(-Math.cos(a) * r).toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
})();

const PANEL = 'M-6.6,-45.2 Q0,-46.6 6.6,-45.2 L4.8,-34.2 Q0,-33.2 -4.8,-34.2 Z';
const TEN = Array.from({ length: 10 }, (_, i) => i * 36);

function Sprig() {
  return (
    <g fill={v('gold')} stroke={v('gold')} strokeLinecap="round">
      <path d="M0,-4.2C-1.5,-2.2-1.5,-.2 0,1.4 1.5,-.2 1.5,-2.2 0,-4.2Z" stroke="none" />
      <path d="M-1,1.6C-4,1.2-5.2,-1.8-3.2,-3.1M1,1.6C4,1.2 5.2,-1.8 3.2,-3.1M-2.4,3.6H2.4" fill="none" strokeWidth=".9" />
      <circle cx="-3.4" cy="-3.6" r=".8" stroke="none" />
      <circle cx="3.4" cy="-3.6" r=".8" stroke="none" />
    </g>
  );
}

/** The saucer as an SVG group, for use inside another drawing. */
export function TabakG({ gold = false }: { gold?: boolean }) {
  return (
    <g>
      <path d={RIM} fill={v('saucer')} stroke={gold ? v('gold') : v('saucer-shade')} strokeWidth={gold ? 2.6 : 1} />
      <circle r="31" fill="none" stroke={v('saucer-shade')} strokeWidth="1.4" />
      {TEN.map((a) => (
        <path key={a} d={PANEL} transform={`rotate(${a})`} fill={v('saucer-red')} stroke={v('saucer-red')} strokeWidth="1.4" strokeLinejoin="round" />
      ))}
      {TEN.map((a) => (
        <g key={a} transform={`rotate(${a + 18}) translate(0 -39.5)`}>
          <Sprig />
        </g>
      ))}
      <g fill="none" stroke="#1f1d1a" strokeWidth=".9">
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i} transform={`rotate(${i * 45})`}>
            <path d="M0,-2.6C-3,-5.4-3,-10 0,-13 3,-10 3,-5.4 0,-2.6Z" />
            <circle cy="-14.8" r="1.1" fill="#1f1d1a" stroke="none" />
          </g>
        ))}
        <circle r="2.8" />
        <circle r="1.3" fill="#1f1d1a" stroke="none" />
      </g>
    </g>
  );
}

/** The saucer seen from above. */
export function CayTabagi({ size = 96, gold = false, spin = false, className }: { size?: number; gold?: boolean; spin?: boolean; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true" focusable="false" className={className}>
      <g className={spin ? 'animate-spin-slow svg-pivot' : undefined}>
        <TabakG gold={gold} />
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------------------------
// The ince belli glass, drawn in a 32 × 40 box with its foot at y = 35.5.
// ---------------------------------------------------------------------------------------------

export function GlassG({ steam = false }: { steam?: boolean }) {
  return (
    <g>
      {steam ? (
        <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" fill="none">
          <path d="M12 9c-1.500-1.500 1.500-3 0-4.500" className="animate-steam" />
          <path d="M16 9c-1.500-1.500 1.500-3 0-4.500" className="animate-steam [animation-delay:0.6s]" />
          <path d="M20 9c-1.500-1.500 1.500-3 0-4.500" className="animate-steam [animation-delay:1.2s]" />
        </g>
      ) : null}
      <path
        d="M10.200 17.500h11.600c-.500 2.300-2 3.700-2 6.300 0 3.400 3 4.800 3 8.700a2 2 0 0 1-2 2h-9.600a2 2 0 0 1-2-2c0-3.900 3-5.300 3-8.700 0-2.600-1.500-4-2-6.300z"
        fill={v('tea')}
      />
      <path
        d="M9 13h14c0 5-3 6.500-3 10.800 0 3.700 3.200 5 3.200 9a2.700 2.700 0 0 1-2.700 2.700h-9A2.700 2.700 0 0 1 8.800 32.800c0-4 3.200-5.300 3.200-9C12 19.500 9 18 9 13z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </g>
  );
}

/** The saucer in perspective, sized for the 32 × 40 glass box. */
export function SaucerUnderGlass() {
  return (
    <g>
      <g transform="translate(16 36.3) scale(0.3 0.078)">
        <TabakG />
      </g>
      <ellipse cx="16" cy="35.7" rx="5.2" ry="0.9" fill={v('saucer-shade')} />
    </g>
  );
}

/**
 * Loading: a steaming glass on a slowly turning saucer, and every few seconds the glass rocks as
 * if someone stirred it. Under reduced motion it is a still tea combo.
 */
export function TabakLoader({ size = 120, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" aria-hidden="true" focusable="false" className={className}>
      <g transform="translate(60 100) scale(1.08 0.36)">
        <g className="animate-spin-slow svg-pivot">
          <TabakG />
        </g>
      </g>
      <ellipse cx="60" cy="98.6" rx="13" ry="2.4" fill={v('saucer-shade')} />
      <g transform="translate(24.8 20.4) scale(2.2)">
        <g className="animate-clink svg-pivot-bottom">
          <GlassG steam />
        </g>
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------------------------
// Çay pulu: the paper tea token, with a perforated edge.
// ---------------------------------------------------------------------------------------------

export function CayPulu({ size = 24, className }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, '');
  const holes: [number, number][] = [];
  for (let x = 9; x <= 55; x += 5.75) holes.push([x, 6], [x, 58]);
  for (let y = 11.75; y <= 52.25; y += 5.75) holes.push([7, y], [57, y]);
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false" className={className}>
      <defs>
        <mask id={`perf-${id}`}>
          <rect x="7" y="6" width="50" height="52" fill="#fff" />
          {holes.map(([cx, cy]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="2.1" fill="#000" />
          ))}
        </mask>
      </defs>
      <g transform="rotate(-6 32 32)">
        <rect x="7" y="6" width="50" height="52" fill={v('stamp')} mask={`url(#perf-${id})`} />
        <rect x="12.5" y="11.5" width="39" height="41" fill="none" stroke={v('saucer-red')} strokeWidth="2" />
        <g transform="translate(18.5 12) scale(0.85)" color={v('crust-dark')}>
          <SaucerUnderGlass />
          <GlassG />
        </g>
        <path d="M17 47.5h30" stroke={v('gold')} strokeWidth="1.6" strokeDasharray="2 2.2" />
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------------------------
// Ikram: what goes with tea.
// ---------------------------------------------------------------------------------------------

const SESAME = Array.from({ length: 26 }, (_, i) => {
  const a = (i / 26) * Math.PI * 2 + (i % 3) * 0.12;
  const r = 15 + ((i * 7) % 5) * 1.7;
  return { x: 32 + Math.sin(a) * r, y: 32 - Math.cos(a) * r, rot: (a * 180) / Math.PI + (i % 2 ? 30 : -20) };
});

export function SimitArt({ size = 48 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <circle cx="32" cy="32" r="19" fill="none" stroke={v('crust')} strokeWidth="14" />
      <circle cx="32" cy="32" r="19" fill="none" stroke={v('crust-dark')} strokeWidth="14" strokeDasharray="2.2 5.2" opacity=".35" transform="rotate(8 32 32)" />
      <circle cx="32" cy="32" r="22.5" fill="none" stroke="#fff" strokeWidth="1.6" opacity=".18" strokeDasharray="14 9" />
      {SESAME.map((s, i) => (
        <ellipse key={i} cx={s.x} cy={s.y} rx="1.5" ry=".8" fill={v('sesame')} transform={`rotate(${s.rot} ${s.x} ${s.y})`} />
      ))}
    </svg>
  );
}

/** A foil-wrapped triangle of spreadable cheese, one corner peeled open, with its red tear strip. */
export function UcgenPeynirArt({ size = 48 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {/* sides */}
      <path d="M8 30 38 46v10L8 40Z" style={{ fill: `color-mix(in oklab, ${v('silver')} 80%, black)` }} />
      <path d="M38 46 56 20v10L38 56Z" fill={v('silver-dark')} />
      {/* foil top */}
      <path d="M8 30 56 20 38 46Z" fill={v('silver')} />
      <path d="M8 30 56 20" stroke="#fff" strokeWidth="1.2" opacity=".6" />
      {/* peeled corner: the cheese shows */}
      <path d="M38 46 31.5 42.5 37 37.5 42.5 40Z" fill={v('sesame')} />
      <path d="M31.5 42.5 37 37.5 33 33Z" fill={v('silver')} stroke={v('silver-dark')} strokeWidth=".8" strokeLinejoin="round" />
      {/* red tear strip along the front edge, with its tab */}
      <path d="M8 34.5 38 50.5" stroke={v('saucer-red')} strokeWidth="2.4" />
      <path d="M8 34.5 4 36.5 5 39.5 8 37.5Z" fill={v('saucer-red')} />
      {/* round label */}
      <ellipse cx="34" cy="29" rx="6.5" ry="3.6" fill="#fff" opacity=".9" />
      <ellipse cx="34" cy="29" rx="4" ry="2" fill={v('saucer-red')} opacity=".85" />
    </svg>
  );
}

function Cube({ x, y, s }: { x: number; y: number; s: number }) {
  const h = s * 0.55;
  return (
    <g>
      <path d={`M${x} ${y}l${s} ${h}v${s}l${-s} ${-h}Z`} fill={v('lokum')} />
      <path d={`M${x + s} ${y + h}l${s} ${-h}v${s}l${-s} ${h}Z`} style={{ fill: `color-mix(in oklab, ${v('lokum')} 78%, black)` }} />
      <path d={`M${x} ${y}l${s} ${-h}l${s} ${h}l${-s} ${h}Z`} style={{ fill: `color-mix(in oklab, ${v('lokum')} 35%, white)` }} />
      <circle cx={x + s * 0.7} cy={y - h * 0.1} r=".9" fill="#fff" />
      <circle cx={x + s * 1.25} cy={y + h * 0.2} r=".9" fill="#fff" />
      <circle cx={x + s * 1.0} cy={y - h * 0.55} r=".7" fill="#fff" />
    </g>
  );
}

export function LokumArt({ size = 48 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <Cube x={6} y={34} s={13} />
      <Cube x={32} y={34} s={13} />
      <Cube x={19} y={20} s={13} />
    </svg>
  );
}

export function CayArt({ size = 48 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-6 -2 44 44" aria-hidden="true" focusable="false" className="text-ink">
      <SaucerUnderGlass />
      <GlassG steam />
    </svg>
  );
}

export function IkramArt({ id, size = 48 }: { id: IkramId; size?: number }) {
  switch (id) {
    case 'cay':
      return <CayArt size={size} />;
    case 'simit':
      return <SimitArt size={size} />;
    case 'peynir':
      return <UcgenPeynirArt size={size} />;
    case 'lokum':
      return <LokumArt size={size} />;
  }
}

// ---------------------------------------------------------------------------------------------
// Trophies.
// ---------------------------------------------------------------------------------------------

const RAYS = Array.from({ length: 12 }, (_, i) => i * 30);

function Rays() {
  return (
    <g className="animate-spin-rays svg-pivot" opacity=".28">
      {RAYS.map((a) => (
        <path key={a} d="M0 0 L-4 -48 L4 -48 Z" transform={`rotate(${a})`} fill={v('gold')} />
      ))}
    </g>
  );
}

export function AltinTabakArt({ size = 64, shine = false }: { size?: number; shine?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true" focusable="false">
      {shine ? <Rays /> : null}
      <g transform="scale(.82)">
        <TabakG gold />
      </g>
    </svg>
  );
}

export function DemlikArt({ size = 64, shine = false }: { size?: number; shine?: boolean }) {
  const body = v('silver');
  const line = v('silver-dark');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {shine ? (
        <g transform="translate(32 34) scale(.66)">
          <Rays />
        </g>
      ) : null}
      <g stroke={line} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
        <path d="M14 42Q7 46 14 52" fill="none" />
        <path d="M50 44 58 37l1.5 2.2L52 49" fill={body} />
        <path d="M14 40q0-6 8-6h20q8 0 8 6v12q0 6-8 6H22q-8 0-8-6Z" fill={body} />
        <path d="M42 26 50 19.5l1.2 2L43 30" fill={body} />
        <path d="M22 22q0-4 5-4h10q5 0 5 4v8q0 4-5 4H27q-5 0-5-4Z" fill={body} />
        <path d="M22 23Q15.5 26.5 22 31" fill="none" />
        <path d="M25 18q7-5 14 0" fill={body} />
        <circle cx="32" cy="12.8" r="2.4" fill={v('gold')} />
      </g>
      <path d="M18 46h28" stroke="#fff" strokeWidth="1.5" opacity=".45" strokeLinecap="round" />
      <path d="M26 25h11" stroke="#fff" strokeWidth="1.3" opacity=".45" strokeLinecap="round" />
    </svg>
  );
}

export function KasikArt({ size = 64, shine = false }: { size?: number; shine?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {shine ? (
        <g transform="translate(32 32) scale(.66)">
          <Rays />
        </g>
      ) : null}
      <path d="M24 40 52 11" stroke={v('copper')} strokeWidth="4" strokeLinecap="round" />
      <path d="M24 40 52 11" stroke="#fff" strokeWidth="1" strokeLinecap="round" opacity=".35" />
      <ellipse cx="18" cy="46" rx="9" ry="6" transform="rotate(-45 18 46)" fill={v('copper')} stroke={v('crust-dark')} strokeWidth="1.2" />
      <ellipse cx="16.5" cy="44.5" rx="4" ry="2" transform="rotate(-45 16.5 44.5)" fill="#fff" opacity=".35" />
      <circle cx="53" cy="10" r="2.6" fill={v('copper')} stroke={v('crust-dark')} strokeWidth="1" />
    </svg>
  );
}

export function KupaArt({ id, size = 64, shine = false }: { id: KupaId; size?: number; shine?: boolean }) {
  switch (id) {
    case 'tabak':
      return <AltinTabakArt size={size} shine={shine} />;
    case 'demlik':
      return <DemlikArt size={size} shine={shine} />;
    case 'kasik':
      return <KasikArt size={size} shine={shine} />;
  }
}
