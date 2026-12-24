import type { Move, Square } from 'chess.js';
import { useMemo, useState } from 'react';
import { Slider, STEP_MS } from '../shared/Slider';
import { legalMoves, squaresOf, START_FEN, type SatrancPublic, type Side, type Terfi } from './logic';
import { SatrancTasG, SatrancTasi } from './pieces';

const nameOf = (i: number) => `${'abcdefgh'[i & 7] ?? 'a'}${8 - (i >> 3)}` as Square;
const indexOf = (sq: Square) => (8 - Number(sq[1])) * 8 + 'abcdefgh'.indexOf(sq[0] ?? 'a');
const isDark = (i: number) => ((i >> 3) + (i & 7)) % 2 === 1;

const NAMES: Record<string, string> = { p: 'piyon', n: 'at', b: 'fil', r: 'kale', q: 'vezir', k: 'şah' };
const TERFILER: readonly { id: Terfi; ad: string }[] = [
  { id: 'q', ad: 'Vezir' },
  { id: 'r', ad: 'Kale' },
  { id: 'b', ad: 'Fil' },
  { id: 'n', ad: 'At' },
];

/** The small board on a Salon table. */
export function SatrancMini({ board }: { board?: string | undefined }) {
  return (
    <svg viewBox="-15 -15 382 382" className="block h-auto w-full" aria-hidden="true" focusable="false">
      <rect x="-12" y="-12" width="376" height="376" rx="16" fill="var(--masa-wood)" stroke="var(--masa-ink)" strokeWidth="6" />
      <rect width="352" height="352" fill="var(--masa-square)" />
      <path d={Array.from({ length: 64 }, (_, i) => (isDark(i) ? `M${(i & 7) * 44} ${(i >> 3) * 44}h44v44h-44z` : '')).join('')} fill="#7fcfb4" />
      <rect width="352" height="352" fill="none" stroke="var(--masa-ink)" strokeWidth="4" />
      {squaresOf(board ?? START_FEN).map((p, i) =>
        p === '' ? null : (
          <g key={i} transform={`translate(${(i & 7) * 44} ${(i >> 3) * 44})`}>
            <SatrancTasG piece={p} />
          </g>
        ),
      )}
    </svg>
  );
}

/** The board to play on: tap a piece, then where it goes. A pawn that arrives asks what it becomes. */
export function SatrancBoard({ pub, mySide, onMove }: { pub: SatrancPublic; mySide: Side | null; onMove?(from: Square, to: Square, terfi?: Terfi): void }) {
  const [picked, setPicked] = useState<{ at: number; from: Square; to: Square | null } | null>(null);
  // A tap that was meant for the previous position no longer counts.
  const now = picked?.at === pub.moves ? picked : null;
  const myTurn = mySide !== null && pub.turn === mySide && pub.result === null && onMove !== undefined;
  const moves = useMemo(() => (myTurn ? legalMoves(pub.fen) : []), [myTurn, pub.fen]);
  const squares = useMemo(() => squaresOf(pub.fen), [pub.fen]);
  const targets = new Map<Square, Move>(moves.filter((m) => m.from === now?.from).map((m) => [m.to, m]));
  const starts = new Set(moves.map((m) => m.from));

  const tap = (sq: Square) => {
    if (!myTurn) return;
    const move = now && targets.get(sq);
    if (move?.promotion) setPicked({ at: pub.moves, from: move.from, to: sq });
    else if (move) {
      setPicked(null);
      onMove?.(move.from, sq);
    } else setPicked(starts.has(sq) && sq !== now?.from ? { at: pub.moves, from: sq, to: null } : null);
  };

  const flip = mySide === 'b';
  const { last } = pub;
  const mated = pub.result?.why === 'mat';
  const king = squares.indexOf(pub.turn === 'w' ? 'K' : 'k');
  // Castling: the rook comes over from its corner.
  const rook = last?.rok ? { to: indexOf(last.to) + (last.to[0] === 'g' ? -1 : 1), from: indexOf(last.to) + (last.to[0] === 'g' ? 1 : -2) } : null;
  const stamp = pub.result ? null : pub.check ? 'Şah!' : last?.terfi ? `${TERFILER.find((t) => t.id === last.terfi)?.ad ?? 'Vezir'} çıktı!` : last?.rok ? 'Rok!' : null;

  return (
    <div className="dama satranc">
      <div key={pub.check ? `c${pub.moves}` : 'k'} className={`dama__grid ${pub.check ? 'satranc__sarsil' : ''}`} role="group" aria-label="Satranç tahtası">
        {Array.from({ length: 64 }, (_, k) => {
          const i = flip ? 63 - k : k;
          const sq = nameOf(i);
          const piece = squares[i] ?? '';
          const target = targets.has(sq);
          const can = starts.has(sq);
          const from = last && last.to === sq ? indexOf(last.from) : rook?.to === i ? rook.from : null;
          const cls = [
            'dama__kare',
            isDark(i) ? 'satranc__koyu' : '',
            last && (last.from === sq || last.to === sq) ? 'satranc__son' : '',
            pub.check && i === king ? 'satranc__sah' : '',
            now?.from === sq ? 'dama__kare--secili' : '',
          ].join(' ');
          const label = `${sq}, ${piece ? `${piece < 'a' ? 'beyaz' : 'siyah'} ${NAMES[piece.toLowerCase()] ?? ''}` : 'boş'}${target ? ', buraya oynanır' : ''}`;
          const body = piece ? <SatrancTasi piece={piece} fallen={mated && i === king} /> : null;
          return (
            <button key={sq} type="button" className={cls} aria-label={label} aria-pressed={now?.from === sq} tabIndex={can || target ? 0 : -1} disabled={!myTurn} onClick={() => tap(sq)}>
              {k % 8 === 0 ? <span className="satranc__yazi satranc__yazi--sira">{sq[1]}</span> : null}
              {k >= 56 ? <span className="satranc__yazi satranc__yazi--sutun">{sq[0]}</span> : null}
              {from !== null && body ? (
                <Slider key={`s${pub.moves}`} path={[from, i]} flip={flip}>
                  {body}
                </Slider>
              ) : (
                body
              )}
              {target ? <span className={piece ? 'satranc__al' : 'dama__hedef satranc__hedef'} /> : null}
            </button>
          );
        })}
      </div>
      {stamp ? (
        <span key={`d${pub.moves}`} className="dama__damga cm-stamp" aria-hidden="true" style={{ animationDelay: `${STEP_MS}ms, 1400ms` }}>
          {stamp}
        </span>
      ) : null}
      {now?.to && mySide ? (
        <div className="satranc__terfi" role="group" aria-label="Piyon ne olsun?">
          <p className="font-bold">Piyon ne olsun?</p>
          <div className="flex gap-2">
            {TERFILER.map((t) => (
              <button
                key={t.id}
                type="button"
                className="satranc__sec"
                onClick={() => {
                  if (now.to) onMove?.(now.from, now.to, t.id);
                  setPicked(null);
                }}
              >
                <svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true">
                  <SatrancTasG piece={mySide === 'w' ? t.id.toUpperCase() : t.id} />
                </svg>
                {t.ad}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => setPicked(null)}>
            Vazgeç
          </button>
        </div>
      ) : null}
    </div>
  );
}
