import { useRef, useState, type ReactNode } from 'react';
import type { Istaka } from './istaka';
import { after, kalan, type OkeyPublic } from './logic';
import { isOkey, isSahte, okeyOf, RENKLER, tasAdi, tasOf, yuzOf } from './tas';

/** An okey tile; null lies face down. Sized by its box. */
export function Tas({ tas, okey = false, className = '' }: { tas: number | null; okey?: boolean; className?: string }) {
  if (tas === null) return <span className={`tas tas--kapali ${className}`} role="img" aria-label="Kapalı taş" />;
  const { renk, sayi } = yuzOf(tas);
  const fake = isSahte(tas);
  return (
    <span className={`tas ${fake ? 'tas--sahte' : `tas--${RENKLER[renk] ?? 'sari'}`} ${okey ? 'tas--okey' : ''} ${className}`} role="img" aria-label={`${tasAdi(tas)}${okey ? ' (okey)' : ''}`}>
      <span className="tas__sayi">{fake ? '★' : sayi}</span>
      <span className="tas__nokta" />
    </span>
  );
}

/** The small board on a Salon table: indicator and the last tile thrown. `board` is "12.70". */
export function OkeyMini({ board }: { board?: string | undefined }) {
  const read = (board ?? '').split('.').filter((x) => /^\d{1,3}$/.test(x)).map(Number).filter((n) => n < 106);
  const shown = read.length > 0 ? read.slice(0, 2) : [tasOf(1, 7), tasOf(1, 8), tasOf(1, 9)];
  return (
    <span className="okey-mini" aria-hidden="true">
      {shown.map((t, i) => (
        <Tas key={i} tas={t} />
      ))}
    </span>
  );
}

const SIDES = ['yakin', 'sag', 'uzak', 'sol'] as const;

export function OkeyMasa({
  pub,
  viewer,
  nameOf,
  canDraw,
  canTake,
  onDraw,
  zone,
  fits,
  onDrop,
  children,
}: {
  pub: OkeyPublic;
  viewer: number;
  nameOf(seat: number): string;
  canDraw: boolean;
  canTake: boolean;
  onDraw?(yan: boolean): void;
  /** My discard corner while a tile may go there; `ceza` warns of a penalty for the picked one. */
  zone: { ceza: boolean } | null;
  /** Groups the picked tile fits. */
  fits: ReadonlySet<number>;
  onDrop?(target: string): void;
  children?: ReactNode;
}) {
  const { olay, gosterge } = pub;
  const okey = gosterge === null ? null : okeyOf(gosterge);
  const yuzbir = pub.settings.tur === 'yuzbir';
  const left = kalan(pub);
  return (
    <div className={`kmasa okm ${yuzbir ? 'okm--101' : ''}`}>
      <div className="okm__ust">
        {[0, 1, 2, 3].map((n) => {
          const seat = after(viewer, n);
          const side = SIDES[n] ?? 'yakin';
          const pile = pub.atilan[seat] ?? [];
          const top = pile.at(-1);
          const under = pile.at(-2);
          const fresh = olay?.seat === seat && (olay.t === 'at' || olay.t === 'bit') && top?.tas === olay.tas;
          const mine = n === 0;
          const take = n === 3 && canTake;
          const body = (
            <>
              {under ? <Tas tas={under.tas} /> : null}
              {top ? <Tas key={top.p} tas={top.tas} okey={okey !== null && top.tas !== null && isOkey(top.tas, okey)} className={fresh ? `okm__atilan okm__atilan--${side}` : ''} /> : null}
              {mine && zone ? <span className="okm__at-yazi">{zone.ceza ? 'Ceza 101!' : 'Buraya at'}</span> : null}
            </>
          );
          const label = `${nameOf(seat)} attığı: ${top?.tas === null || top === undefined ? 'yok' : tasAdi(top.tas)}`;
          return (
            <div key={seat} className={`okm__koltuk okm__koltuk--${side}`}>
              {!mine ? (
                <span className={`batak__etiket ${pub.phase === 'oyna' && pub.turn === seat ? 'okm__sirada' : ''}`}>
                  <span className="batak__ad">{nameOf(seat)}</span>
                  {yuzbir && pub.phase !== 'kar' ? <span>{pub.acan[seat] === 'cift' ? 'çift açtı, ' : pub.acan[seat] ? 'açtı, ' : ''}{pub.hands[seat]?.length ?? 0} taş</span> : null}
                </span>
              ) : null}
              {mine ? (
                <button type="button" className={`okm__yigin ${zone ? 'okm__yigin--hedef' : ''} ${zone?.ceza ? 'okm__yigin--ceza' : ''}`} data-birak="at" disabled={!zone} onClick={() => onDrop?.('at')} aria-label={zone ? 'Seçili taşı at' : label}>
                  {body}
                </button>
              ) : (
                <button type="button" className={`okm__yigin ${take ? 'okm__yigin--al' : ''}`} disabled={!take} onClick={() => onDraw?.(true)} aria-label={take ? `Yandan al: ${top?.tas === null || top === undefined ? '' : tasAdi(top.tas)}` : label}>
                  {body}
                </button>
              )}
            </div>
          );
        })}
        <div className="okm__orta">
          <button type="button" className={`okm__deste ${canDraw ? 'okm__yigin--al' : ''}`} disabled={!canDraw} onClick={() => onDraw?.(false)} aria-label={`Ortadan çek, ${left} taş var`}>
            {left > 0 && pub.phase !== 'kar' ? <Tas tas={null} /> : null}
            {pub.phase !== 'kar' ? <span className="num">{left}</span> : null}
          </button>
          {gosterge !== null && okey ? (
            <>
              <span className="okm__gosterge">
                <Tas tas={gosterge} />
                <small>Gösterge</small>
              </span>
              <span className="okm__gosterge">
                <Tas tas={tasOf(okey.renk, okey.sayi)} okey />
                <small>Okey</small>
              </span>
            </>
          ) : null}
        </div>
      </div>

      {yuzbir ? (
        <div className="okm__yer" role="group" aria-label="Masadaki perler">
          {pub.yer.length === 0 ? <span className="okm__bos">{pub.phase === 'oyna' ? 'Henüz kimse açmadı' : ''}</span> : null}
          {pub.yer.map((y, i) => (
            <button key={i} type="button" className={`okm__per ${fits.has(i) ? 'okm__per--uyar' : ''}`} data-birak={`per:${i}`} disabled={!fits.has(i)} onClick={() => onDrop?.(`per:${i}`)} aria-label={`${nameOf(y.seat)}: ${y.taslar.map(tasAdi).join(', ')}`}>
              {y.taslar.map((t, j) => (
                <Tas key={`${j}${t}`} tas={t} okey={okey !== null && isOkey(t, okey)} />
              ))}
            </button>
          ))}
        </div>
      ) : null}
      {children}
    </div>
  );
}

/**
 * The rack. A tile is dragged to a slot, to the discard corner or to a group on the table, or
 * picked with a tap and put down with another. Anything with `data-birak` takes a tile.
 */
export function IstakaView({
  raf,
  cols,
  tasAt,
  isWild,
  good,
  picked,
  fresh,
  onPick,
  onDrop,
}: {
  raf: Istaka;
  cols: number;
  tasAt(p: number): number | null;
  isWild(tas: number): boolean;
  /** Places that are part of a group. */
  good: ReadonlySet<number>;
  picked: number | null;
  fresh: number | null;
  onPick(p: number | null): void;
  onDrop(p: number, target: string): void;
}) {
  const start = useRef<{ p: number; x: number; y: number } | null>(null);
  const [drag, setDrag] = useState<{ p: number; dx: number; dy: number } | null>(null);
  const targetAt = (x: number, y: number): string | null => {
    for (const el of document.elementsFromPoint(x, y)) {
      const zone = el.closest<HTMLElement>('[data-birak]');
      if (zone?.dataset.birak) return zone.dataset.birak;
    }
    return null;
  };
  const tap = (p: number, slot: number) => {
    // With a tile in the hand, tapping another puts it down there.
    if (picked !== null && picked !== p) onDrop(picked, `yuva:${slot}`);
    else onPick(picked === p ? null : p);
  };
  return (
    <div className="istaka" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }} role="group" aria-label="Istakan">
      {raf.map((p, i) => {
        if (p === null) {
          return <button key={`b${i}`} type="button" className={`istaka__yuva ${i >= cols ? 'istaka__yuva--alt' : ''}`} data-birak={`yuva:${i}`} tabIndex={picked === null ? -1 : 0} aria-label="Boş yuva" onClick={() => picked !== null && onDrop(picked, `yuva:${i}`)} />;
        }
        const tas = tasAt(p);
        const held = drag?.p === p ? drag : null;
        return (
          <span key={`d${i}`} className={`istaka__yuva ${i >= cols ? 'istaka__yuva--alt' : ''}`} data-birak={`yuva:${i}`}>
            <button
              key={p}
              type="button"
              className={`istaka__tas ${picked === p ? 'istaka__tas--secili' : ''} ${good.has(p) ? 'istaka__tas--per' : ''} ${fresh === p ? 'istaka__tas--yeni' : ''} ${held ? 'istaka__tas--elde' : ''}`}
              style={held ? { transform: `translate(${held.dx}px, ${held.dy}px) scale(1.12)` } : undefined}
              aria-pressed={picked === p}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                start.current = { p, x: e.clientX, y: e.clientY };
              }}
              onPointerMove={(e) => {
                const from = start.current;
                if (from?.p !== p) return;
                const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
                if (drag || Math.hypot(dx, dy) > 7) setDrag({ p, dx, dy });
              }}
              onPointerUp={(e) => {
                const from = start.current;
                start.current = null;
                if (from?.p !== p) return;
                if (!drag) return tap(p, i);
                setDrag(null);
                const target = targetAt(e.clientX, e.clientY);
                if (target) onDrop(p, target);
              }}
              onPointerCancel={() => {
                start.current = null;
                setDrag(null);
              }}
              // Pointers are dealt with above; this is the keyboard.
              onClick={(e) => {
                if (e.detail === 0) tap(p, i);
              }}
            >
              <Tas tas={tas} okey={tas !== null && isWild(tas)} />
            </button>
          </span>
        );
      })}
    </div>
  );
}
