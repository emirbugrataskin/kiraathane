import { useLayoutEffect, useRef, useSyncExternalStore, type MouseEvent, type ReactNode } from 'react';
import { BAR, countAt, fromBoardText, other, PIECES, seat, type Position, type Side } from './logic';

/*
 * The board is drawn as the player at the near side sees it: points up and down, home at the bottom
 * right. On a phone it is a tall board that fills the width, with bigger pieces and dice and the
 * finished pieces in a strip below; on a wide screen the tray stands on the right.
 */
interface Shape {
  tall: boolean;
  /** Width of the bar and of the whole playing field, and the field's height. */
  bar: number;
  len: number;
  h: number;
  /** A piece's radius and how far apart pieces stand on a point. */
  r: number;
  gap: number;
  /** Length of a point, and the most a stack may reach. */
  tip: number;
  reach: number;
  pad: number;
  die: number;
}
const W = 44;
const TRAY = 48;
const WIDE: Shape = { tall: false, bar: 36, len: 12 * W + 36, h: 400, r: 17.5, gap: 35, tip: 172, reach: 146, pad: 17, die: 1 };
const TALL: Shape = { tall: true, bar: 28, len: 12 * W + 28, h: 610, r: 20.5, gap: 41, tip: 236, reach: 208, pad: 10, die: 1.45 };

type Pt = readonly [number, number];

/** A point's column from the left, and its middle, by the viewer's own count. */
const columnOf = (d: number) => (d <= 12 ? 12 - d : d - 13);
const middleOf = (g: Shape, d: number) => columnOf(d) * W + W / 2 + (columnOf(d) >= 6 ? g.bar : 0);
/** The `i`-th of `n` pieces on a point; tall stacks close up. */
function spot(g: Shape, d: number, i: number, n: number): Pt {
  const from = g.r + 3.5 + i * Math.min(g.gap, g.reach / Math.max(1, n - 1));
  return [middleOf(g, d), d <= 12 ? g.h - from : from];
}
const barSpot = (g: Shape, mine: boolean, i: number): Pt => [6 * W + g.bar / 2, g.h / 2 + (mine ? 1 : -1) * (g.r * 2.6 + i * g.r * 1.5)];
/** A side's half of the tray: x, y, width, height. */
function trayOf(g: Shape, mine: boolean): readonly [number, number, number, number] {
  if (g.tall) return [mine ? g.len / 2 + 3 : 0, g.h + 10, g.len / 2 - 3, TRAY];
  return [g.len + 10, mine ? g.h / 2 + 5 : 0, TRAY, g.h / 2 - 5];
}
function traySpot(g: Shape, mine: boolean, i: number): Pt {
  if (g.tall) return [mine ? g.len - 12 - i * 17 : 12 + i * 17, g.h + 10 + TRAY / 2];
  return [g.len + 10 + TRAY / 2, mine ? g.h - 9 - i * 12 : 9 + i * 12];
}

/** Where a piece of `side` stands when it is the top one at its own point `d`. */
function topOf(g: Shape, pos: Position, side: Side, viewer: Side, d: number, extra = 0): Pt {
  const mine = side === viewer;
  const n = d === 0 ? pos.off[seat(side)] : countAt(pos, side, d);
  const i = Math.max(0, n - 1 + extra);
  if (d === 0) return traySpot(g, mine, i);
  if (d === BAR) return barSpot(g, mine, i);
  return spot(g, mine ? d : 25 - d, i, Math.max(n, i + 1));
}

const R = WIDE.r;

/** First player: ivory çay pulu. Second player: strong tea. */
function PulG({ side, r, ring = false }: { side: Side; r: number; ring?: boolean }) {
  return (
    <g className={`tavla-pul tavla-pul--${side}`} transform={`scale(${r / R})`}>
      {ring ? <circle r={R + 4} className="tavla-pul__secili" /> : null}
      <circle r={R} className="tavla-pul__govde" />
      <circle r={R * 0.68} className="tavla-pul__cizgi" />
      <path className="tavla-pul__leke" d="M0-6.600q-6 7 0 13.300q6-6.300 0-13.300z" />
    </g>
  );
}

const DOTS: Record<number, readonly Pt[]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, 1], [-1, 1], [1, -1]],
  5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]],
  6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]],
};
function DieG({ n }: { n: number }) {
  return (
    <>
      <rect x="-17" y="-17" width="40" height="40" rx="9" fill="var(--masa-ink)" />
      <rect x="-20" y="-20" width="40" height="40" rx="9" fill="#fff" stroke="var(--masa-ink)" strokeWidth="3" />
      {(DOTS[n] ?? []).map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x * 10.8} cy={y * 10.8} r={n === 1 ? 5 : 3.6} fill={n === 1 ? '#d1252c' : 'var(--masa-ink)'} />
      ))}
    </>
  );
}

function Wood({ g, targets, tray }: { g: Shape; targets?: ReadonlySet<number> | undefined; tray: boolean }) {
  const rim = g.pad - 3;
  const width = g.len + (tray && !g.tall ? 10 + TRAY : 0);
  const height = g.h + (tray && g.tall ? 10 + TRAY : 0);
  return (
    <>
      <rect x={-rim} y={-rim} width={width + rim * 2} height={height + rim * 2} rx="16" fill="var(--masa-wood)" stroke="var(--masa-ink)" strokeWidth="4" />
      {[0, 6 * W + g.bar].map((x) => (
        <rect key={x} x={x} y="0" width={6 * W} height={g.h} rx="4" fill="var(--masa-square)" stroke="var(--masa-ink)" strokeWidth="3" />
      ))}
      {tray
        ? [false, true].map((mine) => {
            const [x, y, w, h] = trayOf(g, mine);
            return <rect key={String(mine)} x={x} y={y} width={w} height={h} rx="6" fill={mine && targets?.has(0) ? '#ffc94d' : '#a86f37'} stroke="var(--masa-ink)" strokeWidth="3" />;
          })
        : null}
      {Array.from({ length: 24 }, (_, i) => i + 1).map((d) => {
        const x = middleOf(g, d);
        const [base, tip] = d <= 12 ? [g.h - 1.5, g.h - g.tip] : [1.5, g.tip];
        const on = targets?.has(d) === true;
        return <polygon key={d} points={`${x - W / 2 + 2},${base} ${x + W / 2 - 2},${base} ${x},${tip}`} className={`tavla__uc ${on ? 'tavla__uc--hedef' : d % 2 ? 'tavla__uc--a' : 'tavla__uc--b'}`} />;
      })}
    </>
  );
}

/** The small board on a Salon table. */
export function TavlaMini({ board }: { board?: string | undefined }) {
  const pos = fromBoardText(board);
  return (
    <svg viewBox={`-17 -17 ${WIDE.len + 34} ${WIDE.h + 34}`} className="block h-auto w-full" aria-hidden="true" focusable="false">
      <Wood g={WIDE} tray={false} />
      <Pieces pos={pos} viewer="m" g={WIDE} />
    </svg>
  );
}

/** A piece that has just moved, and where it came from; `hit` if it sent a rival piece to the bar. */
export interface Landing {
  key: string;
  side: Side;
  from: number;
  to: number;
  hit: boolean;
  before: Position;
}

function Pieces({ pos, viewer, g, picked = null, landing = null }: { pos: Position; viewer: Side; g: Shape; picked?: number | null; landing?: Landing | null }) {
  const still: ReactNode[] = [];
  const moving: ReactNode[] = [];
  for (const side of [other(viewer), viewer]) {
    const mine = side === viewer;
    for (let d = 1; d <= BAR; d++) {
      const n = countAt(pos, side, d);
      for (let i = 0; i < n; i++) {
        const [x, y] = d === BAR ? barSpot(g, mine, i) : spot(g, mine ? d : 25 - d, i, n);
        const top = i === n - 1;
        const body = <PulG side={side} r={g.r} ring={mine && top && picked === d} />;
        let from: Pt | null = null;
        if (landing && top) {
          if (landing.side === side && landing.to === d) from = topOf(g, landing.before, side, viewer, landing.from);
          else if (landing.hit && landing.side !== side && d === BAR) from = topOf(g, landing.before, side, viewer, 25 - landing.to);
        }
        const key = `${side}${d}-${i}`;
        const group = (
          <g key={from ? `${key}-${landing?.key ?? ''}` : key} transform={`translate(${x} ${y})`}>
            {from ? (
              <Slide from={from} to={[x, y]} late={landing?.side !== side}>
                {body}
              </Slide>
            ) : (
              body
            )}
          </g>
        );
        (from ? moving : still).push(group);
      }
    }
  }
  return (
    <>
      {still}
      {moving}
    </>
  );
}

function Tray({ pos, viewer, g }: { pos: Position; viewer: Side; g: Shape }) {
  const [w, h] = g.tall ? [14, 36] : [36, 10];
  return (
    <>
      {(['m', 'o'] as const).flatMap((side) =>
        Array.from({ length: Math.min(PIECES, pos.off[seat(side)]) }, (_, i) => {
          const [x, y] = traySpot(g, side === viewer, i);
          return <rect key={`${side}${i}`} x={x - w / 2} y={y - h / 2} width={w} height={h} rx="3" className={`tavla-toplu tavla-toplu--${side}`} />;
        }),
      )}
    </>
  );
}

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Slides a piece in from where it stood. Mounted once for every landing. */
function Slide({ from, to, late, children }: { from: Pt; to: Pt; late: boolean; children: ReactNode }) {
  const ref = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    const start = `translate(${from[0] - to[0]}px, ${from[1] - to[1]}px)`;
    const run = el.animate([{ transform: start }, { transform: 'translate(0px, 0px)' }], {
      duration: 320,
      delay: late ? 240 : 0,
      fill: 'backwards',
      easing: 'cubic-bezier(0.3, 0, 0.2, 1)',
    });
    return () => run.cancel();
    // Once, when the piece lands (every landing has its own key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <g ref={ref}>{children}</g>;
}

export interface DieView {
  value: number;
  /** How much of it has been played, 0 to 1: the die fades with it. */
  used: number;
}
export interface TavlaBoardProps {
  pos: Position;
  viewer: Side;
  /** The dice on the board, thrown by `thrower`; a new `throwKey` rolls them again. */
  dice: DieView[];
  thrower: Side;
  throwKey: string;
  stamp?: string | null;
  landing?: Landing | null;
  picked?: number | null;
  targets?: ReadonlySet<number>;
  /** Points whose top piece can move. */
  movable?: ReadonlySet<number>;
  onTap?(d: number): void;
  children?: ReactNode;
}

const wide = '(min-width: 640px)';
function useWide(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(wide);
      query.addEventListener('change', changed);
      return () => query.removeEventListener('change', changed);
    },
    () => window.matchMedia(wide).matches,
    () => true,
  );
}

const NONE: ReadonlySet<number> = new Set<number>();

export function TavlaBoard({ pos, viewer, dice, thrower, throwKey, stamp, landing = null, picked = null, targets = NONE, movable = NONE, onTap, children }: TavlaBoardProps) {
  const g = useWide() ? WIDE : TALL;
  const box = { width: g.len + (g.tall ? 0 : 10 + TRAY) + g.pad * 2, height: g.h + (g.tall ? 10 + TRAY : 0) + g.pad * 2 };
  /** A tap area in board units as percentages of the drawing. */
  const area = (x: number, y: number, w: number, h: number) => ({
    left: `${((x + g.pad) / box.width) * 100}%`,
    top: `${((y + g.pad) / box.height) * 100}%`,
    width: `${(w / box.width) * 100}%`,
    height: `${(h / box.height) * 100}%`,
  });
  const rival = other(viewer);
  const center = thrower === viewer ? 9 * W + g.bar : 3 * W;
  const apart = 52 * g.die;
  const half = g.h / 2 - 10;

  const spots = [
    ...Array.from({ length: 24 }, (_, i) => 24 - i).map((d) => ({
      d,
      style: area(middleOf(g, d) - W / 2, d <= 12 ? g.h - half : 0, W, half),
      label: `${d}. hane, ${countAt(pos, viewer, d) > 0 ? `${countAt(pos, viewer, d)} pulun` : countAt(pos, rival, 25 - d) > 0 ? `rakibin ${countAt(pos, rival, 25 - d)} pulu` : 'boş'}`,
    })),
    { d: BAR, style: area(6 * W, g.h / 2, g.bar, g.h / 2), label: `Kırık pulların: ${pos.bar[seat(viewer)]}` },
    { d: 0, style: area(...trayOf(g, true)), label: `Topladıkların: ${pos.off[seat(viewer)]}` },
  ];

  const live = (d: number) => targets.has(d) || movable.has(d);
  /** Points are narrower than a fingertip on a phone: a tap just beside a live one counts for it. */
  const tap = (d: number, event: MouseEvent<HTMLButtonElement>) => {
    if (d >= 1 && d <= 24 && !live(d) && event.detail > 0) {
      const rect = event.currentTarget.getBoundingClientRect();
      const right = event.clientX > rect.left + rect.width / 2;
      // Bottom row counts leftwards, top row rightwards; 12 | 13 are the two ends of the left edge.
      const near = d + (right === d > 12 ? 1 : -1);
      if (near >= 1 && near <= 24 && near > 12 === d > 12 && live(near)) return onTap?.(near);
    }
    onTap?.(d);
  };

  return (
    <div className={`tavla ${g.tall ? 'tavla--dik' : 'tavla--yatik'}`}>
      <svg viewBox={`${-g.pad} ${-g.pad} ${box.width} ${box.height}`} className="block h-auto w-full" aria-hidden="true" focusable="false">
        <Wood g={g} targets={targets} tray />
        <Tray pos={pos} viewer={viewer} g={g} />
        <Pieces pos={pos} viewer={viewer} g={g} picked={picked} landing={landing} />
        {[...targets].map((d) => {
          if (d === 0) return null;
          const [x, y] = topOf(g, pos, viewer, viewer, d, 1);
          return <circle key={d} cx={x} cy={y} r={g.r - 1} className="tavla__iz" />;
        })}
        <g key={throwKey}>
          {dice.map((die, i) => {
            const [x, y] = [center + (i - (dice.length - 1) / 2) * apart, g.h / 2 + (i % 2 ? 6 : -6)];
            return (
              <g key={i} transform={`translate(${x} ${y}) rotate(${i % 2 ? 8 : -9}) scale(${g.die})`} opacity={1 - die.used * 0.7} className="tavla__zar-solan">
                <g className="tavla__zar" style={{ animationDelay: `${i * 60}ms` }}>
                  <DieG n={die.value} />
                </g>
              </g>
            );
          })}
        </g>
      </svg>
      {onTap ? (
        <div role="group" aria-label="Tavla tahtası">
          {spots.map(({ d, style, label }) => {
            const target = targets.has(d);
            const can = movable.has(d);
            return (
              <button
                key={d}
                type="button"
                className="tavla__dokun"
                style={style}
                tabIndex={target || can ? 0 : -1}
                aria-pressed={picked === d}
                aria-label={`${label}${target ? ', buraya oynanır' : can ? ', oynanabilir' : ''}`}
                onClick={(event) => tap(d, event)}
              />
            );
          })}
        </div>
      ) : null}
      {stamp ? (
        <span key={`s${throwKey}${stamp}`} className="tavla__damga cm-stamp" aria-hidden="true">
          {stamp}
        </span>
      ) : null}
      {children ? <div className="tavla__orta">{children}</div> : null}
    </div>
  );
}
