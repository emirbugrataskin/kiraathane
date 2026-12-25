import { isRecord } from '../lib/storage';
import { cleanLine } from '../lib/text';
import { isRoomCode } from '../lib/id';
import { isKeyHint, keyHint } from '../net/crypto';
import { isDrink, MAX_NAME_LENGTH, type Drink, type PublicRoomState } from '../room/types';
import { hasFreeSeat } from '../room/masa';
import type { GameLookup } from '../games/registry';

/**
 * One open table as the Salon shows it. The host's browser announces it for as long as its tab is
 * open; nothing is stored anywhere. Everybody can read it, and anybody could write one, so what
 * arrives is checked field by field and only ever shown as text. The key hint travels along, so
 * sitting down from the Salon is as safe as opening the table's own link.
 */
export interface Listing {
  code: string;
  hint: string;
  gameId: string;
  /** One entry per chair; null is a free one. An open table lists only who sits there. */
  seats: ({ name: string; color: string; drink: Drink } | null)[];
  /** An open table: how many can sit here. */
  acik?: number;
  watchers: number;
  state: 'bekliyor' | 'oynaniyor' | 'bitti';
  /** Games won by each chair at this sitting. */
  score: number[];
  stake: boolean;
  /** The game's own one-liner about its settings. */
  info: string;
  /** The position, for the little board. */
  board: string;
  since: number;
}

/** What the Salon should show for this table right now, or null when it has nothing to show. */
export function listingOf(pub: PublicRoomState, findGame: GameLookup, since: number): Listing | null {
  const masa = pub.masa;
  const module = findGame(pub.selectedGameId);
  const hint = keyHint(pub.hostSignKey);
  if (!masa || masa.closed || !masa.listed || !module?.masa || !hint) return null;
  const running = pub.game !== null && !pub.game.finished;
  return {
    code: pub.code,
    hint,
    gameId: module.id,
    seats: masa.seats.map((id) => {
      const p = pub.players.find((x) => x.id === id);
      return p ? { name: p.name, color: p.color, drink: pub.drinks?.[p.id] ?? 'cay' } : null;
    }),
    ...(masa.acik === undefined ? {} : { acik: masa.acik }),
    watchers: pub.players.filter((p) => p.online && !masa.seats.includes(p.id)).length,
    state: running ? 'oynaniyor' : pub.game ? 'bitti' : 'bekliyor',
    score: masa.seats.map((id) => (id === null ? 0 : (pub.session.totals[id] ?? 0))),
    stake: masa.stake,
    info: module.masa.settingsLabel(pub.settings),
    board: running && pub.game?.pub ? module.masa.board(pub.game.pub) : '',
    since,
  };
}

const COLOR = /^#[0-9a-f]{6}$/i;

export function parseListing(raw: unknown, findGame: GameLookup): Listing | null {
  if (!isRecord(raw)) return null;
  const game = typeof raw.gameId === 'string' ? findGame(raw.gameId) : undefined;
  if (!game?.masa || typeof raw.code !== 'string' || !isRoomCode(raw.code) || !isKeyHint(raw.hint)) return null;
  const { acik, seats: chairs } = game.masa;
  if (!Array.isArray(raw.seats) || (acik ? raw.seats.length < 1 || raw.seats.length > chairs || raw.seats.includes(null) : raw.seats.length !== chairs)) return null;
  if (raw.state !== 'bekliyor' && raw.state !== 'oynaniyor' && raw.state !== 'bitti') return null;
  const seats: Listing['seats'] = [];
  for (const s of raw.seats as unknown[]) {
    if (s === null) {
      seats.push(null);
      continue;
    }
    if (!isRecord(s) || typeof s.name !== 'string' || typeof s.color !== 'string' || !COLOR.test(s.color)) return null;
    const name = cleanLine(s.name.slice(0, 80), MAX_NAME_LENGTH);
    if (name === '') return null;
    seats.push({ name, color: s.color, drink: isDrink(s.drink) ? s.drink : 'cay' });
  }
  const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(999, Math.max(0, Math.floor(v))) : 0);
  const score: unknown[] = Array.isArray(raw.score) ? raw.score : [];
  return {
    code: raw.code,
    hint: raw.hint,
    gameId: game.id,
    seats,
    ...(acik ? { acik: chairs } : {}),
    watchers: count(raw.watchers),
    state: raw.state,
    score: seats.map((_, i) => count(score[i])),
    stake: raw.stake === true,
    info: typeof raw.info === 'string' ? cleanLine(raw.info.slice(0, 200), 40) : '',
    board: typeof raw.board === 'string' && raw.board.length <= 200 ? raw.board : '',
    since: typeof raw.since === 'number' && Number.isFinite(raw.since) ? raw.since : 0,
  };
}

/** Tables with a free chair first, then the ones being played; the longest open first in each. */
export function sortListings(list: Listing[]): Listing[] {
  const free = (l: Listing) => (hasFreeSeat(l) ? 0 : 1);
  return [...list].sort((a, b) => free(a) - free(b) || a.since - b.since || a.code.localeCompare(b.code));
}
