import { isRecord } from '../lib/storage';
import type { PlayerId } from '../net/protocol';
import { IKRAM_IDS, type IkramId } from '../rewards/catalog';
import { isLafId, isSayi, takesNumber, type LafId } from './laflar';

/**
 * A "masa" is a table for a sit-down game (dama, tavla…) instead of the party games: a fixed set
 * of chairs, people watching from the next table, ready-made lines to say (see `laflar.ts`), and a rematch at the end. It is part of
 * the host's state like everything else; a party table simply has none.
 */
export interface MasaState {
  /** Two to four chairs; null is an empty one. An open table lists only those who sit there. */
  seats: (PlayerId | null)[];
  /** No fixed chairs: whoever comes sits down, up to this many, and nobody waits for it to fill. */
  acik?: number;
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
  | { n: number; t: 'soz'; by: PlayerId; name: string; laf: LafId; sayi?: number }
  | { n: number; t: 'ikram'; by: PlayerId; name: string; to: string; item: IkramId }
  /** Something the table itself says: who sat down, who left. */
  | { n: number; t: 'olay'; name: string; olay: MasaOlay };

const OLAYLAR = ['oturdu', 'kalkti', 'donmedi'] as const;
export type MasaOlay = (typeof OLAYLAR)[number];

export type Soz = Extract<ChatLine, { t: 'soz' }>;
export const isSoz = (line: ChatLine): line is Soz => line.t === 'soz';

export const MAX_WATCHERS = 10;
/** How many lines travel in the table's public state. */
export const CHAT_SIZE = 20;
export const CHAT_COOLDOWN_MS = 2_000;
export const WATCHER_COOLDOWN_MS = 4_000;
/** A chair is kept this long for a player whose connection dropped. */
export const SEAT_HOLD_MS = 120_000;
/** Snapshots at a masa repeat less often than at a party table: turns are slow, messages cost. */
export const MASA_HEARTBEAT_MS = 15_000;

/** With more people than this at a masa, snapshots are at least this far apart. */
export const CROWD = 8;
export const CROWD_FLUSH_MS = 400;

/** What people at a masa can ask of the host's browser, besides playing. */
export type MasaAction =
  /** Take the first free chair. */
  | { k: 'otur' }
  /** Leave the chair; during a game that is giving up. */
  | { k: 'kalk' }
  | { k: 'rovans' }
  | { k: 'sira'; on: boolean }
  | { k: 'laf'; id: LafId; sayi?: number };

export function parseMasaAction(raw: Record<string, unknown>): MasaAction | null {
  switch (raw.k) {
    case 'otur':
    case 'kalk':
    case 'rovans':
      return { k: raw.k };
    case 'sira':
      return typeof raw.on === 'boolean' ? { k: 'sira', on: raw.on } : null;
    case 'laf':
      if (!isLafId(raw.id)) return null;
      return takesNumber(raw.id) && isSayi(raw.sayi) ? { k: 'laf', id: raw.id, sayi: raw.sayi } : { k: 'laf', id: raw.id };
    default:
      return null;
  }
}

export function newMasa(host: PlayerId, seats: number, options: { listed: boolean; stake: boolean; acik?: boolean }): MasaState {
  if (options.acik) return { seats: [host], acik: seats, listed: options.listed, stake: false, again: [], queue: [], chat: [] };
  return { seats: [host, ...Array<null>(Math.max(1, seats - 1)).fill(null)], listed: options.listed, stake: options.stake, again: [], queue: [], chat: [] };
}

/** The members of a line as the ledger takes them, without its number. */
type NewLine<T = ChatLine> = T extends unknown ? Omit<T, 'n'> : never;

export function addLine(masa: MasaState, line: NewLine): void {
  const n = (masa.chat.at(-1)?.n ?? 0) + 1;
  masa.chat = [...masa.chat, { ...line, n } as ChatLine].slice(-CHAT_SIZE);
}

export const isSeated = (masa: MasaState, id: PlayerId): boolean => masa.seats.includes(id);
export const hasFreeSeat = (masa: { seats: readonly unknown[]; acik?: number }): boolean => (masa.acik === undefined ? masa.seats.includes(null) : masa.seats.length < masa.acik);
/** How many can sit here at all. */
export const chairs = (masa: MasaState): number => masa.acik ?? masa.seats.length;

/**
 * Structural check of the public copy, so a broken snapshot cannot crash the screen. Lines this
 * browser does not know are left out, whatever a host sends: nobody can put their own words here.
 */
export function parseMasaState(raw: unknown): MasaState | null {
  if (!isRecord(raw)) return null;
  const ids = (v: unknown, orNull = false) => Array.isArray(v) && v.every((x) => typeof x === 'string' || (orNull && x === null));
  if (!ids(raw.seats, true) || !ids(raw.again) || !ids(raw.queue) || !Array.isArray(raw.chat)) return null;
  if (raw.acik !== undefined && typeof raw.acik !== 'number') return null;
  return { ...(raw as unknown as MasaState), chat: raw.chat.filter(isChatLine) };
}

function isChatLine(l: unknown): l is ChatLine {
  if (!isRecord(l) || typeof l.n !== 'number' || typeof l.name !== 'string') return false;
  if (l.t === 'olay') return OLAYLAR.includes(l.olay as MasaOlay);
  if (typeof l.by !== 'string') return false;
  return l.t === 'soz' ? isLafId(l.laf) && (l.sayi === undefined || isSayi(l.sayi)) : l.t === 'ikram' && typeof l.to === 'string' && IKRAM_IDS.includes(l.item as IkramId);
}
