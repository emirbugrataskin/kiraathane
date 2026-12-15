import { isRecord } from '../../lib/storage';
import { normalizeTr, upperTr } from '../../lib/text';
import { isDifficulty, isQuestionCategory, QUESTION_CATEGORIES, type Difficulty, type QuestionCategory } from '../shared/questionBank';

/** One entry of `public/content/pasaparola.json`. See docs/CONTENT.md. */
export interface PasaQuestion {
  /** A single uppercase Turkish letter. */
  letter: string;
  /** `starts`: the answer begins with the letter. `contains`: the letter appears somewhere in it. */
  mode: 'starts' | 'contains';
  category: QuestionCategory;
  /** 1 kolay, 2 orta, 3 zor. */
  difficulty: Difficulty;
  /** The clue shown to everyone. */
  question: string;
  /** Accepted answers; the first one is the canonical answer shown at the reveal. */
  answers: string[];
}

export const TURKISH_ALPHABET = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ';

/** Letters outside the Turkish alphabet that tech terms still use. */
const EXTRA_LETTERS = 'QWX';

/** Position of a letter for sorting a round from A to Z. */
export function letterOrder(letter: string): number {
  const index = (TURKISH_ALPHABET + EXTRA_LETTERS).indexOf(letter);
  return index === -1 ? 99 : index;
}

/** Does `answer` obey the letter rule of the question? Compared with Turkish upper-casing. */
export function obeysLetterRule(q: Pick<PasaQuestion, 'letter' | 'mode'>, answer: string): boolean {
  const upper = upperTr(answer.trim());
  return q.mode === 'starts' ? upper.startsWith(q.letter) : upper.includes(q.letter);
}

/** Problems with one question, in Turkish, for content authors. Empty when it is fine. */
export function pasaQuestionProblems(raw: unknown): string[] {
  if (!isRecord(raw)) return ['soru bir nesne olmalı'];
  const problems: string[] = [];
  const { letter, mode, category, difficulty, question, answers } = raw;

  if (typeof letter !== 'string' || [...letter].length !== 1 || !(TURKISH_ALPHABET + EXTRA_LETTERS).includes(letter)) {
    problems.push('"letter" tek bir büyük harf olmalı');
  }
  if (mode !== 'starts' && mode !== 'contains') problems.push('"mode" "starts" ya da "contains" olmalı');
  if (!isQuestionCategory(category)) problems.push(`"category" şunlardan biri olmalı: ${QUESTION_CATEGORIES.join(', ')}`);
  if (!isDifficulty(difficulty)) problems.push('"difficulty" 1 (kolay), 2 (orta) ya da 3 (zor) olmalı');
  if (typeof question !== 'string' || question.trim().length < 8) problems.push('"question" en az 8 karakterlik bir metin olmalı');
  if (!Array.isArray(answers) || answers.length === 0 || !answers.every((a) => typeof a === 'string' && normalizeTr(a) !== '')) {
    problems.push('"answers" en az bir cevap içeren bir metin listesi olmalı');
    return problems;
  }
  if (problems.length > 0) return problems;

  const q = raw as unknown as PasaQuestion;
  const canonical = q.answers[0] ?? '';
  if (!obeysLetterRule(q, canonical)) {
    problems.push(q.mode === 'starts' ? `ilk cevap "${canonical}" ${q.letter} harfiyle başlamıyor` : `ilk cevap "${canonical}" içinde ${q.letter} harfi yok`);
  }
  const seen = new Set<string>();
  for (const answer of q.answers) {
    const key = normalizeTr(answer);
    if (seen.has(key)) problems.push(`"${answer}" cevabı iki kez yazılmış (büyük/küçük harf ve Türkçe karakter farkı sayılmaz)`);
    seen.add(key);
  }
  if (q.answers.some((a) => normalizeTr(q.question).includes(normalizeTr(a)) && normalizeTr(a).length >= 4)) {
    problems.push('soru metni cevabı içeriyor');
  }
  return problems;
}

/** Parse the content file; throws with a readable message when the file is unusable. */
export function parsePasaContent(raw: unknown): PasaQuestion[] {
  if (!isRecord(raw) || !Array.isArray(raw.questions)) throw new Error('pasaparola.json: "questions" listesi yok');
  const questions: PasaQuestion[] = [];
  for (const [index, item] of raw.questions.entries()) {
    const problems = pasaQuestionProblems(item);
    if (problems.length > 0) throw new Error(`pasaparola.json, ${index + 1}. soru: ${problems.join('; ')}`);
    const q = item as PasaQuestion;
    questions.push({ letter: q.letter, mode: q.mode, category: q.category, difficulty: q.difficulty, question: q.question.trim(), answers: q.answers.map((a) => a.trim()) });
  }
  if (questions.length === 0) throw new Error('pasaparola.json: hiç soru yok');
  return questions;
}
