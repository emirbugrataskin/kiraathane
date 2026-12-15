import { isRecord } from '../../lib/storage';
import { normalizeTr, upperTr } from '../../lib/text';

/** The five columns of the paper, in the order everyone learnt them as children. */
export const CATEGORIES = ['isim', 'sehir', 'hayvan', 'bitki', 'unlu'] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Readonly<Record<Category, string>> = {
  isim: 'İsim',
  sehir: 'Şehir',
  hayvan: 'Hayvan',
  bitki: 'Bitki',
  unlu: 'Ünlü',
};

/** What counts in a column, for the placeholder and the rules. */
export const CATEGORY_HINT: Readonly<Record<Category, string>> = {
  isim: 'Bir kişi adı',
  sehir: 'Şehir, ilçe ya da ülke',
  hayvan: 'Bir hayvan',
  bitki: 'Çiçek, ağaç, meyve, sebze',
  unlu: 'Ünlü birinin adı',
};

/**
 * Letters a round can be played on: the Turkish alphabet without Ğ (no word starts with it) and
 * J (too few answers in most columns).
 */
export const PLAYABLE_LETTERS = 'ABCÇDEFGHIİKLMNOÖPRSŞTUÜVYZ';

/** The word lists of `public/content/isim-sehir.json`: what the system accepts without a vote. */
export type Lexicon = Readonly<Record<Category, readonly string[]>>;

export const ISIM_SEHIR_CONTENT_PATH = 'isim-sehir.json';

/** First letter of a word, upper-cased the Turkish way ("istanbul" → "İ"). */
export function firstLetter(word: string): string {
  return Array.from(upperTr(word.trim()))[0] ?? '';
}

/** Problems with one word of a list, in Turkish, for content authors. Empty when it is fine. */
export function wordProblems(word: unknown): string[] {
  if (typeof word !== 'string') return ['kelime bir metin olmalı'];
  if (word.trim() !== word) return [`"${word}" başında ya da sonunda boşluk var`];
  if (normalizeTr(word).length < 2) return [`"${word}" en az iki harf olmalı`];
  if (word.length > 40) return [`"${word}" 40 karakterden uzun`];
  return [];
}

/** Parse the content file; throws with a readable message when the file is unusable. */
export function parseLexicon(raw: unknown): Lexicon {
  if (!isRecord(raw) || !isRecord(raw.categories)) throw new Error('isim-sehir.json: "categories" yok');
  const lists = raw.categories;
  const out = {} as Record<Category, string[]>;
  for (const category of CATEGORIES) {
    const list = lists[category];
    if (!Array.isArray(list)) throw new Error(`isim-sehir.json: "${category}" listesi yok`);
    for (const [i, word] of list.entries()) {
      const problems = wordProblems(word);
      if (problems.length > 0) throw new Error(`isim-sehir.json, ${category} ${i + 1}. kelime: ${problems.join('; ')}`);
    }
    out[category] = list as string[];
  }
  return out;
}

/** Only the words of the letters in play: what the host keeps in the game state. */
export function lexiconFor(lexicon: Lexicon, letters: readonly string[]): Lexicon {
  const keep = new Set(letters);
  const out = {} as Record<Category, string[]>;
  for (const category of CATEGORIES) out[category] = lexicon[category].filter((w) => keep.has(firstLetter(w)));
  return out;
}
