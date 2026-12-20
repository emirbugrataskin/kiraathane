import { createContext, useContext } from 'react';
import { flushSync } from 'react-dom';
import { DRINK_IDS, usePrefs, type Drink } from '../app/prefs';
import { upperTr } from '../lib/text';

export type { Drink } from '../app/prefs';

/**
 * İçeceğine göre tema: each player picks çay, Türk kahvesi or filtre kahve and the table dresses
 * itself in that drink's world (design canvas in docs/design/icecek-temasi). Games and rules stay
 * the same; the mascot, the letter tiles, the timer's runner and the win/lose moments change.
 */
export const DRINKS: Record<Drink, { name: string; mascot: string; tiles: string; short: string; brewing: string }> = {
  cay: { name: 'Çay', mascot: 'Bardak Bey', tiles: 'okey taşları', short: 'Bardak Bey · okey taşları', brewing: 'Çay demleniyor…' },
  kahve: { name: 'Türk kahvesi', mascot: 'Diva Falcı', tiles: 'lokum', short: 'Diva Falcı · lokum', brewing: 'Kahve pişiyor…' },
  filtre: { name: 'Filtre kahve', mascot: 'Stajyer Bardak', tiles: 'latte art', short: 'Stajyer Bardak · latte art', brewing: 'Filtre damlıyor…' },
};

/** Overrides the drink for a subtree: the TV screen shows the table's drink, not the host's own. */
export const DrinkScope = createContext<Drink | null>(null);

/** The drink this part of the screen is drawn in. */
export function useDrink(): Drink {
  const scoped = useContext(DrinkScope);
  const own = usePrefs((s) => s.drink);
  return scoped ?? own;
}

/**
 * The drink of a table everybody looks at (the TV): the one most players drink. A tie goes to the
 * first in the menu's order (çay, Türk kahvesi, filtre), so the screen never flips back and forth.
 */
export function tableDrink(playerIds: readonly string[], drinks: Readonly<Record<string, Drink>> | undefined): Drink {
  const count: Record<Drink, number> = { cay: 0, kahve: 0, filtre: 0 };
  for (const id of playerIds) count[drinks?.[id] ?? 'cay'] += 1;
  let best: Drink = 'cay';
  for (const d of DRINK_IDS) if (count[d] > count[best]) best = d;
  return best;
}

const SWAP: Record<string, string> = { e: 'i', i: 'e', a: 'e', ı: 'i', o: 'u', u: 'o', ö: 'ü', ü: 'ö' };

/**
 * The barista's version of a name: one vowel wrong, the way names come back on coffee cups
 * (Kerem → Kerim). Used when Stajyer Bardak loses a round. Never returns the name unchanged.
 */
export function misspell(name: string): string {
  const chars = [...name.trim()];
  for (let i = chars.length - 1; i >= 0; i--) {
    const c = chars[i] ?? '';
    const lower = c.toLocaleLowerCase('tr');
    const to = SWAP[lower];
    if (to) {
      chars[i] = c === lower ? to : upperTr(to);
      return chars.join('');
    }
  }
  return chars.length > 0 ? `${chars.join('')}h` : 'Kerim';
}

/** The player's own name, for the cup Stajyer Bardak carries. Set by the table screens. */
export const NameScope = createContext<string | null>(null);

export function useMyName(): string | null {
  return useContext(NameScope);
}

/** Escapes text that goes into generated SVG markup. */
export function escapeSvgText(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

let swapTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * Switches the player's drink at once, with a short show (design: "İçecek değişince geçiş"): the
 * new world pours out from the button like coffee filling a cup, the tiles turn over one by one
 * and the new mascot hops in. Nothing in the game waits for it. With reduced motion, or where the
 * browser has no view transitions, the switch is a plain cut.
 */
export function changeDrink(drink: Drink, origin?: HTMLElement | null) {
  const set = usePrefs.getState().setDrink;
  if (usePrefs.getState().drink === drink) return;
  const doc = typeof document !== 'undefined' ? (document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }) : null;
  if (!doc || reducedMotion()) {
    set(drink);
    return;
  }
  const root = doc.documentElement;
  const flip = () => {
    clearTimeout(swapTimer);
    root.classList.add('drink-swap');
    swapTimer = setTimeout(() => root.classList.remove('drink-swap'), 1100);
  };
  if (!doc.startViewTransition) {
    set(drink);
    flip();
    return;
  }
  const box = origin?.getBoundingClientRect();
  const x = box ? box.left + box.width / 2 : window.innerWidth - 40;
  const y = box ? box.top + box.height / 2 : 30;
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const t = doc.startViewTransition(() => {
    flushSync(() => set(drink));
    flip();
  });
  t.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 520, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', pseudoElement: '::view-transition-new(root)' },
      );
    })
    .catch(() => {});
}

