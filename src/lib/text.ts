/**
 * Turkish-aware text normalization for comparing typed answers.
 *
 * "İstanbul", "istanbul", "Istanbul" and "ISTANBUL" all normalize to "istanbul":
 * lowercase with the Turkish locale, then fold the Turkish-specific letters to their
 * ASCII look-alikes and drop whitespace and punctuation.
 */
const FOLD: Record<string, string> = {
  ı: 'i',
  ş: 's',
  ğ: 'g',
  ü: 'u',
  ö: 'o',
  ç: 'c',
  â: 'a',
  î: 'i',
  û: 'u',
};

export function normalizeTr(input: string): string {
  const lowered = input.normalize('NFC').toLocaleLowerCase('tr');
  let out = '';
  for (const ch of lowered) {
    const folded = FOLD[ch] ?? ch;
    // Strip any remaining combining marks (e.g. "é" → "e"), then keep letters and digits only.
    const base = folded.normalize('NFD').replace(/\p{M}/gu, '');
    if (/^[\p{L}\p{N}]+$/u.test(base)) out += base;
  }
  return out;
}

/** True when `guess` equals any of the accepted answers after normalization. */
export function matchesAnswer(guess: string, accepted: readonly string[]): boolean {
  const g = normalizeTr(guess);
  if (g === '') return false;
  return accepted.some((a) => normalizeTr(a) === g);
}

/** Uppercase with Turkish rules ("i" → "İ", "ı" → "I"). */
export function upperTr(input: string): string {
  return input.toLocaleUpperCase('tr');
}

/** Trim and collapse inner whitespace; cut to `max` characters. */
export function cleanLine(input: string, max: number): string {
  return input.replace(/\s+/g, ' ').trim().slice(0, max);
}
