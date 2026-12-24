import { isRecord, readJson, writeJson } from '../../lib/storage';
import { CHORES, CUPS, WORD_MAX, madeUpResult, type ChoreResult } from './chores';
import type { NightChore } from './logic';

/**
 * Last night's result, on this tab only (players are tabs, see `useIdentity`). It is kept so that
 * the morning card says the same thing after a refresh.
 */
const KEY = 'kiraathane:vk-ugras';

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

function parseResult(raw: unknown): ChoreResult | null {
  if (!isRecord(raw)) return null;
  switch (raw.id) {
    case 'koyun':
      return isCount(raw.sheep) && isCount(raw.counted) ? { id: raw.id, sheep: raw.sheep, counted: raw.counted } : null;
    case 'cezve':
      return isCount(raw.brewed) && isCount(raw.foamy) ? { id: raw.id, brewed: raw.brewed, foamy: raw.foamy } : null;
    case 'istaka':
      return isCount(raw.tenths) ? { id: raw.id, tenths: raw.tenths } : null;
    case 'fal': {
      if (!Array.isArray(raw.words)) return null;
      const words = raw.words.filter((w): w is string => typeof w === 'string' && w !== '').slice(0, CUPS);
      return words.length > 0 ? { id: raw.id, words: words.map((w) => w.slice(0, WORD_MAX)) } : null;
    }
    case 'ikram':
      return isCount(raw.moves) ? { id: raw.id, moves: raw.moves } : null;
    default:
      return null;
  }
}

export function rememberChore(night: NightChore, result: ChoreResult): void {
  if (result.id === night.id) writeJson(sessionStorage, KEY, { at: night.at, result });
}

/** What this phone did that night; made up (once, and kept) if it did not play. */
export function recallChore(night: NightChore): ChoreResult {
  const saved = readJson(sessionStorage, KEY);
  if (isRecord(saved) && saved.at === night.at) {
    const result = parseResult(saved.result);
    if (result?.id === night.id) return result;
  }
  const made = madeUpResult(CHORES.includes(night.id) ? night.id : CHORES[0]);
  rememberChore({ ...night, id: made.id }, made);
  return made;
}
