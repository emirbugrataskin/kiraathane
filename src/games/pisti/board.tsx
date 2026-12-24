import type { ReactNode } from 'react';
import { Kart, KartG } from '../shared/kart/Kart';
import { kart, kartAdi } from '../shared/kart/kartlar';
import { other, type PistiPublic, type Seat } from './logic';

/** The small board on a Salon table: the open card on the cloth. `board` is the card's number. */
export function PistiMini({ board }: { board?: string | undefined }) {
  const n = Number(board);
  const top = board && Number.isInteger(n) && n >= 0 && n < 52 ? n : kart('karo', 10);
  return (
    <svg viewBox="0 0 240 180" className="block h-auto w-full" aria-hidden="true" focusable="false">
      <rect x="4" y="4" width="232" height="172" rx="20" fill="#7fcfb4" stroke="var(--masa-ink)" strokeWidth="6" />
      <g transform="translate(62 38) rotate(-14 30 43) scale(1.150)">
        <KartG card={null} />
      </g>
      <g transform="translate(108 40) rotate(9 30 43) scale(1.150)">
        <KartG card={top} />
      </g>
    </svg>
  );
}

/** Cards on the pile lie a little askew, the same way for everyone. */
const tilt = (card: number) => ((card * 37) % 23) - 11;

export function PistiMasa({
  pub,
  viewer,
  hand,
  playable,
  onPlay,
  children,
}: {
  pub: PistiPublic;
  viewer: Seat;
  /** My cards by place, null while closed; without it (watchers) the near hand is closed too. */
  hand: readonly { p: number; card: number | null }[];
  playable: boolean;
  onPlay?(p: number): void;
  children?: ReactNode;
}) {
  const rival = other(viewer);
  const { last } = pub;
  const lying = pub.pile.slice(-4);
  const from = last?.seat === viewer ? 'yakin' : 'uzak';
  const placed = last && last.took === 0 && pub.pile.at(-1) === last.card;
  const left = 52 - pub.next;
  return (
    <div className="kmasa pisti">
      <div className="pisti__el pisti__el--uzak" aria-label={`Rakibin elinde ${pub.hands[rival].length} kâğıt`} role="img">
        {pub.hands[rival].map((p) => (
          <Kart key={p} card={null} />
        ))}
      </div>

      <div className="pisti__orta">
        <div className="pisti__deste">
          {pub.phase !== 'kar' && left > 0 ? (
            <>
              <Kart card={null} />
              <span className="num">{left}</span>
            </>
          ) : null}
        </div>
        <div className="pisti__yer" aria-label={pub.pile.length > 0 ? `Yerde ${pub.pile.length + pub.closed.length} kâğıt, üstte ${kartAdi(pub.pile.at(-1) ?? 0)}` : 'Yer boş'} role="group">
          {pub.closed.map((p, i) => (
            <span key={`k${p}`} className="pisti__kart" style={{ rotate: `${(i - 1) * 9}deg`, translate: `${(i - 1) * 9}px 3px` }}>
              <Kart card={null} />
            </span>
          ))}
          {lying.map((card, i) => {
            const fresh = placed && i === lying.length - 1;
            return (
              <span key={card} className={`pisti__kart ${fresh ? `pisti__kart--${from}` : ''}`} style={{ rotate: `${tilt(card)}deg` }}>
                <Kart card={card} />
              </span>
            );
          })}
          {last && last.took > 0 ? (
            <span key={`al${last.n}`} className={`pisti__alinan pisti__alinan--${from}`} aria-hidden="true">
              {last.on !== null ? (
                <span className="pisti__kart" style={{ rotate: `${tilt(last.on)}deg` }}>
                  <Kart card={last.on} />
                </span>
              ) : null}
              <span className={`pisti__kart pisti__kart--${from}`} style={{ rotate: `${tilt(last.card)}deg`, translate: '12px 6px' }}>
                <Kart card={last.card} />
              </span>
            </span>
          ) : null}
        </div>
        <div className="pisti__kazanc">
          {([rival, viewer] as const).map((seat) => (
            <span key={seat} className="pisti__yigin" title="Aldığı kâğıtlar">
              <span className="num">{pub.won[seat].kart}</span> kâğıt
              {pub.won[seat].pisti + pub.won[seat].valePisti > 0 ? <b>{pub.won[seat].pisti + pub.won[seat].valePisti} pişti</b> : null}
            </span>
          ))}
        </div>
      </div>

      <div className="pisti__el" role="group" aria-label="Elin">
        {hand.map(({ p, card }) => (
          <button key={p} type="button" className="pisti__benim" disabled={!playable || card === null} onClick={() => onPlay?.(p)} aria-label={card === null ? 'Kapalı kâğıt' : `${kartAdi(card)} oyna`}>
            <Kart card={card} />
          </button>
        ))}
      </div>

      {last && last.took > 0 ? (
        <span key={`d${last.n}`} className={`tavla__damga cm-stamp ${last.pisti > 0 ? 'pisti__damga' : ''}`} aria-hidden="true">
          {last.pisti === 20 ? 'VALE PİŞTİ!' : last.pisti === 10 ? 'PİŞTİ!' : `${last.took} kâğıt!`}
        </span>
      ) : null}
      {children}
    </div>
  );
}
