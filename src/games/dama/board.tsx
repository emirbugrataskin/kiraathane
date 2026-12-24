import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { countOf, isDama, legalMoves, sideOf, START_BOARD, type DamaMove, type DamaPublic, type Side } from './logic';

/** First player: a cube of sugar. Second player: a cube of rose lokum. A dama wears a crown. */
export function DamaTasi({ piece }: { piece: string }) {
  const side = sideOf(piece);
  if (!side) return null;
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true" focusable="false" className={`dama-tas dama-tas--${side}`}>
      <CubeG side={side} />
      {isDama(piece) ? <path className="dama-tac" d="M12 15 10 1l7 6 5-10 5 10 7-6-2 14z" /> : null}
    </svg>
  );
}

function CubeG({ side, x = 0, y = 0, scale = 1 }: { side: Side; x?: number; y?: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} className={`dama-kup dama-kup--${side}`}>
      <path className="dama-kup__on" d="M6 15h24v23H6z" />
      <path className="dama-kup__ust" d="m6 15 8-8h24l-8 8z" />
      <path className="dama-kup__yan" d="m30 15 8-8v23l-8 8z" />
      {side === 'm' ? <path className="dama-kup__isi" d="M11 21v6M16 31v1M23 20v1M25 32v1" /> : <path className="dama-kup__isi" d="M11 21v1M17 27v1M23 21v1M12 33v1M24 33v1" />}
    </g>
  );
}

/** The small board on a Salon table. */
export function DamaMini({ board }: { board?: string | undefined }) {
  const b = board?.length === 64 ? board : START_BOARD;
  return (
    <svg viewBox="-15 -15 382 382" className="block h-auto w-full" aria-hidden="true" focusable="false">
      <rect x="-12" y="-12" width="376" height="376" rx="16" fill="var(--masa-wood)" stroke="var(--masa-ink)" strokeWidth="6" />
      <rect width="352" height="352" fill="var(--masa-square)" stroke="var(--masa-ink)" strokeWidth="4" />
      <path d={Array.from({ length: 7 }, (_, i) => `M${(i + 1) * 44} 0V352M0 ${(i + 1) * 44}H352`).join('')} stroke="var(--masa-grid)" strokeWidth="3" />
      {[...b].map((p, i) => {
        const side = sideOf(p);
        return side ? <CubeG key={i} side={side} x={(i & 7) * 44 + 1} y={(i >> 3) * 44} /> : null;
      })}
    </svg>
  );
}

const place = (i: number) => `${(i >> 3) + 1}. sıra, ${(i & 7) + 1}. kare`;
const NAMES: Record<Side, string> = { m: 'kesme şeker', o: 'lokum' };

/**
 * The board to play on. A chain of captures is played square by square: the first tap picks a
 * piece, every next one a landing square, and the move is sent when the chain is complete. Where
 * only one route leads to a far square, tapping that square plays the whole of it.
 */
export function DamaBoard({ pub, mySide, onMove, large = false }: { pub: DamaPublic; mySide: Side | null; onMove?(path: number[]): void; large?: boolean }) {
  const [picked, setPicked] = useState<{ at: number; path: number[] } | null>(null);
  const [nudge, setNudge] = useState(0);
  // A tap that was meant for the previous position no longer counts.
  const path = picked?.at === pub.moves ? picked.path : [];
  const myTurn = mySide !== null && pub.turn === mySide && pub.result === null && onMove !== undefined;
  const moves = useMemo(() => (myTurn ? legalMoves(pub.board, pub.turn) : []), [myTurn, pub.board, pub.turn]);
  const must = (moves[0]?.caps.length ?? 0) > 0;

  const open = moves.filter((m) => path.every((sq, i) => m.path[i] === sq));
  const starts = new Set(moves.map((m) => m.path[0] ?? -1));
  const targets = new Map<number, DamaMove | null>();
  if (path.length > 0) {
    for (const m of open) {
      const last = m.path[m.path.length - 1] ?? -1;
      // A far end is a shortcut only when a single route leads there.
      if (open.filter((x) => x.path[x.path.length - 1] === last).length === 1) targets.set(last, m);
    }
    for (const m of open) {
      const step = m.path[path.length];
      if (step !== undefined && !targets.has(step)) targets.set(step, null);
    }
  }

  // Half-way through a chain the board already shows the taken pieces gone.
  const shown = [...pub.board];
  const here = path[path.length - 1];
  const start = path[0];
  if (start !== undefined && here !== undefined && path.length > 1) {
    shown[here] = pub.board[start] ?? '.';
    shown[start] = '.';
    for (const hit of open[0]?.caps.slice(0, path.length - 1) ?? []) shown[hit] = '.';
  }

  const tap = (i: number) => {
    if (!myTurn) return;
    if (targets.has(i)) {
      const whole = targets.get(i);
      const next = [...path, i];
      const done = whole ?? open.find((m) => m.path.length === next.length && m.path.every((sq, k) => sq === next[k]));
      if (done) {
        setPicked(null);
        onMove?.(done.path);
      } else setPicked({ at: pub.moves, path: next });
      return;
    }
    if (path.length > 1) return; // a chain that has begun must be finished
    if (starts.has(i)) setPicked(i === start ? null : { at: pub.moves, path: [i] });
    else if (sideOf(pub.board[i]) === mySide) {
      setPicked(null);
      setNudge((n) => n + 1);
    } else setPicked(null);
  };

  const flip = mySide === 'o';
  const order = Array.from({ length: 64 }, (_, k) => (flip ? 63 - k : k));
  const fresh = path.length === 0 ? pub.last : null;
  const landed = fresh?.path[fresh.path.length - 1];
  const took = countOf(pub.board, 'm') + countOf(pub.board, 'o');

  return (
    <div className={`dama ${large ? 'dama--large' : ''}`}>
      <div className="dama__grid" role="group" aria-label="Dama tahtası">
        {order.map((i) => {
          const piece = shown[i] ?? '.';
          const side = sideOf(piece);
          const target = targets.has(i);
          const can = starts.has(i) && path.length === 0;
          const ghost = fresh?.caps.indexOf(i) ?? -1;
          const cls = [
            'dama__kare',
            here === i ? 'dama__kare--secili' : '',
            can && must ? 'dama__kare--zorunlu' : '',
            fresh && (fresh.path[0] === i || landed === i) ? 'dama__kare--son' : '',
          ].join(' ');
          const label = `${place(flip ? 63 - i : i)}, ${side ? `${NAMES[side]}${isDama(piece) ? ', dama' : ''}` : 'boş'}${target ? ', buraya oynanır' : ''}`;
          return (
            <button key={i} type="button" className={cls} aria-label={label} aria-pressed={here === i} tabIndex={can || target || here === i ? 0 : -1} disabled={!myTurn} onClick={() => tap(i)}>
              {ghost >= 0 && fresh ? (
                <span key={`g${pub.moves}`} className="dama__yenen" style={{ animationDelay: `${(ghost + 1) * STEP_MS - 90}ms` }}>
                  <DamaTasi piece={fresh.before[i] ?? '.'} />
                </span>
              ) : null}
              {side ? (
                landed === i && fresh ? (
                  <Slider key={`s${pub.moves}`} path={fresh.path} flip={flip}>
                    <DamaTasi piece={piece} />
                  </Slider>
                ) : (
                  <DamaTasi piece={piece} />
                )
              ) : null}
              {target ? <span className="dama__hedef" /> : null}
            </button>
          );
        })}
      </div>
      {fresh?.crowned || (fresh && fresh.caps.length > 1) ? (
        <span key={`${pub.moves}-${took}`} className="dama__damga cm-stamp" aria-hidden="true" style={{ animationDelay: `${fresh.caps.length * STEP_MS + 120}ms, ${fresh.caps.length * STEP_MS + 1500}ms` }}>
          {fresh.crowned ? 'Dama!' : `${fresh.caps.length} taş birden!`}
        </span>
      ) : null}
      <p key={nudge} className={`sr-only`} role="status">
        {nudge > 0 && myTurn ? (must ? 'Yemek zorunlu: sarı karedeki taşla ye.' : 'Bu taşın gidecek yeri yok.') : ''}
      </p>
      {nudge > 0 && myTurn && path.length === 0 ? (
        <p key={`n${nudge}`} className="dama__uyari" aria-hidden="true">
          {must ? 'Yemek zorunlu' : 'Bu taş gidemiyor'}
        </p>
      ) : null}
    </div>
  );
}

const STEP_MS = 230;

/** Slides the piece that just moved from square to square; it stands still under reduced motion. */
function Slider({ path, flip, children }: { path: number[]; flip: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const end = path[path.length - 1] ?? 0;
    const sign = flip ? -1 : 1;
    const frames = path.map((sq) => ({
      transform: `translate(${((sq & 7) - (end & 7)) * 100 * sign}%, ${((sq >> 3) - (end >> 3)) * 100 * sign}%)`,
      easing: 'cubic-bezier(0.3, 0, 0.2, 1)',
    }));
    const run = el.animate(frames, { duration: STEP_MS * (path.length - 1) + 40 });
    return () => run.cancel();
    // Once, when this move's piece appears (the parent gives every move a new key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <span ref={ref} className="dama__kayan">
      {children}
    </span>
  );
}
