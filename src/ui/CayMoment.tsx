import { upperTr } from '../lib/text';
import { misspell, useDrink, useMyName } from './drinkCore';
import { Mascot } from './Mascot';

/**
 * The moment after a round, in the player's drink. Got it: Bardak Bey's tea brews to a deep
 * "tavşan kanı", Diva Falcı reads a lucky fortune, Stajyer Bardak finally gets your name right.
 * Missed it: the mascot tips over, "Hay aksi!", the coffee spills, the name comes back wrong.
 * Decoration only: the result is also written out in the card's text, so it is hidden from
 * screen readers.
 */
export function CayMoment({ win }: { win: boolean }) {
  const drink = useDrink();
  const name = useMyName();
  const who = upperTr((name ?? '').trim().split(/\s+/)[0] ?? '');
  const stamp =
    drink === 'kahve'
      ? win
        ? 'FALIN AÇILDI!'
        : 'KAHVEN TAŞTI!'
      : drink === 'filtre'
        ? win
          ? who
            ? `TEBRİKLER ${who}!`
            : 'TEBRİKLER!'
          : who
            ? `${upperTr(misspell(who))}?!`
            : 'HAY AKSİ!'
        : win
          ? 'TAVŞAN KANI!'
          : 'HAY AKSİ!';
  return (
    <div className="pointer-events-none flex items-center gap-2" aria-hidden="true">
      <span className={`cm-bey ${win ? 'cm-bey--win' : 'cm-bey--lose'}`}>
        <Mascot size={92} mood={win ? 'tebrikler' : 'hayaksi'} spill={!win} />
      </span>
      <span className={`cm-stamp cm-stamp--${drink} ${win ? '' : 'cm-stamp--lose'}`}>{stamp}</span>
    </div>
  );
}
