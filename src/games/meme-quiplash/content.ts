import { isRecord } from '../../lib/storage';

/** One entry of `public/content/memes/index.json`. See docs/CONTENT.md. */
export interface MemeTemplate {
  /** File name inside `public/content/memes/`. */
  file: string;
  /** What is in the picture, for screen readers. */
  alt: string;
}

export const MEME_CONTENT_PATH = 'memes/index.json';

/** Problems with one template entry, in Turkish, for content authors. Empty when it is fine. */
export function memeTemplateProblems(raw: unknown): string[] {
  if (!isRecord(raw)) return ['şablon bir nesne olmalı'];
  const problems: string[] = [];
  const { file, alt } = raw;
  if (typeof file !== 'string' || !/^[a-z0-9][a-z0-9-]*\.(svg|webp|png|jpg|jpeg)$/.test(file)) {
    problems.push('"file" küçük harf, rakam ve tireyle yazılmış bir dosya adı olmalı (svg, webp, png ya da jpg)');
  }
  if (typeof alt !== 'string' || alt.trim().length < 10 || alt.trim().length > 120) {
    problems.push('"alt" görselde ne olduğunu anlatan 10-120 karakterlik bir cümle olmalı');
  }
  return problems;
}

/** Parse the template list; throws with a readable message when the file is unusable. */
export function parseMemeContent(raw: unknown): MemeTemplate[] {
  if (!isRecord(raw) || !Array.isArray(raw.memes)) throw new Error('memes/index.json: "memes" listesi yok');
  const templates: MemeTemplate[] = [];
  const seen = new Set<string>();
  for (const [index, item] of raw.memes.entries()) {
    const problems = memeTemplateProblems(item);
    if (problems.length > 0) throw new Error(`memes/index.json, ${index + 1}. şablon: ${problems.join('; ')}`);
    const t = item as MemeTemplate;
    if (seen.has(t.file)) throw new Error(`memes/index.json, ${index + 1}. şablon: "${t.file}" iki kez yazılmış`);
    seen.add(t.file);
    templates.push({ file: t.file, alt: t.alt.trim() });
  }
  if (templates.length === 0) throw new Error('memes/index.json: hiç şablon yok');
  return templates;
}
