import type { ReactNode } from 'react';
import { Kart, KartG, TurIsareti } from '../shared/kart/Kart';
import { kart, kartAdi, TUR_ADI, TURLER, type Tur } from '../shared/kart/kartlar';
import { winnerOf } from './kural';
import { after, SEATS, type BatakPublic } from './logic';

/** The small board on a Salon table: the trick on the cloth. `board` is its cards, "12.5.30". */
export function BatakMini({ board }: { board?: string | undefined }) {
  const cards = (board ?? '')
    .split('.')
    .filter((x) => /^\d{1,2}$/.test(x))
    .map(Number)
    .filter((n) => n < 52)
    .slice(0, SEATS);
  const shown = cards.length > 0 ? cards : [kart('maca', 1), kart('kupa', 13), kart('maca', 12), kart('karo', 9)];
  const at = ['90 78 4', '130 46 97', '90 14 -5', '50 46 -94'];
  return (
    <svg viewBox="0 0 240 180" className="block h-auto w-full" aria-hidden="true" focusable="false">
      <rect x="4" y="4" width="232" height="172" rx="20" fill="#7fcfb4" stroke="var(--masa-ink)" strokeWidth="6" />
      {shown.map((c, i) => {
        const [x, y, r] = (at[i] ?? '90 46 0').split(' ');
        return (
          <g key={c} transform={`translate(${x} ${y}) rotate(${r} 30 43)`}>
            <KartG card={c} />
          </g>
        );
      })}
    </svg>
  );
}

const SIDES = ['yakin', 'sag', 'uzak', 'sol'] as const;

export function BatakMasa({
  pub,
  viewer,
  nameOf,
  hand,
  legal,
  onPlay,
  children,
}: {
  pub: BatakPublic;
  viewer: number;
  nameOf(seat: number): string;
  hand: readonly { p: number; card: number | null }[];
  /** The cards that may be played now, or null when it is not my turn. */
  legal: readonly number[] | null;
  onPlay?(p: number): void;
  children?: ReactNode;
}) {
  const sideOf = (seat: number) => SIDES[(seat - viewer + SEATS) % SEATS] ?? 'yakin';
  const { trick } = pub;
  const last = trick.cards.length === 0 ? pub.tricks.at(-1) : undefined;
  const taker = last && pub.koz ? after(last.first, winnerOf(last.cards, pub.koz)) : null;
  const shown = last ?? trick;
  // Two rows on a phone, one on a wide cloth.
  const half = Math.ceil(hand.length / 2);
  const rows = hand.length > 7 ? [hand.slice(0, half), hand.slice(half)] : [hand];
  const said = (seat: number) => {
    const bid = pub.bids[seat];
    if (pub.phase === 'ihale') return bid === null || bid === undefined ? (pub.turn === seat ? '…' : null) : bid === 0 ? 'Pas' : `${bid}!`;
    if (pub.phase === 'oyna') return seat === pub.bidder ? `${pub.took[seat] ?? 0} / ${pub.bid} el` : `${pub.took[seat] ?? 0} el`;
    return null;
  };
  return (
    <div className="kmasa batak">
      {pub.koz && pub.bidder !== null ? (
        <p className="batak__koz">
          <TurIsareti tur={pub.koz} size={26} />
          <span>
            <b>
              <span className="batak__koz-laf">Koz </span>
              {TUR_ADI[pub.koz].toLocaleLowerCase('tr')}
            </b>
            <br />
            {nameOf(pub.bidder)}: {pub.bid} el
          </span>
        </p>
      ) : null}
      <div className="batak__orta">
        {[2, 3, 1, 0].map((n) => {
          const seat = after(viewer, n);
          const word = said(seat);
          const near = n === 0;
          return (
            <div key={seat} className={`batak__oyuncu batak__oyuncu--${SIDES[n]} ${pub.turn === seat && pub.phase !== 'kar' && pub.phase !== 'sayim' ? 'batak__oyuncu--sira' : ''}`}>
              {!near ? (
                <span className="batak__sirt" aria-hidden="true">
                  <Kart card={null} />
                  <span className="num">{pub.hands[seat]?.length ?? 0}</span>
                </span>
              ) : null}
              <span className="batak__etiket">
                <span className="batak__ad">{nameOf(seat)}</span>
                {word ? (
                  <span key={pub.phase === 'ihale' ? word : 'el'} className={pub.phase === 'ihale' ? 'batak__soz' : 'batak__el-sayisi'}>
                    {word}
                  </span>
                ) : null}
              </span>
            </div>
          );
        })}
        <div className={`batak__yer ${taker !== null ? `batak__yer--${sideOf(taker)}` : ''}`} key={last ? `s${pub.tricks.length}` : `y${pub.tricks.length}`} role="group" aria-label="Yerdeki kâğıtlar">
          {shown.cards.map((card, i) => {
            const seat = after(shown.first, i);
            const fresh = !last || i === SEATS - 1;
            return (
              <span key={card} className={`batak__kart batak__kart--${sideOf(seat)} ${fresh ? 'batak__kart--yeni' : ''} ${last && seat === taker ? 'batak__kart--alan' : ''}`}>
                <Kart card={card} />
              </span>
            );
          })}
        </div>
      </div>

      <div className="batak__elim" role="group" aria-label="Elin">
        {rows.map((row, r) => (
          <div key={r} className="batak__sira">
            {row.map(({ p, card }) => {
              const ok = card !== null && legal !== null && legal.includes(card);
              return (
                <span key={p} className="batak__yuva">
                  <button
                    type="button"
                    className={`batak__benim ${ok ? 'batak__benim--olur' : legal !== null ? 'batak__benim--olmaz' : ''}`}
                    disabled={!ok}
                    onClick={() => onPlay?.(p)}
                    aria-label={card === null ? 'Kapalı kâğıt' : `${kartAdi(card)} oyna`}
                  >
                    <Kart card={card} />
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>
      {children}
    </div>
  );
}

/** What the bidder picks the trump from. */
export function KozSec({ onPick }: { onPick(tur: Tur): void }) {
  return (
    <div className="batak__panel">
      <p className="font-bold">İhale senin. Koz ne olsun?</p>
      <div className="batak__kozlar">
        {TURLER.map((tur) => (
          <button key={tur} type="button" onClick={() => onPick(tur)}>
            <TurIsareti tur={tur} size={34} />
            {TUR_ADI[tur]}
          </button>
        ))}
      </div>
    </div>
  );
}
