import { useEffect, useState, type CSSProperties } from 'react';
import { DESTE, type TombalaKart } from './deste';

/** The torn papers, the bag and the wear of the cards: one hidden sheet of symbols, loaded once. */
export function Cizimler() {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let here = true;
    void import('./cizimler.svg?raw').then((m) => here && setSvg(m.default));
    return () => {
      here = false;
    };
  }, []);
  return <span dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function Cizim({ id, box, className, style }: { id: string; box: string; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox={box} className={className} style={style} aria-hidden="true" focusable="false">
      <use href={`#tmb-${id}`} />
    </svg>
  );
}

/** How many different scraps of paper there are in `cizimler.svg`. */
const KAGIT = 24;
/** The worn cards of the deck, by number: a stained card is always the same card. */
const ESKI: Record<number, number> = { 2: 0, 5: 2, 7: 1, 10: 3, 14: 0, 16: 4, 19: 2, 23: 1, 24: 3, 27: 0, 29: 4, 32: 2, 35: 1, 38: 3, 41: 0, 44: 2, 46: 4, 49: 1, 52: 0, 55: 3, 58: 2, 61: 4, 64: 1, 67: 0, 70: 2 };

/** The scrap that lands on a number: all fifteen on a card are different, and always the same ones. */
function Kagit({ kart, yer }: { kart: TombalaKart; yer: number }) {
  const sirada = [...kart.sayilar].sort((a, b) => a - b).indexOf(kart.sayilar[yer] ?? 0);
  const aci = ((kart.no * 7 + (kart.sayilar[yer] ?? 0) * 13) % 27) - 13;
  return <Cizim id={`k${(kart.no * 5 + sirada * 7) % KAGIT}`} box="0 0 48 44" className="tkart__kagit" style={{ rotate: `${aci}deg` }} />;
}

/** One printed card. With `onKoy` every open number is a button. */
export function TombalaKarti({ kart, isaret = 0, titre, onKoy }: { kart: TombalaKart; isaret?: number; titre?: number | null; onKoy?(sayi: number): void }) {
  const eski = ESKI[kart.no];
  // The card's number is printed on its first blank at the left edge.
  const etiket = kart.satirlar.findIndex((row) => row[0] === null);
  return (
    <span className={`tkart tkart--${kart.renk}`}>
      <span className="tkart__cerceve">
        <span className="tkart__izgara">
          {kart.satirlar.map((row, r) =>
            row.map((n, c) => {
              if (n === null)
                return (
                  <span key={`${r}.${c}`} className="tkart__bos" aria-hidden="true">
                    {c === 0 && r === etiket ? kart.no : null}
                  </span>
                );
              const yer = kart.sayilar.indexOf(n);
              const kapali = (isaret & (1 << yer)) !== 0;
              const ic = (
                <>
                  {n}
                  {kapali ? <Kagit kart={kart} yer={yer} /> : null}
                </>
              );
              return onKoy ? (
                <button key={`${r}.${c}`} type="button" className={`tkart__sayi ${titre === n ? 'tkart__sayi--titre' : ''}`} aria-label={kapali ? `${n}, kâğıt kondu` : `${n}`} aria-disabled={kapali} onClick={() => (kapali ? undefined : onKoy(n))}>
                  {ic}
                </button>
              ) : (
                <span key={`${r}.${c}`} className="tkart__sayi">
                  {ic}
                </span>
              );
            }),
          )}
        </span>
      </span>
      {eski !== undefined ? <Cizim id={`y${eski}`} box="0 0 360 140" className="tkart__eski" /> : null}
    </span>
  );
}

/** Tiles that read the same upside down carry a line under them. */
const ALTI_CIZGILI = new Set([6, 9, 66, 68, 86, 89]);

/** A wooden tile. Sized by its font size. */
export function Tas({ n, className = '' }: { n: number; className?: string }) {
  return (
    <span className={`ttas ${className}`}>
      <span className={ALTI_CIZGILI.has(n) ? 'ttas__cizgi' : undefined}>{n}</span>
    </span>
  );
}

/** The small board in the Salon: a card and the last tile. `board` is that tile, or empty. */
export function TombalaMini({ board }: { board?: string | undefined }) {
  const n = /^\d{1,2}$/.test(board ?? '') ? Number(board) : 0;
  const kart = DESTE[(n * 5) % DESTE.length];
  return (
    <span className="tombala-mini" aria-hidden="true">
      {kart ? <TombalaKarti kart={kart} /> : null}
      <Tas n={n >= 1 && n <= 90 ? n : 22} />
    </span>
  );
}
