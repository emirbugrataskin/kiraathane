import type { ReactNode } from 'react';
import { DrinkLoader } from '../rewards/loaders';
import { DRINKS, useDrink } from './drinkCore';

/**
 * Full-height waiting state: the drink's loader (a turning tea saucer, a foaming cezve or a
 * dripping V60) with one line of text under it. `brewing` adds the drink's own little line
 * ("Çay demleniyor…") while something is actually on its way.
 */
export function Waiting({ title, children, brewing = false }: { title: string; children?: ReactNode; brewing?: boolean }) {
  const drink = useDrink();
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6 text-center" role="status">
      <DrinkLoader size={112} className="text-ink" />
      <div className="flex flex-col gap-2">
        <h1 className="text-h3">{title}</h1>
        {brewing ? <p className="text-small text-muted">{DRINKS[drink].brewing}</p> : null}
        {children ? <div className="mx-auto max-w-[46ch] text-muted">{children}</div> : null}
      </div>
    </div>
  );
}
