import { describe, expect, it } from 'vitest';
import raw from '../../public/content/memes/index.json';
import { memeTemplateProblems, parseMemeContent } from '../games/meme-quiplash/content';

/**
 * Checks `public/content/memes/`. Run with `npm run content:check` after adding a template:
 * a failing line names the entry and says what is wrong with it.
 */
const items: unknown[] = raw.memes;
const DIR = '../../public/content/memes/';
const files = Object.keys(import.meta.glob('../../public/content/memes/*.{svg,webp,png,jpg,jpeg}')).map((path) => path.slice(DIR.length));
const svgs = import.meta.glob<string>('../../public/content/memes/*.svg', { query: '?raw', import: 'default', eager: true });

describe('content: memes/index.json', () => {
  it('has only well-formed entries', () => {
    const problems = items.flatMap((item, i) => memeTemplateProblems(item).map((p) => `${i + 1}. şablon (${JSON.stringify(item).slice(0, 70)}…): ${p}`));
    expect(problems).toEqual([]);
  });

  it('has enough templates for a long game without repeats', () => {
    expect(parseMemeContent(raw).length).toBeGreaterThanOrEqual(10);
  });

  it('lists every picture in the folder, and only those', () => {
    const listed = parseMemeContent(raw).map((t) => t.file);
    expect(listed.filter((file) => !files.includes(file)).map((file) => `${file}: dosya yok`)).toEqual([]);
    expect(files.filter((file) => !listed.includes(file)).map((file) => `${file}: index.json içinde yok`)).toEqual([]);
  });

  it('has SVGs that can be drawn on a canvas and carry no text or outside references', () => {
    const problems: string[] = [];
    for (const [path, svg] of Object.entries(svgs)) {
      const file = path.slice(DIR.length);
      const root = /<svg\b[^>]*>/.exec(svg)?.[0] ?? '';
      if (!/\swidth="\d+"/.test(root) || !/\sheight="\d+"/.test(root)) problems.push(`${file}: <svg> etiketinde sayısal width ve height olmalı (canvas için)`);
      if (/<text\b/.test(svg)) problems.push(`${file}: görselin içinde yazı olmamalı`);
      if (/<script\b|<foreignObject\b|<image\b|\shref=|url\(\s*['"]?https?:/i.test(svg)) problems.push(`${file}: script, gömülü görsel ya da dış bağlantı içermemeli`);
      if (svg.length > 200_000) problems.push(`${file}: 200 KB'tan büyük`);
    }
    expect(Object.keys(svgs).length).toBeGreaterThan(0);
    expect(problems).toEqual([]);
  });
});
