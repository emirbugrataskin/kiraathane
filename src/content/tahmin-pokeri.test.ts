import { describe, expect, it } from 'vitest';
import raw from '../../public/content/tahmin-pokeri.json';
import { parseTahminContent, tahminQuestionProblems } from '../games/tahmin-pokeri/content';
import { QUESTION_CATEGORIES } from '../games/shared/questionBank';
import { normalizeTr } from '../lib/text';

/**
 * Checks `public/content/tahmin-pokeri.json`. Run with `npm run content:check` after adding
 * questions: a failing line names the question and says what is wrong with it.
 */
const items: unknown[] = raw.questions;

describe('content: tahmin-pokeri.json', () => {
  it('has only well-formed questions', () => {
    const problems = items.flatMap((item, i) => tahminQuestionProblems(item).map((p) => `${i + 1}. soru (${JSON.stringify(item).slice(0, 70)}…): ${p}`));
    expect(problems).toEqual([]);
  });

  it('has at least 250 questions, with every category and difficulty represented', () => {
    const questions = parseTahminContent(raw);
    expect(questions.length).toBeGreaterThanOrEqual(250);
    for (const category of QUESTION_CATEGORIES) {
      expect(questions.filter((q) => q.category === category).length, category).toBeGreaterThanOrEqual(20);
    }
    for (const level of [1, 2, 3] as const) {
      expect(questions.filter((q) => q.difficulty === level).length, `zorluk ${level}`).toBeGreaterThanOrEqual(40);
    }
  });

  it('asks nothing twice', () => {
    const questions = parseTahminContent(raw);
    const seen = new Set<string>();
    const repeats: string[] = [];
    for (const [i, q] of questions.entries()) {
      const key = normalizeTr(q.question);
      if (seen.has(key)) repeats.push(`${i + 1}. soru tekrar: ${q.question}`);
      seen.add(key);
    }
    expect(repeats).toEqual([]);
  });

  it('never gives the answer away in the question', () => {
    const questions = parseTahminContent(raw);
    const leaks = questions.filter((q) => q.answer >= 1000 && q.question.replace(/[.\s]/g, '').includes(String(q.answer)));
    expect(leaks.map((q) => q.question)).toEqual([]);
  });
});
