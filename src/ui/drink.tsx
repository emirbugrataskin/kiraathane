import { useLayoutEffect, type ReactNode } from 'react';
import { usePrefs, type Drink } from '../app/prefs';
import { DrinkScope, NameScope } from './drinkCore';

export function DrinkProvider({ drink, children }: { drink: Drink; children: ReactNode }) {
  return <DrinkScope.Provider value={drink}>{children}</DrinkScope.Provider>;
}

/**
 * A screen everybody shares (the TV) in the table's drink: overrides the drink for React and for
 * the CSS on <html> while it is shown, and hands <html> back to the player's own drink after.
 */
export function TableDrinkScope({ drink, children }: { drink: Drink; children: ReactNode }) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.drinkScoped = '1';
    root.dataset.drink = drink;
    return () => {
      delete root.dataset.drinkScoped;
      root.dataset.drink = usePrefs.getState().drink;
    };
  }, [drink]);
  return <DrinkProvider drink={drink}>{children}</DrinkProvider>;
}

export function MyNameProvider({ name, children }: { name: string | null; children: ReactNode }) {
  return <NameScope.Provider value={name}>{children}</NameScope.Provider>;
}
