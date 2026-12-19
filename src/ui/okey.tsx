import type { CSSProperties, ReactNode } from 'react';
import { useDrink } from './drinkCore';
import { LatteTile, LokumTile, type TileResult } from './drinkTiles';
import type { OkeyTone } from './okeyTone';

/** The heart in the dimple under the face of every tile. */
export function OkeyHeart() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path
        d="M10 17.5C4 13 2 10.2 2 7.2 2 4.9 3.8 3 6 3c1.6 0 3 .9 4 2.3C11 3.9 12.4 3 14 3c2.2 0 4 1.9 4 4.2 0 3-2 5.8-8 10.3z"
        fill="currentColor"
      />
    </svg>
  );
}

/**
 * One letter tile in the player's drink: an okey tile for çay, a lokum for Türk kahvesi, a latte
 * for filtre kahve (see `drinkTiles.tsx`). One okey tile with a letter or number on it. `height` sets the size (the width follows the
 * real tile's proportions); `dimple` recolours the heart, which the Pasaparola ring uses to say
 * right, wrong or passed. Purely visual: the caller gives it a label if it carries meaning.
 */
export function OkeyTile({
  face,
  tone,
  height = 64,
  state,
  dimple,
  result,
  className = '',
  children,
}: {
  face: ReactNode;
  tone: OkeyTone;
  height?: number;
  state?: 'done' | 'current' | 'blank';
  dimple?: string;
  /** How a played tile went, for the coffee tiles that show it with a toothpick or a bite. */
  result?: TileResult;
  className?: string;
  children?: ReactNode;
}) {
  const drink = useDrink();
  if (drink !== 'cay') {
    return (
      <span className={`dtile dtile--${drink} ${state ? `dtile--${state}` : ''} ${className.replace(/\bokey--/g, 'dtile--')}`} aria-hidden="true">
        {drink === 'kahve' ? <LokumTile face={face} tone={tone} height={Math.round(height * 1.2)} result={result} /> : <LatteTile face={face} height={Math.round(height * 0.9)} result={result} />}
        {children}
      </span>
    );
  }
  const style = { '--okey-h': `${height}px`, '--okey-w': `${Math.round(height * 0.72)}px`, ...(dimple ? { '--okey-dimple': dimple } : {}) } as CSSProperties;
  return (
    <span className={`okey okey--${tone} ${state ? `okey--${state}` : ''} ${className}`} style={style} aria-hidden="true">
      <span className="okey__face">{face}</span>
      {children}
      <span className="okey__dimple">
        <OkeyHeart />
      </span>
    </span>
  );
}
