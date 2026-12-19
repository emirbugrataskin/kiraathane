import { BardakBey } from './BardakBey';

/**
 * The moment after a round. Got it: Bardak Bey's tea brews to a deep "tavşan kanı" and he jumps
 * for joy. Missed it: he panics, tips off his saucer and cries "Hay aksi!". Decoration only: the
 * result is also written out in the card's text, so it is hidden from screen readers.
 */
export function CayMoment({ win }: { win: boolean }) {
  return (
    <div className="pointer-events-none flex items-center gap-2" aria-hidden="true">
      <span className={`cm-bey ${win ? 'cm-bey--win' : 'cm-bey--lose'}`}>
        <BardakBey size={92} mood={win ? 'masallah' : 'hayaksi'} spill={!win} />
      </span>
      <span className={`cm-stamp ${win ? '' : 'cm-stamp--lose'}`}>{win ? 'TAVŞAN KANI!' : 'HAY AKSİ!'}</span>
    </div>
  );
}
