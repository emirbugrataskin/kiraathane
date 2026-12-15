import type { Rng } from '../../lib/rng';
import { isRecord, readJson, writeJson, type KeyValueStore } from '../../lib/storage';
import { normalizeTr } from '../../lib/text';

/**
 * What the quiz games (Pasaparola, Tahmin Pokeri) share about their question banks:
 * categories, difficulty, how a game's questions are preferred from the pool, and a short
 * memory of recently asked questions so the same team does not get them again soon.
 */

export const QUESTION_CATEGORIES = ['tech', 'general', 'turkiye', 'bilim', 'spor', 'sanat'] as const;
export type QuestionCategory = (typeof QUESTION_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<QuestionCategory, string> = {
  tech: 'Yazılım ve teknoloji',
  general: 'Genel kültür',
  turkiye: 'Türkiye',
  bilim: 'Bilim ve doğa',
  spor: 'Spor',
  sanat: 'Sanat, sinema, edebiyat',
};

export function isQuestionCategory(value: unknown): value is QuestionCategory {
  return typeof value === 'string' && (QUESTION_CATEGORIES as readonly string[]).includes(value);
}

/** 1 kolay, 2 orta, 3 zor. */
export type Difficulty = 1 | 2 | 3;

export function isDifficulty(value: unknown): value is Difficulty {
  return value === 1 || value === 2 || value === 3;
}

/** What the table owner picks. `mixed` takes every level. */
export type DifficultySetting = 'mixed' | 'easy' | 'medium' | 'hard';

export const DIFFICULTY_OPTIONS: { value: DifficultySetting; label: string }[] = [
  { value: 'mixed', label: 'Karışık' },
  { value: 'easy', label: 'Kolay' },
  { value: 'medium', label: 'Orta' },
  { value: 'hard', label: 'Zor' },
];

export function parseDifficultySetting(value: unknown): DifficultySetting {
  return value === 'easy' || value === 'medium' || value === 'hard' ? value : 'mixed';
}

const LEVEL: Record<DifficultySetting, Difficulty | null> = { mixed: null, easy: 1, medium: 2, hard: 3 };

export interface BankQuestion {
  question: string;
  category: QuestionCategory;
  difficulty: Difficulty;
}

export interface PoolFilter {
  category: QuestionCategory | 'mixed';
  difficulty: DifficultySetting;
}

/**
 * The whole pool, best candidates first. Questions matching both the category and the
 * difficulty come first, then the category alone, then the difficulty alone, then the rest:
 * a small category still makes a full game instead of an error. Within each group, questions
 * not asked recently come before recent ones; otherwise the order is random.
 */
export function rankPool<T extends BankQuestion>(pool: readonly T[], filter: PoolFilter, rng: Rng, recent: ReadonlySet<string> = new Set()): T[] {
  const level = LEVEL[filter.difficulty];
  const tier = (q: T): number => {
    const categoryMiss = filter.category !== 'mixed' && q.category !== filter.category ? 2 : 0;
    const levelMiss = level !== null && q.difficulty !== level ? 1 : 0;
    // Asking for "zor" and getting "orta" is closer than getting "kolay".
    const levelGap = level === null ? 0 : Math.abs(q.difficulty - level) / 10;
    return categoryMiss + levelMiss + levelGap;
  };
  return rng
    .shuffle([...pool])
    .map((q, i) => ({ q, i, t: tier(q), seen: recent.has(questionKey(q)) ? 1 : 0 }))
    .sort((a, b) => a.t - b.t || a.seen - b.seen || a.i - b.i)
    .map((x) => x.q);
}

/** A short, stable fingerprint of a question's text, for the recent-questions memory. */
export function questionKey(q: { question: string }): string {
  // FNV-1a, 32 bit: plenty for telling a few thousand questions apart.
  let hash = 0x811c9dc5;
  for (const ch of normalizeTr(q.question)) {
    hash ^= ch.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

/** How many recent questions each game remembers on this device. */
export const RECENT_LIMIT = 400;

const recentKey = (game: string) => `kiraathane:recent:${game}`;

export function recentQuestions(store: KeyValueStore | null, game: string): Set<string> {
  if (!store) return new Set();
  const raw = readJson(store, recentKey(game));
  const list = isRecord(raw) && Array.isArray(raw.keys) ? raw.keys : [];
  return new Set(list.filter((k): k is string => typeof k === 'string'));
}

/** Remember the questions of a game that just started; the oldest fall off past the limit. */
export function rememberQuestions(store: KeyValueStore | null, game: string, keys: readonly string[], limit = RECENT_LIMIT): void {
  if (!store) return;
  const before = [...recentQuestions(store, game)].filter((k) => !keys.includes(k));
  writeJson(store, recentKey(game), { keys: [...before, ...keys].slice(-limit) });
}

/** The browser's localStorage, or null where there is none (tests, private mode quirks). */
export function browserStore(): KeyValueStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
