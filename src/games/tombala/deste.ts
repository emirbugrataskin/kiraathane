/**
 * The tombala deck: 72 printed cards that never change. They follow the rules of the 90-number
 * game: three rows of nine cells with five numbers each, tens in their own column, and every six
 * cards (one of each colour) hold every number from 1 to 90 exactly once. On top of that the deck
 * is balanced: two cards share at most four numbers, two rows at most two (see `logic.test.ts`).
 */
export const RENKLER = ['sari', 'pembe', 'yesil', 'turuncu', 'mavi', 'mor'] as const;
export type Renk = (typeof RENKLER)[number];

export interface TombalaKart {
  /** 1 to 72, printed on the card. */
  no: number;
  renk: Renk;
  /** Three rows of nine cells; null is a patterned blank. */
  satirlar: readonly (readonly (number | null)[])[];
  /** Its fifteen numbers row by row: a covered number is a bit at its place here. */
  sayilar: readonly number[];
}

const BASKI = [
  '33 44 51 60 82 / 1 25 52 70 85 / 3 13 39 54 63',
  '8 22 59 66 84 / 11 26 48 78 87 / 9 15 28 32 90',
  '20 57 64 73 89 / 12 21 34 41 74 / 4 17 43 58 69',
  '5 19 31 42 71 / 24 37 46 50 72 / 38 47 65 75 81',
  '14 23 30 68 80 / 16 35 45 53 76 / 7 29 49 56 86',
  '2 40 61 77 83 / 6 10 36 62 88 / 18 27 55 67 79',
  '5 11 42 52 83 / 7 22 64 74 88 / 24 35 44 56 90',
  '3 20 50 68 75 / 6 18 29 30 40 / 38 45 55 69 89',
  '16 23 33 43 62 / 9 25 34 65 80 / 17 51 66 77 85',
  '15 48 57 70 81 / 21 36 49 76 82 / 4 39 61 78 87',
  '10 41 59 71 86 / 8 12 31 60 73 / 19 26 46 63 79',
  '1 13 27 53 72 / 2 14 32 47 54 / 28 37 58 67 84',
  '18 22 41 50 63 / 34 54 66 74 81 / 4 23 38 44 88',
  '13 33 55 70 80 / 1 28 40 58 75 / 15 43 59 64 79',
  '10 53 68 78 85 / 2 16 31 46 87 / 5 25 39 56 69',
  '6 21 45 72 83 / 8 11 32 60 76 / 29 36 52 77 84',
  '3 12 47 73 82 / 14 30 48 51 65 / 9 19 20 35 67',
  '17 24 61 71 86 / 7 26 42 62 89 / 27 37 49 57 90',
  '17 48 60 75 86 / 1 23 55 66 90 / 2 19 33 56 68',
  '14 22 36 54 70 / 26 40 59 65 72 / 5 29 38 41 83',
  '21 34 50 62 77 / 7 12 35 57 87 / 13 25 47 79 88',
  '3 42 53 63 84 / 18 37 43 73 85 / 8 20 39 49 74',
  '10 27 44 51 89 / 4 28 45 64 71 / 15 30 52 67 78',
  '11 24 31 76 80 / 6 32 58 61 81 / 9 16 46 69 82',
  '1 15 44 63 77 / 24 34 45 67 82 / 5 26 49 58 68',
  '2 27 33 41 84 / 19 38 50 61 85 / 9 29 39 57 76',
  '14 40 52 73 81 / 17 22 31 55 62 / 6 28 47 64 87',
  '20 36 60 71 80 / 4 11 51 75 88 / 18 25 46 53 90',
  '3 12 66 78 86 / 35 42 54 69 79 / 16 21 37 59 89',
  '7 10 30 70 83 / 8 13 43 56 72 / 23 32 48 65 74',
  '15 23 47 60 74 / 3 25 32 52 79 / 5 29 37 65 88',
  '13 28 35 41 81 / 9 39 62 70 86 / 16 53 63 75 89',
  '4 18 31 54 64 / 6 26 56 76 85 / 38 43 67 77 90',
  '7 33 45 50 66 / 12 48 55 72 80 / 24 36 49 69 73',
  '14 20 34 44 61 / 1 17 46 59 83 / 8 19 27 78 87',
  '10 40 51 71 82 / 11 21 57 68 84 / 2 22 30 42 58',
  '3 22 35 43 80 / 10 26 45 61 90 / 27 46 52 65 76',
  '1 11 41 62 72 / 15 31 51 67 86 / 17 29 39 78 88',
  '8 23 36 40 50 / 12 37 53 79 82 / 9 38 56 64 84',
  '4 16 47 70 85 / 7 24 55 60 89 / 18 28 34 48 68',
  '19 44 54 73 83 / 21 32 49 63 87 / 2 25 58 66 75',
  '5 13 20 71 81 / 6 30 57 69 74 / 14 33 42 59 77',
  '39 44 58 64 72 / 10 25 47 59 76 / 7 18 48 69 84',
  '11 23 46 65 70 / 14 57 67 75 88 / 8 35 68 77 89',
  '21 31 40 56 83 / 3 13 26 34 60 / 15 37 66 71 85',
  '4 24 41 79 80 / 5 28 30 62 82 / 19 29 32 55 87',
  '16 27 50 63 73 / 6 42 52 74 86 / 9 17 36 45 54',
  '1 33 51 61 81 / 12 20 38 43 53 / 2 22 49 78 90',
  '16 24 40 52 66 / 26 30 41 53 77 / 3 27 48 58 88',
  '2 35 50 64 70 / 14 25 36 68 71 / 6 15 43 73 84',
  '12 32 57 63 85 / 7 17 20 46 90 / 29 33 47 67 72',
  '4 42 55 65 82 / 9 18 31 49 75 / 23 34 59 78 83',
  '10 39 54 60 81 / 11 28 56 61 74 / 1 19 45 79 89',
  '5 37 51 62 80 / 8 21 44 69 86 / 13 22 38 76 87',
  '14 31 61 74 85 / 23 36 41 51 75 / 7 45 58 79 87',
  '11 20 34 78 84 / 9 13 24 52 68 / 25 38 40 54 86',
  '5 21 30 47 66 / 26 35 55 67 81 / 8 16 39 71 90',
  '1 10 43 50 82 / 15 22 46 57 62 / 6 37 48 63 72',
  '17 42 56 60 73 / 27 32 59 64 80 / 2 18 29 65 89',
  '3 44 53 70 83 / 4 12 33 69 76 / 19 28 49 77 88',
  '6 12 34 65 71 / 9 20 37 41 87 / 22 39 45 56 77',
  '15 21 35 46 54 / 18 24 63 74 83 / 1 47 55 76 84',
  '3 11 29 73 85 / 13 44 59 62 79 / 4 36 48 68 90',
  '16 30 42 61 88 / 25 49 51 64 72 / 8 28 31 57 66',
  '26 50 60 75 82 / 5 27 32 43 86 / 14 33 58 78 89',
  '2 10 38 52 80 / 7 17 40 67 70 / 19 23 53 69 81',
  '39 50 67 76 83 / 20 48 52 79 85 / 5 12 23 54 89',
  '6 31 41 55 60 / 21 44 57 78 80 / 7 16 22 65 84',
  '2 13 24 45 62 / 26 32 68 70 88 / 19 36 46 51 74',
  '4 25 30 73 81 / 8 15 33 40 61 / 18 47 58 77 86',
  '1 34 53 64 87 / 9 10 42 66 90 / 14 29 37 69 75',
  '11 27 35 43 82 / 28 38 56 63 71 / 3 17 49 59 72',
] as const;

const sutun = (n: number): number => Math.min(8, Math.floor(n / 10));

export const DESTE: readonly TombalaKart[] = BASKI.map((baski, i) => {
  const rows = baski.split(' / ').map((r) => r.split(' ').map(Number));
  return {
    no: i + 1,
    renk: RENKLER[i % RENKLER.length] ?? 'sari',
    satirlar: rows.map((row) => Array.from({ length: 9 }, (_, c) => row.find((n) => sutun(n) === c) ?? null)),
    sayilar: rows.flat(),
  };
});

export const kartOf = (no: number): TombalaKart | undefined => DESTE[no - 1];

/** The fifteen bits of a full card, and of each of its rows. */
export const DOLU = (1 << 15) - 1;
const SATIR = [0b11111, 0b11111 << 5, 0b11111 << 10] as const;

const bitSay = (n: number): number => {
  let count = 0;
  for (let x = n; x > 0; x &= x - 1) count++;
  return count;
};

/** How many numbers a card still needs for one row (0), two rows (1) or all of it (2). */
export function kalanKart(isaret: number, asama: number): number {
  const open = SATIR.map((mask) => 5 - bitSay(isaret & mask)).sort((a, b) => a - b);
  return open.slice(0, asama + 1).reduce((sum, n) => sum + n, 0);
}
