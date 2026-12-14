import { describe, expect, it } from 'vitest';
import raw from '../../public/content/pasaparola.json';
import { parsePasaContent, pasaQuestionProblems } from '../games/pasaparola/content';
import { normalizeTr } from '../lib/text';

/**
 * Checks `public/content/pasaparola.json`. Run with `npm run content:check` after adding
 * questions: a failing line names the question and says what is wrong with it.
 */
const items: unknown[] = raw.questions;

describe('content: pasaparola.json', () => {
  it('has only well-formed questions', () => {
    const problems = items.flatMap((item, i) => pasaQuestionProblems(item).map((p) => `${i + 1}. soru (${JSON.stringify(item).slice(0, 70)}…): ${p}`));
    expect(problems).toEqual([]);
  });

  it('has at least 300 questions, about half tech and half general', () => {
    const questions = parsePasaContent(raw);
    expect(questions.length).toBeGreaterThanOrEqual(300);
    const tech = questions.filter((q) => q.category === 'tech').length;
    const general = questions.length - tech;
    expect(Math.min(tech, general) / questions.length).toBeGreaterThanOrEqual(0.4);
  });

  it('asks nothing twice', () => {
    const questions = parsePasaContent(raw);
    const seen = new Map<string, number>();
    const repeats: string[] = [];
    for (const [i, q] of questions.entries()) {
      for (const key of [`soru:${normalizeTr(q.question)}`, `cevap:${q.letter}:${q.mode}:${normalizeTr(q.answers[0] ?? '')}`]) {
        const first = seen.get(key);
        if (first !== undefined) repeats.push(`${i + 1}. soru, ${first + 1}. soruyla aynı (${key})`);
        seen.set(key, i);
      }
    }
    expect(repeats).toEqual([]);
  });

  it('has five questions for every letter in every category, starting with the letter wherever Turkish allows', () => {
    const questions = parsePasaContent(raw);
    for (const category of ['tech', 'general'] as const) {
      const mine = questions.filter((q) => q.category === category);
      for (const letter of Array.from('ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ')) {
        const ofLetter = mine.filter((q) => q.letter === letter);
        // No Turkish word starts with Ğ, so it is the one letter asked as "contains".
        if (letter === 'Ğ') expect(ofLetter.length, `${category}: içinde Ğ geçen`).toBeGreaterThanOrEqual(5);
        else expect(ofLetter.filter((q) => q.mode === 'starts').length, `${category}: ${letter} ile başlayan`).toBeGreaterThanOrEqual(5);
      }
    }
  });
});
