import { Demli, type DemliMood } from './Demli';
import { STAJYER_SVG, TELVE_SVG } from './drinkArt';
import { escapeSvgText, misspell, useDrink, useMyName, type Drink } from './drinkCore';

export type MascotMood = DemliMood;

/**
 * The mascot of the player's drink: Demli (çay), Telve (Türk kahvesi) or Stajyer (filtre kahve),
 * each with the same five moods and none of them a he or a she. Decorative only: whatever the
 * mascot "says" is always written next to it as text too. Stajyer carries the player's name on
 * its sleeve, written right when it cheers and wrong when it tips over.
 */
export function Mascot({
  size = 96,
  mood = 'selam',
  className = '',
  drink: forced,
  name,
  spill,
}: {
  size?: number;
  mood?: MascotMood;
  className?: string;
  /** Draw this drink's mascot instead of the one of the screen. */
  drink?: Drink;
  /** The name on Stajyer's cup; defaults to the player's own. */
  name?: string;
  /** Demli only: a puddle of tea beside its saucer when it tips over. */
  spill?: boolean;
}) {
  const scoped = useDrink();
  const myName = useMyName();
  const drink = forced ?? scoped;
  if (drink === 'cay') return <Demli size={size} mood={mood} className={className} spill={spill} />;
  const who = (name ?? myName ?? 'Stajyer').trim().slice(0, 10) || 'Stajyer';
  const markup = (drink === 'kahve' ? TELVE_SVG : STAJYER_SVG)[mood] ?? '';
  const html = markup.replaceAll('{{AD}}', escapeSvgText(who)).replaceAll('{{YANLIS}}', escapeSvgText(misspell(who)));
  return (
    <svg
      className={`maskot maskot--${drink} ms--${mood} ${className}`}
      width={Math.round((size * 250) / 290)}
      height={size}
      viewBox="-10 -14 250 290"
      aria-hidden="true"
      focusable="false"
      style={{ overflow: 'visible' }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
