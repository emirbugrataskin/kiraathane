/** Cards are numbers: thirteen of each suit, ace first. */
export const TURLER = ['sinek', 'karo', 'maca', 'kupa'] as const;
export type Tur = (typeof TURLER)[number];
export const TUR_ADI: Record<Tur, string> = { sinek: 'Sinek', karo: 'Karo', maca: 'Maça', kupa: 'Kupa' };

export const turOf = (card: number): Tur => TURLER[Math.floor(card / 13)] ?? 'sinek';
/** 1 is the ace, 11 the jack, 13 the king. */
export const rankOf = (card: number): number => (card % 13) + 1;
export const kart = (tur: Tur, rank: number): number => TURLER.indexOf(tur) * 13 + rank - 1;
export const VALE = 11;

const LETTERS: Record<number, string> = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
const WORDS: Record<number, string> = { 1: 'as', 11: 'vale', 12: 'kız', 13: 'papaz' };
export const rankText = (card: number): string => LETTERS[rankOf(card)] ?? String(rankOf(card));
export const kartAdi = (card: number): string => `${TUR_ADI[turOf(card)]} ${WORDS[rankOf(card)] ?? rankOf(card)}`;
