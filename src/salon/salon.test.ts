import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findGame } from '../games/registry';
import { newMasa } from '../room/masa';
import type { PublicRoomState } from '../room/types';
import { MASA_DAILY_GAMES } from '../rewards/catalog';
import { applyChange, changeFor, newKese, settle } from '../rewards/wallet';
import { Announcer, BOARD_GAP_MS, NEWS_GAP_MS } from './announcer';
import { listingOf, parseListing, sortListings, type Listing } from './listing';

const pub = (over: Partial<PublicRoomState> = {}): PublicRoomState => ({
  code: 'KXPR',
  hostId: 'a',
  hostPubKey: {},
  hostSignKey: { kty: 'EC', crv: 'P-256', x: 'abcdefghijklmnopqrstuvwxyz0123456789_-ABCDE', y: 'y' },
  players: [
    { id: 'a', name: 'Elif', color: '#ff9fb2', online: true },
    { id: 'w', name: 'Can', color: '#a8e06c', online: true },
  ],
  kicked: [],
  selectedGameId: 'dama',
  settings: { sure: 60 },
  starting: false,
  session: { totals: {}, gamesPlayed: 0, last: null },
  cay: null,
  drinks: { a: 'kahve' },
  masa: newMasa('a', 2, { listed: true, stake: true }),
  game: null,
  privRevs: {},
  ...over,
});

const make = (over: Partial<PublicRoomState> = {}): Listing => {
  const l = listingOf(pub(over), findGame, 5);
  if (!l) throw new Error('no listing');
  return l;
};

describe('salon listing', () => {
  it('describes an open table and survives the wire', () => {
    const l = make();
    expect(l).toMatchObject({ code: 'KXPR', state: 'bekliyor', watchers: 1, stake: true, info: 'Hamle 60 sn', seats: [{ name: 'Elif', color: '#ff9fb2', drink: 'kahve' }, null] });
    expect(parseListing(JSON.parse(JSON.stringify(l)), findGame)).toEqual(l);
  });

  it('keeps invite-only, closed and party tables out', () => {
    expect(listingOf(pub({ masa: newMasa('a', 2, { listed: false, stake: false }) }), findGame, 0)).toBeNull();
    expect(listingOf(pub({ masa: { ...newMasa('a', 2, { listed: true, stake: false }), closed: true } }), findGame, 0)).toBeNull();
    const { masa: _masa, ...party } = pub();
    expect(listingOf(party, findGame, 0)).toBeNull();
  });

  it('drops signs that are not a table', () => {
    const l = make();
    const bad: unknown[] = [null, 'x', {}, { ...l, code: 'kötü' }, { ...l, hint: '"><script>' }, { ...l, gameId: 'pasaparola' }, { ...l, seats: [null] }, { ...l, seats: [{ name: 'x', color: 'url(evil)' }, null] }, { ...l, state: 'x' }];
    for (const raw of bad) expect(parseListing(raw, findGame)).toBeNull();
    expect(parseListing({ ...l, info: 'x'.repeat(5000), board: 'x'.repeat(5000), watchers: 1e12 }, findGame)).toMatchObject({ info: 'x'.repeat(40), board: '', watchers: 999 });
  });

  it('lists an open table by who is there', () => {
    const l = make({ selectedGameId: 'tombala', settings: {}, masa: newMasa('a', 20, { listed: true, stake: false, acik: true }) });
    expect(l).toMatchObject({ acik: 20, seats: [{ name: 'Elif' }] });
    expect(parseListing(JSON.parse(JSON.stringify(l)), findGame)).toEqual(l);
    const seat = l.seats[0] ?? null;
    const full = { ...l, code: 'AAAA', since: 0, seats: Array.from({ length: 20 }, () => seat) };
    expect(sortListings([full, l]).map((x) => x.code)).toEqual(['KXPR', 'AAAA']);
    expect(parseListing({ ...l, seats: [...full.seats, seat] }, findGame)).toBeNull();
    expect(parseListing({ ...l, seats: [null] }, findGame)).toBeNull();
  });

  it('puts tables with a free chair first', () => {
    const free = make();
    const full = { ...free, code: 'AAAA', since: 1, seats: [free.seats[0] ?? null, free.seats[0] ?? null] };
    expect(sortListings([full, { ...free, code: 'BBBB', since: 9 }, free]).map((l) => l.code)).toEqual(['KXPR', 'BBBB', 'AAAA']);
  });
});

describe('announcer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('sends news soon, the board rarely, and only when something changed', () => {
    const sent: (Listing | null)[] = [];
    const a = new Announcer({ announce: (l) => sent.push(l as Listing | null) });
    const l = make();
    a.update(l);
    a.update({ ...l });
    expect(sent).toHaveLength(1);
    a.update({ ...l, watchers: 2 });
    a.update({ ...l, watchers: 3 });
    expect(sent).toHaveLength(1);
    vi.advanceTimersByTime(NEWS_GAP_MS);
    expect(sent.at(-1)?.watchers).toBe(3);
    for (let i = 0; i < 10; i++) a.update({ ...l, watchers: 3, board: `${i}` });
    vi.advanceTimersByTime(BOARD_GAP_MS - 1);
    expect(sent).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(sent.at(-1)?.board).toBe('9');
    a.update(null);
    expect(sent.at(-1)).toBeNull();
    a.dispose();
  });
});

describe('kese at a sit-down table', () => {
  it('stops paying after the first games of the day against the same rival', () => {
    let kese = newKese();
    const start = kese.pul;
    const day = new Date(2026, 11, 25, 12).getTime();
    const win = (n: number, rival: string, at: number) => {
      const change = settle(kese, changeFor({ n, t: 'oyun', gameId: 'dama', masa: true, place: { me: 1, [rival]: 2 }, pul: { me: 10, [rival]: 6 } }, 'me', (id) => id), at);
      kese = applyChange(kese, `T#${n}`, change, at);
    };
    for (let n = 1; n <= MASA_DAILY_GAMES + 3; n++) win(n, 'ali', day);
    expect(kese.pul).toBe(start + 10 * MASA_DAILY_GAMES);
    win(50, 'can', day);
    expect(kese.pul).toBe(start + 10 * (MASA_DAILY_GAMES + 1));
    win(51, 'ali', day + 86_400_000);
    expect(kese.pul).toBe(start + 10 * (MASA_DAILY_GAMES + 2));
    expect(kese.games).toBe(MASA_DAILY_GAMES + 5);
  });
});
