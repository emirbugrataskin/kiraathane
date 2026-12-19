import { BardakBey, type BardakMood } from './BardakBey';
import { DIVA_SVG, STAJYER_SVG } from './drinkArt';
import { escapeSvgText, misspell, useDrink, useMyName, type Drink } from './drinkCore';

export type MascotMood = BardakMood;

/**
 * The mascot of the player's drink: Bıyıklı Bardak Bey (çay), Diva Falcı (Türk kahvesi) or
 * Stajyer Bardak (filtre kahve), each with the same five moods. Decorative only: whatever the
 * mascot "says" is always written next to it as text too. Stajyer Bardak carries the player's
 * name on his sleeve, written right when he cheers and wrong when he tips over.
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
  /** The name on Stajyer Bardak's cup; defaults to the player's own. */
  name?: string;
  /** Bardak Bey only: a puddle of tea beside his saucer when he tips over. */
  spill?: boolean;
}) {
  const scoped = useDrink();
  const myName = useMyName();
  const drink = forced ?? scoped;
  if (drink === 'cay') return <BardakBey size={size} mood={mood} className={className} spill={spill} />;
  const who = (name ?? myName ?? 'Stajyer').trim().slice(0, 10) || 'Stajyer';
  const markup = (drink === 'kahve' ? DIVA_SVG : STAJYER_SVG)[mood] ?? '';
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
