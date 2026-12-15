import { describe, expect, it } from 'vitest';
import raw from '../../public/content/isim-sehir.json';
import { CATEGORIES, firstLetter, parseLexicon, PLAYABLE_LETTERS, wordProblems } from '../games/isim-sehir/content';
import { normalizeTr } from '../lib/text';

/**
 * Checks `public/content/isim-sehir.json`, the words the system accepts without a vote.
 * Run with `npm run content:check` after adding words.
 */
const lists = raw.categories as Record<string, unknown[]>;

describe('content: isim-sehir.json', () => {
  it('has only well-formed words', () => {
    const problems = CATEGORIES.flatMap((c) => (lists[c] ?? []).flatMap((w, i) => wordProblems(w).map((p) => `${c} ${i + 1}: ${p}`)));
    expect(problems).toEqual([]);
    expect(() => parseLexicon(raw)).not.toThrow();
  });

  // "Ibis" and "İbis" may both be listed: one for an I round, one for an İ round.
  it('lists nothing twice in a column', () => {
    const repeats = CATEGORIES.flatMap((c) => {
      const seen = new Set<string>();
      return (lists[c] as string[]).flatMap((w) => {
        const key = `${firstLetter(w)}:${normalizeTr(w)}`;
        const again = seen.has(key);
        seen.add(key);
        return again ? [`${c}: ${w}`] : [];
      });
    });
    expect(repeats).toEqual([]);
  });

  it('knows a few words for every playable letter in every column', () => {
    const thin = CATEGORIES.flatMap((c) =>
      Array.from(PLAYABLE_LETTERS).flatMap((letter) => {
        const n = (lists[c] as string[]).filter((w) => firstLetter(w) === letter).length;
        return n >= 2 ? [] : [`${c} ${letter}: ${n}`];
      }),
    );
    expect(thin).toEqual([]);
  });
});
