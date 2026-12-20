import type { Drink } from '../app/prefs';
import { useDrink } from '../ui/drinkCore';

/**
 * What the kese's money is called in each drink's world. The balance is one number for everyone;
 * only the word and the drawing next to it follow the drink the screen is drawn in.
 */
export interface Para {
  /** After a number: "12 çay pulu", "12 telve", "12 çekirdek". */
  ad: string;
  /** Short form for tight spots and running text: "pul", "telve", "çekirdek". */
  kisa: string;
  /** Possessive plural for "Hoş geldin …ların kesende": "pulların", "telvelerin", "çekirdeklerin". */
  senin: string;
}

export const PARA: Record<Drink, Para> = {
  cay: { ad: 'çay pulu', kisa: 'pul', senin: 'pulların' },
  kahve: { ad: 'telve', kisa: 'telve', senin: 'telvelerin' },
  filtre: { ad: 'çekirdek', kisa: 'çekirdek', senin: 'çekirdeklerin' },
};

/** The money's name in the drink this part of the screen is drawn in. */
export function usePara(): Para {
  return PARA[useDrink()];
}
