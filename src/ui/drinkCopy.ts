import type { Drink } from '../app/prefs';
import { useDrink } from './drinkCore';

/**
 * The little lines around the app that talk about the drink, in each drink's voice: Bardak Bey's
 * çay, Diva Falcı's Türk kahvesi and Stajyer Bardak's filtre kahve. Games and rules don't change.
 */
export interface DrinkCopy {
  /** The mascot's line on the home page, one picked per visit. */
  slogans: readonly string[];
  /** "Ekibinle … oynanan parti oyunları" */
  mola: string;
  /** The lobby button that calls for a round of drinks, and what it says while they come. */
  call: string;
  calling: string;
  /** Under the seat of someone who stepped away. */
  away: string;
  /** TV lobby with nobody seated yet. */
  firstSeat: string;
  /** The 3-2-1 before a game. */
  countdown: Record<3 | 2, string>;
  /** Fill colour of the countdown's glasses. */
  fill: string;
}

export const DRINK_COPY: Record<Drink, DrinkCopy> = {
  cay: {
    slogans: ['Çaylar benden, oyunlar masadan.', 'Dem tuttu, masa hazır.', 'Bir çay molası, iki el oyun.', 'Çay demlenirken bir el atalım.'],
    mola: 'çay molasında',
    call: 'Çaycııı!',
    calling: 'Çaylar geliyor',
    away: 'çay almaya gitti',
    firstSeat: 'Masa boş, ilk çay senin',
    countdown: { 3: 'Çaylar dolsun…', 2: 'Kaşıklar hazır…' },
    fill: '#a3121f',
  },
  kahve: {
    slogans: ['Kahveler benden, fallar masadan.', 'Fincanı kapat, oyun başlasın.', 'Telvede bir oyun görüyorum…', 'Bir kahvenin kırk yıl hatırı, bir oyunun kırk el.'],
    mola: 'kahve molasında',
    call: 'Kahveler bizden!',
    calling: 'Cezve ocakta',
    away: 'fal baktırmaya gitti',
    firstSeat: 'Masa boş, ilk fincan senin',
    countdown: { 3: 'Cezve ocakta…', 2: 'Köpük kabardı…' },
    fill: '#3b2219',
  },
  filtre: {
    slogans: ['Kahveler benden, oyunlar masadan.', 'Adını bu sefer doğru yazdım, otur.', 'Stajyerim ama oyunları bilirim.', 'Filtre damlarken bir el atalım.'],
    mola: 'kahve molasında',
    call: 'Kahve turu!',
    calling: 'Stajyer koşuyor',
    away: 'kahve almaya gitti',
    firstSeat: 'Masa boş, ilk kupa senin',
    countdown: { 3: 'Kupalar dolsun…', 2: 'Süt köpürdü…' },
    fill: '#8a5232',
  },
};

/** The lines for the drink this part of the screen is drawn in. */
export function useDrinkCopy(): DrinkCopy {
  return DRINK_COPY[useDrink()];
}
