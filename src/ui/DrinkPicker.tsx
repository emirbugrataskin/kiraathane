import { useEffect, useRef, useState } from 'react';
import { DRINK_IDS, usePrefs, type Drink } from '../app/prefs';
import { changeDrink } from './drinkCore';
import { DRINKS } from './drinkCore';
import { Mascot } from './Mascot';

/** Three cards, one per drink, each with its mascot. Used when joining a table and in Ayarlar. */
export function DrinkChoice({ value, onChange, name = 'drink' }: { value: Drink; onChange(drink: Drink, el: HTMLElement): void; name?: string }) {
  return (
    <div className="grid gap-3">
      {DRINK_IDS.map((d) => (
        <label key={d} className={`drink-pick ${value === d ? 'drink-pick--on' : ''}`}>
          <input type="radio" name={name} className="sr-only" checked={value === d} onChange={(e) => onChange(d, e.currentTarget.parentElement ?? e.currentTarget)} />
          <span className="drink-pick__art" aria-hidden="true">
            <Mascot drink={d} size={56} />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="font-display text-lead font-bold leading-tight">{DRINKS[d].name}</span>
            <span className="text-small text-muted">{DRINKS[d].short}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

/**
 * The player's mascot in the top bar. A tap opens a small "Ne içiyorsun?" menu; the pick applies at
 * once, mid-game too, and only on this phone.
 */
export function DrinkButton() {
  const own = usePrefs((s) => s.drink);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
      if (e instanceof PointerEvent && (menu.current?.contains(e.target as Node) || button.current?.contains(e.target as Node))) return;
      setOpen(false);
      if (e instanceof KeyboardEvent) button.current?.focus();
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    menu.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        className="drink-badge"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`İçeceğin: ${DRINKS[own].name}. Değiştir`}
        onClick={() => setOpen((o) => !o)}
      >
        <Mascot drink={own} size={56} />
      </button>
      {open ? (
        <div ref={menu} className="drink-menu" role="menu" aria-label="Ne içiyorsun?">
          <p className="label px-2 pb-1">Ne içiyorsun?</p>
          {DRINK_IDS.map((d) => (
            <button
              key={d}
              type="button"
              role="menuitemradio"
              aria-checked={own === d}
              className={`drink-menu__item ${own === d ? 'drink-menu__item--on' : ''}`}
              onClick={() => {
                setOpen(false);
                changeDrink(d, button.current);
              }}
            >
              <Mascot drink={d} size={34} />
              <span className="font-medium">{DRINKS[d].name}</span>
            </button>
          ))}
          <p className="px-2 pt-1 text-small text-muted">Hemen geçer; oyun durmaz.</p>
        </div>
      ) : null}
    </div>
  );
}
