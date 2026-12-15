import { describe, expect, it } from 'vitest';
import raw from '../../public/content/pasaparola.json';
import { parsePasaContent, pasaQuestionProblems } from '../games/pasaparola/content';
import { QUESTION_CATEGORIES } from '../games/shared/questionBank';
import { normalizeTr } from '../lib/text';

/**
 * Checks `public/content/pasaparola.json`. Run with `npm run content:check` after adding
 * questions: a failing line names the question and says what is wrong with it.
 */
const items: unknown[] = raw.questions;
const ALPHABET = Array.from('ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ');

describe('content: pasaparola.json', () => {
  it('has only well-formed questions', () => {
    const problems = items.flatMap((item, i) => pasaQuestionProblems(item).map((p) => `${i + 1}. soru (${JSON.stringify(item).slice(0, 70)}…): ${p}`));
    expect(problems).toEqual([]);
  });

  it('has at least 500 questions, every category well stocked', () => {
    const questions = parsePasaContent(raw);
    expect(questions.length).toBeGreaterThanOrEqual(500);
    for (const category of QUESTION_CATEGORIES) {
      expect(questions.filter((q) => q.category === category).length, category).toBeGreaterThanOrEqual(30);
    }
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

  it('has five tech and five other questions for every letter, starting with the letter wherever Turkish allows', () => {
    const questions = parsePasaContent(raw);
    const groups = { tech: questions.filter((q) => q.category === 'tech'), diğer: questions.filter((q) => q.category !== 'tech') };
    for (const [group, mine] of Object.entries(groups)) {
      for (const letter of ALPHABET) {
        const ofLetter = mine.filter((q) => q.letter === letter);
        // No Turkish word starts with Ğ, so it is the one letter asked as "contains".
        if (letter === 'Ğ') expect(ofLetter.length, `${group}: içinde Ğ geçen`).toBeGreaterThanOrEqual(5);
        else expect(ofLetter.filter((q) => q.mode === 'starts').length, `${group}: ${letter} ile başlayan`).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it('has at least four medium or hard questions for every letter', () => {
    const questions = parsePasaContent(raw);
    for (const letter of ALPHABET) {
      expect(questions.filter((q) => q.letter === letter && q.difficulty >= 2).length, letter).toBeGreaterThanOrEqual(4);
    }
  });
});
