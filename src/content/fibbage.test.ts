import { describe, expect, it } from 'vitest';
import raw from '../../public/content/fibbage.json';
import { fibbageQuestionProblems, parseFibbageContent } from '../games/fibbage/content';
import { isTheTruth } from '../games/fibbage/logic';
import { normalizeTr } from '../lib/text';

/**
 * Checks `public/content/fibbage.json`. Run with `npm run content:check` after adding
 * questions: a failing line names the question and says what is wrong with it.
 */
const items: unknown[] = raw.questions;

describe('content: fibbage.json', () => {
  it('has only well-formed questions', () => {
    const problems = items.flatMap((item, i) => fibbageQuestionProblems(item).map((p) => `${i + 1}. soru (${JSON.stringify(item).slice(0, 70)}…): ${p}`));
    expect(problems).toEqual([]);
  });

  it('has at least 100 questions, with every category represented', () => {
    const questions = parseFibbageContent(raw);
    expect(questions.length).toBeGreaterThanOrEqual(100);
    for (const category of ['tech', 'general', 'turkiye'] as const) {
      expect(questions.filter((q) => q.category === category).length, category).toBeGreaterThanOrEqual(20);
    }
  });

  it('asks nothing twice', () => {
    const questions = parseFibbageContent(raw);
    const seen = new Set<string>();
    const repeats: string[] = [];
    for (const [i, q] of questions.entries()) {
      const key = normalizeTr(q.prompt);
      if (seen.has(key)) repeats.push(`${i + 1}. soru tekrar: ${q.prompt}`);
      seen.add(key);
    }
    expect(repeats).toEqual([]);
  });

  it('never gives the answer away in the prompt', () => {
    const questions = parseFibbageContent(raw);
    const leaks = questions.filter((q) => normalizeTr(q.answer).length >= 4 && normalizeTr(q.prompt).includes(normalizeTr(q.answer)));
    expect(leaks.map((q) => q.prompt)).toEqual([]);
  });

  it('has no ready-made lie that the game would refuse as the truth', () => {
    const questions = parseFibbageContent(raw);
    const tooClose = questions.flatMap((q) => q.alternatives.filter((alt) => isTheTruth(alt, q.answer)).map((alt) => `${q.prompt}: "${alt}" ≈ "${q.answer}"`));
    expect(tooClose).toEqual([]);
  });
});
