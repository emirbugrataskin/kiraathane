import { isRecord } from '../../lib/storage';
import { normalizeTr } from '../../lib/text';

/** One entry of `public/content/fibbage.json`. See docs/CONTENT.md. */
export interface FibbageQuestion {
  /** A true fact with the answer blanked out as `___`. */
  prompt: string;
  /** What belongs in the blank. */
  answer: string;
  /** Ready-made lies: they fill the list when few people play or someone wrote nothing. */
  alternatives: string[];
  category: 'tech' | 'general' | 'turkiye';
}

export const BLANK = '___';
export const MAX_ANSWER_LENGTH = 40;

/** Problems with one question, in Turkish, for content authors. Empty when it is fine. */
export function fibbageQuestionProblems(raw: unknown): string[] {
  if (!isRecord(raw)) return ['soru bir nesne olmalı'];
  const problems: string[] = [];
  const { prompt, answer, alternatives, category } = raw;

  if (typeof prompt !== 'string' || prompt.trim().length < 20) {
    problems.push('"prompt" en az 20 karakterlik bir cümle olmalı');
  } else if (prompt.split(BLANK).length !== 2 || /_{4,}/.test(prompt)) {
    problems.push('"prompt" içinde boşluk tam bir kez ve üç alt çizgiyle ("___") yazılmalı');
  }

  const answerOk = typeof answer === 'string' && normalizeTr(answer) !== '' && answer.trim().length <= MAX_ANSWER_LENGTH;
  if (!answerOk) problems.push(`"answer" boş olamaz ve en fazla ${MAX_ANSWER_LENGTH} karakter olmalı`);

  if (!Array.isArray(alternatives) || alternatives.length < 3 || alternatives.length > 6) {
    problems.push('"alternatives" 3 ile 6 arasında hazır yalan içermeli');
  } else {
    const seen = new Set<string>(answerOk ? [normalizeTr(answer)] : []);
    for (const alt of alternatives as unknown[]) {
      if (typeof alt !== 'string' || normalizeTr(alt) === '' || alt.trim().length > MAX_ANSWER_LENGTH) {
        problems.push(`"alternatives" içindeki her yalan 1-${MAX_ANSWER_LENGTH} karakterlik bir metin olmalı`);
        break;
      }
      const key = normalizeTr(alt);
      if (seen.has(key)) {
        problems.push(`"alternatives" içindeki "${alt}" ya doğru cevapla ya da başka bir yalanla aynı`);
        break;
      }
      seen.add(key);
    }
  }

  if (category !== 'tech' && category !== 'general' && category !== 'turkiye') problems.push('"category" "tech", "general" ya da "turkiye" olmalı');
  return problems;
}

/** Parse the content file; throws with a readable message when the file is unusable. */
export function parseFibbageContent(raw: unknown): FibbageQuestion[] {
  if (!isRecord(raw) || !Array.isArray(raw.questions)) throw new Error('fibbage.json: "questions" listesi yok');
  const questions: FibbageQuestion[] = [];
  for (const [index, item] of raw.questions.entries()) {
    const problems = fibbageQuestionProblems(item);
    if (problems.length > 0) throw new Error(`fibbage.json, ${index + 1}. soru: ${problems.join('; ')}`);
    const q = item as FibbageQuestion;
    questions.push({ prompt: q.prompt.trim(), answer: q.answer.trim(), alternatives: q.alternatives.map((a) => a.trim()), category: q.category });
  }
  if (questions.length === 0) throw new Error('fibbage.json: hiç soru yok');
  return questions;
}
