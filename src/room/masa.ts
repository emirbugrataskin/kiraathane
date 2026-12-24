import { cleanLine } from '../lib/text';
import { isRecord } from '../lib/storage';
import type { PlayerId } from '../net/protocol';
import { IKRAM_IDS, type IkramId } from '../rewards/catalog';

/**
 * A "masa" is a table for a sit-down game (dama, tavla…) instead of the party games: a fixed set
 * of chairs, people watching from the next table, a chat, and a rematch at the end. It is part of
 * the host's state like everything else; a party table simply has none.
 */
export interface MasaState {
  /** Two to four chairs; null is an empty one. */
  seats: (PlayerId | null)[];
  /** Shown in the Salon to everybody, or only reachable by its link. */
  listed: boolean;
  /** "Çayına": the loser treats the winner to a tea. */
  stake: boolean;
  /** Seated players who asked for a rematch after the last game. */
  again: PlayerId[];
  /** Watchers waiting for a chair, first come first served. */
  queue: PlayerId[];
  chat: ChatLine[];
  /** The host closed the table for good. */
  closed?: boolean;
}

export type ChatLine =
  | { n: number; t: 'soz'; by: PlayerId; name: string; text: string }
  | { n: number; t: 'ikram'; by: PlayerId; name: string; to: string; item: IkramId }
  /** Something the table itself says: who sat down, who left. */
  | { n: number; t: 'olay'; text: string };

export const MAX_WATCHERS = 10;
export const CHAT_LENGTH = 120;
/** How many lines travel in the table's public state. */
export const CHAT_SIZE = 20;
export const CHAT_COOLDOWN_MS = 800;
export const WATCHER_COOLDOWN_MS = 4_000;
/** A chair is kept this long for a player whose connection dropped. */
export const SEAT_HOLD_MS = 120_000;
/** Snapshots at a masa repeat less often than at a party table: turns are slow, messages cost. */
export const MASA_HEARTBEAT_MS = 15_000;

/** Ready-made lines: one tap at the table, and the only thing a watcher can say. */
export const OYUNCU_LAFLARI = ['Eline sağlık', 'Göz göre göre!', 'Çayın soğudu', 'Acele etme, demli düşün', 'Bir el daha?'] as const;
export const SEYIRCI_LAFLARI = ['Vay be', 'Ustasın', 'Orası olmaz!', 'Çayımı aldım geldim', 'Helal olsun'] as const;

/** What people at a masa can ask of the host's browser, besides playing. */
export type MasaAction =
  /** Take the first free chair. */
  | { k: 'otur' }
  /** Leave the chair; during a game that is giving up. */
  | { k: 'kalk' }
  | { k: 'rovans' }
  | { k: 'sira'; on: boolean }
  | { k: 'sohbet'; text: string }
  | { k: 'laf'; i: number };

export function parseMasaAction(raw: Record<string, unknown>): MasaAction | null {
  switch (raw.k) {
    case 'otur':
    case 'kalk':
    case 'rovans':
      return { k: raw.k };
    case 'sira':
      return typeof raw.on === 'boolean' ? { k: 'sira', on: raw.on } : null;
    case 'sohbet': {
      const text = typeof raw.text === 'string' ? cleanLine(raw.text.slice(0, CHAT_LENGTH * 4), CHAT_LENGTH) : '';
      return text === '' ? null : { k: 'sohbet', text };
    }
    case 'laf':
      return Number.isInteger(raw.i) && (raw.i as number) >= 0 && (raw.i as number) < 20 ? { k: 'laf', i: raw.i as number } : null;
    default:
      return null;
  }
}

export function newMasa(host: PlayerId, seats: number, options: { listed: boolean; stake: boolean }): MasaState {
  return { seats: [host, ...Array<null>(Math.max(1, seats - 1)).fill(null)], listed: options.listed, stake: options.stake, again: [], queue: [], chat: [] };
}

/** The members of a line as the ledger takes them, without its number. */
type NewLine<T = ChatLine> = T extends unknown ? Omit<T, 'n'> : never;

export function addLine(masa: MasaState, line: NewLine): void {
  const n = (masa.chat.at(-1)?.n ?? 0) + 1;
  masa.chat = [...masa.chat, { ...line, n } as ChatLine].slice(-CHAT_SIZE);
}

export const isSeated = (masa: MasaState, id: PlayerId): boolean => masa.seats.includes(id);
export const hasFreeSeat = (masa: MasaState): boolean => masa.seats.includes(null);

/** Structural check of the public copy, so a broken snapshot cannot crash the screen. */
export function isMasaState(raw: unknown): raw is MasaState {
  if (!isRecord(raw)) return false;
  const ids = (v: unknown, orNull = false) => Array.isArray(v) && v.every((x) => typeof x === 'string' || (orNull && x === null));
  if (!ids(raw.seats, true) || !ids(raw.again) || !ids(raw.queue) || !Array.isArray(raw.chat)) return false;
  return raw.chat.every((l: unknown) => {
    if (!isRecord(l) || typeof l.n !== 'number') return false;
    if (l.t === 'olay') return typeof l.text === 'string';
    if (typeof l.by !== 'string' || typeof l.name !== 'string') return false;
    return l.t === 'soz' ? typeof l.text === 'string' : l.t === 'ikram' && typeof l.to === 'string' && IKRAM_IDS.includes(l.item as IkramId);
  });
}
