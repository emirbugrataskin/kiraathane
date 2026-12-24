import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { BAR, countAt, fromBoardText, other, PIECES, seat, type Position, type Side } from './logic';

/*
 * The board is drawn lying down, seen from `side`: its home at the bottom right, the tray for
 * finished pieces on the right edge. On a phone the same drawing is turned to stand upright.
 */
const W = 44;
const BAR_W = 36;
const LEN = 12 * W + BAR_W;
const H = 400;
const R = 17.5;
const TRAY = 48;
const PAD = 17;

type Pt = readonly [number, number];
const turned = (upright: boolean) => (x: number, y: number): Pt => (upright ? [H - y, x] : [x, y]);

/** The middle of a point's column, by the viewer's own count. */
function column(d: number): number {
  const c = d <= 12 ? 12 - d : d - 13;
  return c * W + W / 2 + (c >= 6 ? BAR_W : 0);
}
/** The `i`-th of `n` pieces on a point; tall stacks close up. */
function spot(d: number, i: number, n: number): Pt {
  const gap = Math.min(35, 146 / Math.max(1, n - 1));
  return [column(d), d <= 12 ? H - 21 - i * gap : 21 + i * gap];
}
const barSpot = (mine: boolean, i: number): Pt => [6 * W + BAR_W / 2, H / 2 + (mine ? 1 : -1) * (46 + i * 26)];
const traySpot = (mine: boolean, i: number): Pt => [LEN + 10 + TRAY / 2, mine ? H - 9 - i * 12 : 9 + i * 12];

/** Where a piece of `side` stands when it is the top one at its own point `d`. */
function topOf(pos: Position, side: Side, viewer: Side, d: number, extra = 0): Pt {
  const mine = side === viewer;
  const n = d === 0 ? pos.off[seat(side)] : countAt(pos, side, d);
  const i = Math.max(0, n - 1 + extra);
  if (d === 0) return traySpot(mine, i);
  if (d === BAR) return barSpot(mine, i);
  return spot(mine ? d : 25 - d, i, Math.max(n, i + 1));
}

/** First player: ivory çay pulu. Second player: strong tea. */
function PulG({ side, ring = false }: { side: Side; ring?: boolean }) {
  return (
    <g className={`tavla-pul tavla-pul--${side}`}>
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

function Wood({ upright, targets, tray }: { upright: boolean; targets?: ReadonlySet<number> | undefined; tray: boolean }) {
  const T = turned(upright);
  const box = (x: number, y: number, w: number, h: number) => {
    const [x0, y0] = T(x, y);
    const [x1, y1] = T(x + w, y + h);
    return { x: Math.min(x0, x1), y: Math.min(y0, y1), width: Math.abs(x1 - x0), height: Math.abs(y1 - y0) };
  };
  const length = tray ? LEN + 10 + TRAY : LEN;
  return (
    <>
      <rect {...box(-14, -14, length + 28, H + 28)} rx="16" fill="var(--masa-wood)" stroke="var(--masa-ink)" strokeWidth="4" />
      {[0, 6 * W + BAR_W].map((x) => (
        <rect key={x} {...box(x, 0, 6 * W, H)} rx="4" fill="var(--masa-square)" stroke="var(--masa-ink)" strokeWidth="3" />
      ))}
      {tray
        ? [0, H / 2 + 5].map((y) => <rect key={y} {...box(LEN + 10, y, TRAY, H / 2 - 5)} rx="6" fill={y > 0 && targets?.has(0) ? '#ffc94d' : '#a86f37'} stroke="var(--masa-ink)" strokeWidth="3" />)
        : null}
      {Array.from({ length: 24 }, (_, i) => i + 1).map((d) => {
        const x = column(d);
        const [base, tip] = d <= 12 ? [H - 1.5, H - 172] : [1.5, 172];
        const points = [T(x - W / 2 + 2, base), T(x + W / 2 - 2, base), T(x, tip)].map((p) => p.join()).join(' ');
        const on = targets?.has(d) === true;
        return <polygon key={d} points={points} className={`tavla__uc ${on ? 'tavla__uc--hedef' : d % 2 ? 'tavla__uc--a' : 'tavla__uc--b'}`} />;
      })}
    </>
  );
}

/** The small board on a Salon table. */
export function TavlaMini({ board }: { board?: string | undefined }) {
  const pos = fromBoardText(board);
  return (
    <svg viewBox={`-17 -17 ${LEN + 34} ${H + 34}`} className="block h-auto w-full" aria-hidden="true" focusable="false">
      <Wood upright={false} tray={false} />
      <Pieces pos={pos} viewer="m" upright={false} />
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

function Pieces({ pos, viewer, upright, picked = null, landing = null }: { pos: Position; viewer: Side; upright: boolean; picked?: number | null; landing?: Landing | null }) {
  const T = turned(upright);
  const still: ReactNode[] = [];
  const moving: ReactNode[] = [];
  for (const side of [other(viewer), viewer]) {
    const mine = side === viewer;
    for (let d = 1; d <= BAR; d++) {
      const n = countAt(pos, side, d);
      for (let i = 0; i < n; i++) {
        const at = d === BAR ? barSpot(mine, i) : spot(mine ? d : 25 - d, i, n);
        const [x, y] = T(...at);
        const top = i === n - 1;
        const body = <PulG side={side} ring={mine && top && picked === d} />;
        let from: Pt | null = null;
        if (landing && top) {
          if (landing.side === side && landing.to === d) from = topOf(landing.before, side, viewer, landing.from);
          else if (landing.hit && landing.side !== side && d === BAR) from = topOf(landing.before, side, viewer, 25 - landing.to);
        }
        const key = `${side}${d}-${i}`;
        const group = (
          <g key={from ? `${key}-${landing?.key ?? ''}` : key} transform={`translate(${x} ${y})`}>
            {from ? (
              <Slide from={T(...from)} to={[x, y]} late={landing?.side !== side}>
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

function Tray({ pos, viewer, upright }: { pos: Position; viewer: Side; upright: boolean }) {
  const T = turned(upright);
  return (
    <>
      {(['m', 'o'] as const).flatMap((side) =>
        Array.from({ length: Math.min(PIECES, pos.off[seat(side)]) }, (_, i) => {
          const [x, y] = T(...traySpot(side === viewer, i));
          const [w, h] = upright ? [10, 36] : [36, 10];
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
  used: boolean;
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
  const upright = !useWide();
  const T = turned(upright);
  const long = LEN + 10 + TRAY;
  const [vw, vh] = upright ? [H, long] : [long, H];
  const box = { width: vw + PAD * 2, height: vh + PAD * 2 };
  /** A tap area in board units as percentages of the drawing. */
  const area = (x: number, y: number, w: number, h: number) => {
    const [x0, y0] = T(x, y);
    const [x1, y1] = T(x + w, y + h);
    return {
      left: `${((Math.min(x0, x1) + PAD) / box.width) * 100}%`,
      top: `${((Math.min(y0, y1) + PAD) / box.height) * 100}%`,
      width: `${(Math.abs(x1 - x0) / box.width) * 100}%`,
      height: `${(Math.abs(y1 - y0) / box.height) * 100}%`,
    };
  };
  const rival = other(viewer);
  const middle = thrower === viewer ? 9 * W + BAR_W : 3 * W;
  const gap = dice.length > 2 ? 46 : 52;

  const spots = [
    ...Array.from({ length: 24 }, (_, i) => 24 - i).map((d) => ({
      d,
      style: area(column(d) - W / 2, d <= 12 ? H - 190 : 0, W, 190),
      label: `${d}. hane, ${countAt(pos, viewer, d) > 0 ? `${countAt(pos, viewer, d)} pulun` : countAt(pos, rival, 25 - d) > 0 ? `rakibin ${countAt(pos, rival, 25 - d)} pulu` : 'boş'}`,
    })),
    { d: BAR, style: area(6 * W, H / 2, BAR_W, H / 2), label: `Kırık pulların: ${pos.bar[seat(viewer)]}` },
    { d: 0, style: area(LEN + 10, H / 2, TRAY, H / 2), label: `Topladıkların: ${pos.off[seat(viewer)]}` },
  ];

  return (
    <div className={`tavla ${upright ? 'tavla--dik' : 'tavla--yatik'}`}>
      <svg viewBox={`${-PAD} ${-PAD} ${box.width} ${box.height}`} className="block h-auto w-full" aria-hidden="true" focusable="false">
        <Wood upright={upright} targets={targets} tray />
        <Tray pos={pos} viewer={viewer} upright={upright} />
        <Pieces pos={pos} viewer={viewer} upright={upright} picked={picked} landing={landing} />
        {[...targets].map((d) => {
          if (d === 0) return null;
          const [x, y] = T(...topOf(pos, viewer, viewer, d, 1));
          return <circle key={d} cx={x} cy={y} r={R - 1} className="tavla__iz" />;
        })}
        <g key={throwKey}>
          {dice.map((die, i) => {
            const [x, y] = T(middle + (i - (dice.length - 1) / 2) * gap, H / 2 + (i % 2 ? 6 : -6));
            return (
              <g key={i} transform={`translate(${x} ${y}) rotate(${i % 2 ? 8 : -9})`} opacity={die.used ? 0.35 : 1}>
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
                onClick={() => onTap(d)}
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
