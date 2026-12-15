import { isRecord } from '../../lib/storage';
import { isDifficulty, isQuestionCategory, QUESTION_CATEGORIES, type Difficulty, type QuestionCategory } from '../shared/questionBank';

/** One entry of `public/content/tahmin-pokeri.json`. See docs/CONTENT.md. */
export interface TahminQuestion {
  question: string;
  /** The true value, in `unit`. Must be positive: distances are measured on a log scale. */
  answer: number;
  /** What the number counts, shown after it: "km", "yıl", "milyon satır"… */
  unit: string;
  /** Where the number comes from (name and, ideally, a link). */
  source: string;
  category: QuestionCategory;
  /** 1 kolay (çoğu kişi yakın tahmin eder), 2 orta, 3 zor (tahminler çok dağılır). */
  difficulty: Difficulty;
}

/** The largest number a player may type; also the largest answer the content may hold. */
export const MAX_VALUE = 1e15;

/** Problems with one question, in Turkish, for content authors. Empty when it is fine. */
export function tahminQuestionProblems(raw: unknown): string[] {
  if (!isRecord(raw)) return ['soru bir nesne olmalı'];
  const problems: string[] = [];
  const { question, answer, unit, source, category, difficulty } = raw;
  if (typeof question !== 'string' || question.trim().length < 10) problems.push('"question" en az 10 karakterlik bir metin olmalı');
  if (typeof answer !== 'number' || !Number.isFinite(answer) || answer <= 0 || answer > MAX_VALUE) {
    problems.push('"answer" sıfırdan büyük bir sayı olmalı (tırnaksız; ondalık için nokta: 27.8)');
  }
  if (typeof unit !== 'string' || unit.trim() === '' || unit.length > 24) problems.push('"unit" kısa bir birim olmalı ("km", "yıl", "milyon satır")');
  if (typeof source !== 'string' || source.trim().length < 4) problems.push('"source" boş olamaz: sayının kaynağını yaz');
  if (!isQuestionCategory(category)) problems.push(`"category" şunlardan biri olmalı: ${QUESTION_CATEGORIES.join(', ')}`);
  if (!isDifficulty(difficulty)) problems.push('"difficulty" 1 (kolay), 2 (orta) ya da 3 (zor) olmalı');
  return problems;
}

/** Parse the content file; throws with a readable message when the file is unusable. */
export function parseTahminContent(raw: unknown): TahminQuestion[] {
  if (!isRecord(raw) || !Array.isArray(raw.questions)) throw new Error('tahmin-pokeri.json: "questions" listesi yok');
  const questions: TahminQuestion[] = [];
  for (const [index, item] of raw.questions.entries()) {
    const problems = tahminQuestionProblems(item);
    if (problems.length > 0) throw new Error(`tahmin-pokeri.json, ${index + 1}. soru: ${problems.join('; ')}`);
    const q = item as TahminQuestion;
    questions.push({ question: q.question.trim(), answer: q.answer, unit: q.unit.trim(), source: q.source.trim(), category: q.category, difficulty: q.difficulty });
  }
  if (questions.length === 0) throw new Error('tahmin-pokeri.json: hiç soru yok');
  return questions;
}
