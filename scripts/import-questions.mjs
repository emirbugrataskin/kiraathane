#!/usr/bin/env node
/**
 * Toplu soru ekleme: bir CSV dosyasındaki soruları Pasaparola ya da Tahmin Pokeri bankasına ekler.
 *
 *   npm run content:import -- pasaparola yeni-sorular.csv
 *   npm run content:import -- tahmin-pokeri yeni-sorular.csv
 *
 * CSV, Google E-Tablolar'dan "Dosya → İndir → .csv" ile alınabilir. İlk satır başlıktır;
 * sütunlar docs/CONTENT.md'de "Toplu ekleme" bölümünde. Metni aynı olan sorular (büyük/küçük
 * harf ve Türkçe karakter farkı sayılmaz) atlanır. Ardından `npm run content:check` çalıştır:
 * asıl denetim odur.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CATEGORIES = {
  tech: 'tech', teknoloji: 'tech', yazilim: 'tech',
  general: 'general', genel: 'general', 'genel kultur': 'general',
  turkiye: 'turkiye',
  bilim: 'bilim', doga: 'bilim', 'bilim ve doga': 'bilim',
  spor: 'spor',
  sanat: 'sanat', sinema: 'sanat', edebiyat: 'sanat', muzik: 'sanat',
};
const LEVELS = { 1: 1, 2: 2, 3: 3, kolay: 1, orta: 2, zor: 3 };

/** Lower-case, Turkish letters folded, spaces squeezed: for matching labels and duplicates. */
export function fold(text) {
  return String(text)
    .replace(/I/g, 'ı')
    .replace(/İ/g, 'i')
    .toLocaleLowerCase('tr')
    .replace(/[ıîï]/g, 'i')
    .replace(/[ğ]/g, 'g')
    .replace(/[üû]/g, 'u')
    .replace(/[ş]/g, 's')
    .replace(/[öô]/g, 'o')
    .replace(/[ç]/g, 'c')
    .replace(/[âà]/g, 'a')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** RFC 4180 CSV: commas or semicolons (Excel in Turkish uses ;), quotes, newlines inside quotes. */
export function parseCsv(text) {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const sep = (firstLine.match(/;/g) ?? []).length > (firstLine.match(/,/g) ?? []).length ? ';' : ',';
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') (cell += '"'), i++;
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) row.push(cell), (cell = '');
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell), rows.push(row), (row = []), (cell = '');
    } else cell += ch;
  }
  if (cell !== '' || row.length > 0) row.push(cell), rows.push(row);
  const nonEmpty = rows.filter((r) => r.some((c) => c.trim() !== ''));
  const [header = [], ...body] = nonEmpty;
  const keys = header.map(fold);
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

const pick = (row, ...names) => names.map((n) => row[n]).find((v) => v !== undefined && v !== '') ?? '';

function common(row, line) {
  const category = CATEGORIES[fold(pick(row, 'kategori', 'category'))];
  const difficulty = LEVELS[fold(pick(row, 'zorluk', 'difficulty'))];
  if (!category) throw new Error(`${line}. satır: kategori anlaşılmadı ("${pick(row, 'kategori')}")`);
  if (!difficulty) throw new Error(`${line}. satır: zorluk 1/2/3 ya da kolay/orta/zor olmalı`);
  return { category, difficulty };
}

export function toPasaparola(row, line) {
  const letter = pick(row, 'harf', 'letter').toLocaleUpperCase('tr');
  const rule = fold(pick(row, 'kural', 'mode') || 'baslar');
  const mode = rule.startsWith('ic') || rule === 'contains' ? 'contains' : 'starts';
  const question = pick(row, 'ipucu', 'soru', 'question');
  const answers = pick(row, 'cevaplar', 'cevap', 'answers')
    .split('|')
    .map((a) => a.trim())
    .filter(Boolean);
  if (!letter || !question || answers.length === 0) throw new Error(`${line}. satır: harf, ipucu ve cevaplar dolu olmalı`);
  return { letter, mode, ...common(row, line), question, answers };
}

export function toTahmin(row, line) {
  const question = pick(row, 'soru', 'question');
  const raw = pick(row, 'cevap', 'answer').replace(/\s/g, '');
  // "1.355" ve "1355" bin üç yüz elli beştir; "27,8" ve "27.8" yirmi yedi virgül sekiz.
  const answer = Number(/^\d{1,3}(\.\d{3})+$/.test(raw) ? raw.replace(/\./g, '') : raw.replace(',', '.'));
  const unit = pick(row, 'birim', 'unit');
  const source = pick(row, 'kaynak', 'source');
  if (!question || !Number.isFinite(answer) || answer <= 0 || !unit || !source) {
    throw new Error(`${line}. satır: soru, sıfırdan büyük cevap, birim ve kaynak dolu olmalı`);
  }
  return { question, answer, unit, source, ...common(row, line) };
}

const PASA_KEYS = ['letter', 'mode', 'category', 'difficulty', 'question', 'answers'];

/** The banks' own layouts: one Pasaparola question per line, Tahmin Pokeri as indented JSON. */
export function format(game, bank) {
  if (game === 'tahmin-pokeri') return `${JSON.stringify(bank, null, 2)}\n`;
  const value = (v) => (Array.isArray(v) ? `[${v.map((x) => JSON.stringify(x)).join(', ')}]` : JSON.stringify(v));
  const lines = bank.questions.map((q) => `    { ${PASA_KEYS.map((k) => `"${k}": ${value(q[k])}`).join(', ')} }`);
  return `{\n  "version": ${bank.version ?? 1},\n  "questions": [\n${lines.join(',\n')}\n  ]\n}\n`;
}

function main() {
  const [game, csvPath] = process.argv.slice(2);
  if ((game !== 'pasaparola' && game !== 'tahmin-pokeri') || !csvPath) {
    console.error('Kullanım: npm run content:import -- <pasaparola|tahmin-pokeri> <dosya.csv>');
    process.exit(1);
  }
  const bankPath = fileURLToPath(new URL(`../public/content/${game}.json`, import.meta.url));
  const bank = JSON.parse(readFileSync(bankPath, 'utf8'));
  const convert = game === 'pasaparola' ? toPasaparola : toTahmin;
  const rows = parseCsv(readFileSync(csvPath, 'utf8'));
  const seen = new Set(bank.questions.map((q) => fold(q.question)));
  let added = 0;
  let skipped = 0;
  rows.forEach((row, i) => {
    const q = convert(row, i + 2);
    if (seen.has(fold(q.question))) return void skipped++;
    seen.add(fold(q.question));
    bank.questions.push(q);
    added++;
  });
  writeFileSync(bankPath, format(game, bank));
  console.log(`${game}: ${added} soru eklendi, ${skipped} tanesi zaten vardı. Şimdi: npm run content:check`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
