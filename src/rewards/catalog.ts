/**
 * What a player can earn and give at the table. The currency is the çay pulu, the paper token a
 * kıraathane once sold for a glass of tea. Players earn pul by playing and placing, spend it on
 * ikram (treats sent to someone at the table), and keep the trophies a tournament hands out.
 */

export type IkramId = 'cay' | 'simit' | 'peynir' | 'lokum';
export type KupaId = 'tabak' | 'demlik' | 'kasik';

export interface IkramItem {
  id: IkramId;
  name: string;
  /** Price in çay pulu. */
  price: number;
  /** "Ali sana … ısmarladı" */
  accusative: string;
}

export const IKRAMLAR: readonly IkramItem[] = [
  { id: 'cay', name: 'Çay', price: 2, accusative: 'bir çay' },
  { id: 'simit', name: 'Simit', price: 3, accusative: 'bir simit' },
  { id: 'peynir', name: 'Üçgen peynir', price: 4, accusative: 'bir üçgen peynir' },
  { id: 'lokum', name: 'Lokum', price: 5, accusative: 'bir kutu lokum' },
];

export const IKRAM_IDS = IKRAMLAR.map((i) => i.id);

export function findIkram(id: unknown): IkramItem | undefined {
  return IKRAMLAR.find((i) => i.id === id);
}

export interface Kupa {
  id: KupaId;
  place: 1 | 2 | 3;
  name: string;
  /** Bonus pul that comes with the trophy. */
  pul: number;
}

export const KUPALAR: readonly Kupa[] = [
  { id: 'tabak', place: 1, name: 'Altın çay tabağı', pul: 25 },
  { id: 'demlik', place: 2, name: 'Gümüş demlik', pul: 15 },
  { id: 'kasik', place: 3, name: 'Bakır çay kaşığı', pul: 10 },
];

export function kupaForPlace(place: number): Kupa | undefined {
  return KUPALAR.find((k) => k.place === place);
}

/** Pul for a finished game by place: 1st, 2nd, 3rd, and everyone else who played. */
export const GAME_PUL = { first: 10, second: 6, third: 4, played: 2 } as const;

/** At a sit-down table, only the first few games a day against the same people pay pul. */
export const MASA_DAILY_GAMES = 5;

/** What a new player finds in their kese, so they can treat someone on day one. */
export const WELCOME_PUL = 10;

/** Minimum gap between two ikram from the same player. */
export const IKRAM_COOLDOWN_MS = 2_500;

/** How many ledger entries the table keeps in its public state. */
export const LEDGER_SIZE = 30;
