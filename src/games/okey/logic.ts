import { isRecord } from '../../lib/storage';
import { deal, giveLocks, isReady, isShuffled, newDeste, nextDeste, open, owed, parseDesteAction, passDeck, shuffler, turnUp, type Deste, type DesteAction, type Opened } from '../shared/kart/deste';
import { cardUnder, isWord, joinLocks, TILE_COUNT } from '../shared/kart/karma';
import type { GameCtx, InitCtx, PlayerId } from '../types';
import { degerOf, islenir, isOkey, isSahte, okeyOf, perOf, yuzOf, type Yuz } from './tas';

/**
 * Okey for four, everyone for themselves, in two kinds. `duz`: fourteen tiles, the first complete
 * hand wins and the others lose points. `yuzbir`: twenty-one tiles, groups worth 101 open a hand,
 * and whoever collects the fewest penalty points wins. The tiles are locked (see `shared/kart`);
 * everything that is laid down is laid down openly, so the host checks every move as it is made.
 */
export const SEATS = 4;
export const ACILIS = 101;
export const CIFT_ACILIS = 5;
export const CEZA = 101;
/** Never opened: this much instead of the tiles in hand. */
export const ACAMAYAN = 202;
export const START_POINTS = 20;
export const COUNT_MS = 15_000;
/** A player's own browser plays for them when the time is up; this much later they are out. */
export const GRACE_MS = 8_000;

export const TURLER = ['duz', 'yuzbir'] as const;
export type OkeyTur = (typeof TURLER)[number];
/** Points everyone starts with in `duz`; 0 is a single hand. */
export const PUANLAR = [0, 10, 20] as const;
export const ELLER = [1, 3, 5] as const;
export const SURELER = [0, 60, 30] as const;
export interface OkeySettings {
  tur: OkeyTur;
  puan: number;
  el: number;
  /** Seconds per turn; 0 is no clock. */
  sure: number;
}
export const OKEY_DEFAULTS: OkeySettings = { tur: 'duz', puan: 10, el: 3, sure: 0 };

export function parseOkeySettings(raw: unknown): OkeySettings {
  const r = isRecord(raw) ? raw : {};
  return {
    tur: TURLER.find((x) => x === r.tur) ?? OKEY_DEFAULTS.tur,
    puan: PUANLAR.find((x) => x === r.puan) ?? OKEY_DEFAULTS.puan,
    el: ELLER.find((x) => x === r.el) ?? OKEY_DEFAULTS.el,
    sure: SURELER.find((x) => x === r.sure) ?? OKEY_DEFAULTS.sure,
  };
}

/** A tile in a hand by its place, with its owner's lock; no lock for one everybody has seen. */
export type Ref = [p: number, k: string | null];
export type OkeyAction =
  | DesteAction
  | { t: 'cek'; hand: number; yan: boolean }
  | { t: 'geri'; hand: number }
  | { t: 'at'; hand: number; ref: Ref }
  | { t: 'ac'; hand: number; perler: Ref[][] }
  | { t: 'isle'; hand: number; ref: Ref; per: number }
  | { t: 'bit'; hand: number; ref: Ref; perler: Ref[][] }
  | { t: 'goster'; hand: number; ref: Ref }
  | { t: 'devam'; hand: number };

const parseRef = (raw: unknown): Ref | null =>
  Array.isArray(raw) && raw.length === 2 && Number.isInteger(raw[0]) && (raw[1] === null || isWord(raw[1])) ? [raw[0] as number, raw[1]] : null;
function parsePerler(raw: unknown): Ref[][] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 11) return null;
  const out: Ref[][] = [];
  let total = 0;
  for (const per of raw as unknown[]) {
    if (!Array.isArray(per) || per.length < 2 || per.length > 13) return null;
    const refs = per.map(parseRef).filter((r) => r !== null);
    if (refs.length !== per.length) return null;
    total += refs.length;
    out.push(refs);
  }
  return total <= 22 ? out : null;
}

export function parseOkeyAction(raw: unknown): OkeyAction | null {
  if (!isRecord(raw)) return null;
  if (raw.t === 'kar' || raw.t === 'kilit') return parseDesteAction(raw);
  if (!Number.isInteger(raw.hand)) return null;
  const hand = raw.hand as number;
  if (raw.t === 'devam' || raw.t === 'geri') return { t: raw.t, hand };
  if (raw.t === 'cek') return typeof raw.yan === 'boolean' ? { t: 'cek', hand, yan: raw.yan } : null;
  const perler = raw.t === 'ac' || raw.t === 'bit' ? parsePerler(raw.perler) : null;
  if (raw.t === 'ac') return perler && { t: 'ac', hand, perler };
  const ref = parseRef(raw.ref);
  if (!ref) return null;
  if (raw.t === 'bit') return perler && { t: 'bit', hand, ref, perler };
  if (raw.t === 'isle') return Number.isInteger(raw.per) ? { t: 'isle', hand, ref, per: raw.per as number } : null;
  return raw.t === 'at' || raw.t === 'goster' ? { t: raw.t, hand, ref } : null;
}

/** A tile in a hand or a pile: its place in the deck, and its face once everybody has seen it. */
export interface El {
  p: number;
  tas: number | null;
}
export interface YerdekiPer {
  seat: number;
  taslar: number[];
}
/** The last thing that happened, for the animation and the sound. */
export interface Olay {
  n: number;
  seat: number;
  t: 'at' | 'cek' | 'yan' | 'ac' | 'isle' | 'goster' | 'bit' | 'tukendi';
  tas?: number;
  /** Points a hand was opened with, or 0 for pairs. */
  deger?: number;
  /** Penalty points it cost. */
  ceza?: number;
}
export type OkeyEnd = 'puan' | 'berabere' | 'sure' | 'kalkti';
export interface OkeySayim {
  /** Who finished; null when the tiles ran out. */
  biten: number | null;
  okeyle: boolean;
  ciftten: boolean;
  /** Opened and finished in one go. */
  elden: boolean;
  puan: number[];
  /** The finished hand, for all to see. */
  perler: number[][];
}
export interface OkeyPublic {
  players: PlayerId[];
  deste: Deste;
  /** `ac`: the hand is over and the tiles left in the hands are being turned over. */
  phase: 'kar' | 'dagit' | 'oyna' | 'ac' | 'sayim';
  first: number;
  turn: number;
  step: 'cek' | 'at';
  gosterge: number | null;
  /** The closed stock: places from `next` up to `end`, then the tiles in `dip`. */
  next: number;
  end: number;
  dip: El[];
  hands: El[][];
  /** What each seat has thrown, the top one last. The next seat may take it. */
  atilan: El[][];
  /** The discard taken this turn, which has to be played at once in `yuzbir`. */
  alinan: number | null;
  /** It was given back: this turn draws from the stock. */
  yanYok: boolean;
  /** Turns begun; showing the indicator tile is only for a seat's first. */
  tur: number;
  gosterdi: number | null;
  /** How each seat opened. */
  acan: ('per' | 'cift' | null)[];
  /** The turn in which the seat that opened first did so, if nobody had before. */
  ilkAcis: { seat: number; tur: number } | null;
  yer: YerdekiPer[];
  ceza: number[];
  shown: Opened[];
  olay: Olay | null;
  totals: number[];
  sayim: OkeySayim | null;
  ready: boolean[];
  settings: OkeySettings;
  deadline: number | null;
  result: { winners: PlayerId[]; why: OkeyEnd } | null;
}
export type OkeyState = OkeyPublic;

const four = <T>(value: T): T[] => Array<T>(SEATS).fill(value);
const change = <T>(list: readonly T[], seat: number, value: T): T[] => list.map((x, i) => (i === seat ? value : x));
const add = (list: readonly number[], seat: number, n: number): number[] => list.map((x, i) => (i === seat ? x + n : x));
export const after = (seat: number, n = 1): number => (seat + n) % SEATS;
export const seatOf = (pub: Pick<OkeyPublic, 'players'>, id: PlayerId): number | null => {
  const seat = pub.players.indexOf(id);
  return seat < 0 ? null : seat;
};
const is101 = (s: Pick<OkeyPublic, 'settings'>) => s.settings.tur === 'yuzbir';
/** 12-13-1 is a run in plain okey only. */
export const donusVar = (s: Pick<OkeyPublic, 'settings'>): boolean => !is101(s);
export const kalan = (s: Pick<OkeyPublic, 'next' | 'end' | 'dip'>): number => s.end - s.next + s.dip.length;

export function okeyInit(ctx: InitCtx<OkeySettings>): OkeyState {
  if (ctx.players.length !== SEATS) throw new Error('okey needs four players');
  const { settings } = ctx;
  return {
    players: ctx.players.map((p) => p.id),
    deste: newDeste(SEATS, TILE_COUNT),
    ...freshHand(0),
    olay: null,
    totals: four(settings.tur === 'yuzbir' ? 0 : settings.puan || START_POINTS),
    settings,
    result: null,
  };
}

function freshHand(first: number) {
  return {
    phase: 'kar' as const,
    first,
    turn: first,
    step: 'at' as const,
    gosterge: null,
    next: 0,
    end: 0,
    dip: [],
    hands: four<El[]>([]),
    atilan: four<El[]>([]),
    alinan: null,
    yanYok: false,
    tur: 1,
    gosterdi: null,
    acan: four<'per' | 'cift' | null>(null),
    ilkAcis: null,
    yer: [],
    ceza: four(0),
    shown: [],
    sayim: null,
    ready: four(false),
    deadline: null,
  };
}

const deadlineFrom = (s: OkeyState, now: number) => (s.settings.sure > 0 ? now + s.settings.sure * 1000 : null);
const tell = (s: OkeyState, olay: Omit<Olay, 'n'>): Olay => ({ ...olay, n: (s.olay?.n ?? 0) + 1 });

/** The seats that are ahead: most points left in `duz`, fewest penalties in `yuzbir`. */
function leaders(s: OkeyState, seats: readonly number[]): PlayerId[] {
  const value = (x: number) => (is101(s) ? -1 : 1) * (s.totals[x] ?? 0);
  const top = Math.max(...seats.map(value));
  return seats.filter((x) => value(x) === top).map((x) => s.players[x] ?? '');
}

/** `loser` leaves or runs out of time: whoever is ahead among the other three wins. */
export function okeyLose(state: OkeyState, loser: PlayerId, why: OkeyEnd): OkeyState {
  const seat = seatOf(state, loser);
  if (state.result || seat === null) return state;
  return { ...state, result: { winners: leaders(state, [0, 1, 2, 3].filter((x) => x !== seat)), why }, deadline: null };
}

/** Takes tiles out of a hand and turns them over; null if one is not there or its lock is wrong. */
function lay(s: OkeyState, seat: number, refs: readonly Ref[]): { s: OkeyState; taslar: number[] } | null {
  let { deste } = s;
  let hand = s.hands[seat] ?? [];
  const shown = [...s.shown];
  const taslar: number[] = [];
  for (const [p, k] of refs) {
    const el = hand.find((x) => x.p === p);
    if (!el) return null;
    let { tas } = el;
    if (tas === null) {
      const up = k === null ? null : open(deste, p, k);
      if (!up) return null;
      ({ deste } = up);
      tas = up.opened.card;
      shown.push(up.opened);
    }
    taslar.push(tas);
    hand = hand.filter((x) => x !== el);
  }
  return { s: { ...s, deste, hands: change(s.hands, seat, hand), shown: shown.slice(-24) }, taslar };
}

/** Everyone's tiles, once the last player has shuffled. */
function dealHands(s: OkeyState, now: number): OkeyState {
  const each = is101(s) ? 21 : 14;
  // The tile turned up comes from the far end; the first player gets one more to begin with.
  let deste = deal(s.deste, [TILE_COUNT - 1], -1);
  const hands = s.hands.map((_, seat) => Array.from({ length: each }, (__, n): El => ({ p: ((seat - s.first + SEATS) % SEATS) + n * SEATS, tas: null })));
  hands[s.first]?.push({ p: each * SEATS, tas: null });
  hands.forEach((hand, seat) => {
    deste = deal(deste, hand.map((x) => x.p), seat);
  });
  return { ...s, deste, hands, phase: 'dagit', next: each * SEATS + 1, end: TILE_COUNT - 1, deadline: deadlineFrom(s, now) };
}

/** After locks have come in: the indicator, the start of the play, or the count. */
function settle(state: OkeyState, now: number): OkeyState {
  let s = state;
  for (const place of state.deste.out) {
    if (place.to !== -1 || !isReady(s.deste, place)) continue;
    const up = open(s.deste, place.p, null);
    if (!up) continue;
    const { card } = up.opened;
    s = { ...s, deste: up.deste, shown: [...s.shown, up.opened].slice(-24) };
    if (s.phase === 'ac') s = { ...s, hands: s.hands.map((h) => h.map((x) => (x.p === place.p ? { ...x, tas: card } : x))) };
    // A false joker cannot be the indicator: it goes to the bottom of the stock, the next is turned.
    else if (isSahte(card)) s = { ...s, dip: [...s.dip, { p: place.p, tas: card }], end: s.end - 1, deste: deal(s.deste, [s.end - 1], -1) };
    else s = { ...s, gosterge: card };
  }
  if (s.phase === 'dagit' && s.gosterge !== null && s.deste.out.every((x) => isReady(s.deste, x))) return { ...s, phase: 'oyna', deadline: deadlineFrom(s, now) };
  if (s.phase === 'ac' && s.deste.out.every((x) => x.to !== -1)) return count101(s, now);
  return s;
}

function draw(s: OkeyState, seat: number, yan: boolean, now: number): OkeyState {
  if (s.phase !== 'oyna' || s.turn !== seat || s.step !== 'cek' || s.gosterge === null) return s;
  const hand = s.hands[seat] ?? [];
  if (yan) {
    const from = after(seat, SEATS - 1);
    const pile = s.atilan[from] ?? [];
    const top = pile.at(-1);
    if (!top || top.tas === null || s.yanYok) return s;
    // An okey thrown away in 101 is gone.
    if (is101(s) && isOkey(top.tas, okeyOf(s.gosterge))) return s;
    return { ...s, step: 'at', hands: change(s.hands, seat, [...hand, top]), atilan: change(s.atilan, from, pile.slice(0, -1)), alinan: top.p, olay: tell(s, { seat, t: 'yan', tas: top.tas }) };
  }
  const olay = tell(s, { seat, t: 'cek' });
  if (s.next < s.end) {
    return settle({ ...s, step: 'at', hands: change(s.hands, seat, [...hand, { p: s.next, tas: null }]), deste: deal(s.deste, [s.next], seat), next: s.next + 1, olay }, now);
  }
  const [low, ...dip] = s.dip;
  return low ? { ...s, step: 'at', hands: change(s.hands, seat, [...hand, low]), dip, olay } : s;
}

/** In 101 a discard may only be taken to be played; one that cannot be goes back. */
function giveBack(s: OkeyState, seat: number): OkeyState {
  if (!is101(s) || s.phase !== 'oyna' || s.turn !== seat || s.alinan === null) return s;
  const hand = s.hands[seat] ?? [];
  const el = hand.find((x) => x.p === s.alinan);
  if (!el) return s;
  const from = after(seat, SEATS - 1);
  return { ...s, step: 'cek', yanYok: true, alinan: null, hands: change(s.hands, seat, hand.filter((x) => x !== el)), atilan: change(s.atilan, from, [...(s.atilan[from] ?? []), el]) };
}

const mayAct = (s: OkeyState, seat: number) => s.phase === 'oyna' && s.turn === seat && s.step === 'at' && s.gosterge !== null;
/** The taken discard is still in the hand. */
const holding = (s: OkeyState, seat: number) => s.alinan !== null && s.hands[seat]?.some((x) => x.p === s.alinan) === true;

/** Whether a thrown tile could have been added to a group on the table. */
export const islek = (yer: readonly YerdekiPer[], tas: number, okey: Yuz): boolean => yer.some((y) => islenir(y.taslar, tas, okey) !== null);

function discard(state: OkeyState, seat: number, ref: Ref, now: number): OkeyState {
  if (!mayAct(state, seat) || state.gosterge === null) return state;
  const done = lay(state, seat, [ref]);
  const tas = done?.taslar[0];
  if (!done || tas === undefined) return state;
  let { s } = done;
  const okey = okeyOf(state.gosterge);
  if (is101(s) && holding(s, seat)) return state;
  const empty = s.hands[seat]?.length === 0;
  const ceza = is101(s) && !empty && (isOkey(tas, okey) || islek(s.yer, tas, okey)) ? CEZA : 0;
  s = {
    ...s,
    atilan: change(s.atilan, seat, [...(s.atilan[seat] ?? []), { p: ref[0], tas }]),
    ceza: add(s.ceza, seat, ceza),
    olay: tell(s, { seat, t: empty ? 'bit' : 'at', tas, ...(ceza ? { ceza } : {}) }),
  };
  if (empty) return endHand101(s, { biten: seat, okeyle: isOkey(tas, okey) }, now);
  if (kalan(s) === 0) return runOut(s, now);
  return { ...s, turn: after(seat), step: 'cek', alinan: null, yanYok: false, tur: s.tur + 1, deadline: deadlineFrom(s, now) };
}

/** Lays groups on the table: the first time they have to be worth 101, or five pairs. */
function layGroups(state: OkeyState, seat: number, perler: readonly Ref[][], now: number): OkeyState {
  if (!is101(state) || !mayAct(state, seat) || state.gosterge === null) return state;
  const okey = okeyOf(state.gosterge);
  const done = lay(state, seat, perler.flat());
  // One tile has to stay for the discard.
  if (!done || done.s.hands[seat]?.length === 0) return state;
  const { s, taslar } = done;
  const yeni: number[][] = [];
  let at = 0;
  for (const per of perler) yeni.push(taslar.slice(at, (at += per.length)));
  const formed = yeni.map((t) => perOf(t, okey, false));
  const pairs = formed.every((p) => p?.tur === 'cift');
  if (!pairs && !formed.every((p) => p !== null && p.tur !== 'cift')) return state;
  const how = pairs ? 'cift' : 'per';
  const had = state.acan[seat];
  const deger = pairs ? 0 : formed.reduce((sum, p) => sum + (p?.deger ?? 0), 0);
  if (had ? had !== how : pairs ? yeni.length < CIFT_ACILIS : deger < ACILIS) return state;
  const first = state.acan.every((a) => a === null);
  return {
    ...s,
    yer: [...s.yer, ...yeni.map((t) => ({ seat, taslar: t }))],
    acan: change(s.acan, seat, how),
    ilkAcis: first ? { seat, tur: s.tur } : s.ilkAcis,
    alinan: holding(s, seat) ? s.alinan : null,
    olay: tell(s, { seat, t: 'ac', deger }),
    deadline: had ? s.deadline : deadlineFrom(s, now),
  };
}

/** Adds one tile to a group on the table. */
function addTo(state: OkeyState, seat: number, ref: Ref, index: number): OkeyState {
  if (!is101(state) || !mayAct(state, seat) || state.gosterge === null || !state.acan[seat]) return state;
  const target = state.yer[index];
  const done = target ? lay(state, seat, [ref]) : null;
  const tas = done?.taslar[0];
  if (!target || !done || tas === undefined || done.s.hands[seat]?.length === 0) return state;
  const where = islenir(target.taslar, tas, okeyOf(state.gosterge));
  if (!where) return state;
  const taslar = where === 'son' ? [...target.taslar, tas] : [tas, ...target.taslar];
  const { s } = done;
  return { ...s, yer: s.yer.map((y, i) => (i === index ? { ...y, taslar } : y)), alinan: holding(s, seat) ? s.alinan : null, olay: tell(s, { seat, t: 'isle', tas }) };
}

/** Plain okey: fourteen tiles in groups, or seven pairs, and the last one thrown. */
function finish(state: OkeyState, seat: number, ref: Ref, perler: readonly Ref[][], now: number): OkeyState {
  if (is101(state) || !mayAct(state, seat) || state.gosterge === null) return state;
  const done = lay(state, seat, [ref, ...perler.flat()]);
  const tas = done?.taslar[0];
  if (!done || tas === undefined || done.s.hands[seat]?.length !== 0) return state;
  const okey = okeyOf(state.gosterge);
  const groups: number[][] = [];
  let at = 1;
  for (const per of perler) groups.push(done.taslar.slice(at, (at += per.length)));
  const formed = groups.map((g) => perOf(g, okey, true));
  const ciftten = formed.every((p) => p?.tur === 'cift');
  if (!ciftten && !formed.every((p) => p !== null && p.tur !== 'cift')) return state;
  const okeyle = isOkey(tas, okey);
  const lost = 2 * (okeyle ? 2 : 1) * (ciftten ? 2 : 1);
  const s = { ...done.s, atilan: change(done.s.atilan, seat, [...(done.s.atilan[seat] ?? []), { p: ref[0], tas }]), olay: tell(state, { seat, t: 'bit', tas }) };
  return count(s, { biten: seat, okeyle, ciftten, elden: false, puan: [0, 1, 2, 3].map((x) => (x === seat ? 0 : -lost)), perler: groups }, now);
}

/** Holding the twin of the tile turned up is worth a point, if shown in the first turn. */
function showTwin(state: OkeyState, seat: number, [p, k]: Ref): OkeyState {
  if (!mayShow(state, seat) || k === null || !state.hands[seat]?.some((x) => x.p === p)) return state;
  const place = state.deste.out.find((x) => x.p === p);
  if (!place || !isReady(state.deste, place)) return state;
  const tas = cardUnder(state.deste.d?.[p] ?? '', joinLocks(place.k, k));
  if (tas === null || state.gosterge === null || !twinOf(state.gosterge, tas)) return state;
  const totals = state.totals.map((t, i) => (i === seat ? t : t - 1));
  const s: OkeyState = { ...state, gosterdi: seat, totals, olay: tell(state, { seat, t: 'goster', tas }) };
  return s.settings.puan > 0 && Math.min(...totals) <= 0 ? over(s) : s;
}
export const twinOf = (gosterge: number, tas: number): boolean => {
  const [a, b] = [yuzOf(gosterge), yuzOf(tas)];
  return !isSahte(tas) && a.renk === b.renk && a.sayi === b.sayi;
};
export const mayShow = (s: OkeyPublic, seat: number): boolean =>
  !is101(s) && s.phase === 'oyna' && s.gosterdi === null && s.tur <= SEATS && s.turn === seat && (s.step === 'cek' || seat === s.first);

/** The stock is empty and nobody has finished. */
function runOut(s: OkeyState, now: number): OkeyState {
  const told = { ...s, olay: tell(s, { seat: s.turn, t: 'tukendi' }) };
  if (is101(s) && s.acan.some((a) => a !== null)) return endHand101(told, { biten: null, okeyle: false }, now);
  return count(told, { biten: null, okeyle: false, ciftten: false, elden: false, puan: s.ceza, perler: [] }, now);
}

/** Whoever opened shows what they are left with; the count follows once it is all turned over. */
function endHand101(s: OkeyState, how: { biten: number | null; okeyle: boolean }, now: number): OkeyState {
  const { biten, okeyle } = how;
  const elden = biten !== null && s.ilkAcis?.seat === biten && s.ilkAcis.tur === s.tur && s.acan.every((a, i) => a === null || i === biten);
  const show = s.hands.flatMap((h, i) => (s.acan[i] === null ? [] : h.filter((x) => x.tas === null).map((x) => x.p)));
  const sayim: OkeySayim = { biten, okeyle, ciftten: biten !== null && s.acan[biten] === 'cift', elden, puan: four(0), perler: [] };
  return settle({ ...s, phase: 'ac', sayim, deste: turnUp(s.deste, show), deadline: deadlineFrom(s, now) }, now);
}

function count101(s: OkeyState, now: number): OkeyState {
  const { sayim, gosterge } = s;
  if (!sayim || gosterge === null) return s;
  const okey = okeyOf(gosterge);
  const m = (sayim.okeyle ? 2 : 1) * (sayim.ciftten ? 2 : 1) * (sayim.elden ? 2 : 1);
  const puan = s.hands.map((hand, seat) => {
    const ceza = s.ceza[seat] ?? 0;
    if (seat === sayim.biten) return ceza - 101 * m;
    if (s.acan[seat] === null) return ceza + ACAMAYAN * m;
    // An okey nobody got to use costs a flat 101.
    const faces = hand.map((x) => (x.tas === null ? null : degerOf(x.tas, okey)));
    const wild = faces.filter((f) => f === null).length;
    const sum = faces.reduce((n: number, f) => n + (f?.sayi ?? 0), 0);
    return ceza + sum * m * (s.acan[seat] === 'cift' ? 2 : 1) + wild * CEZA;
  });
  return count(s, { ...sayim, puan }, now);
}

function count(s: OkeyState, sayim: OkeySayim, now: number): OkeyState {
  const totals = s.totals.map((t, i) => t + (sayim.puan[i] ?? 0));
  const done: OkeyState = { ...s, phase: 'sayim', sayim, totals, ready: four(false), deadline: now + COUNT_MS };
  const { settings } = s;
  const last = is101(s) ? s.deste.hand >= settings.el : settings.puan === 0 ? sayim.biten !== null : Math.min(...totals) <= 0;
  return last ? over(done) : done;
}
function over(s: OkeyState): OkeyState {
  const winners = leaders(s, [0, 1, 2, 3]);
  return { ...s, deadline: null, result: { winners, why: winners.length === 1 ? 'puan' : 'berabere' } };
}

const nextHand = (s: OkeyState): OkeyState => ({ ...s, ...freshHand(after(s.first)), deste: nextDeste(s.deste) });

export function okeyReduce(state: OkeyState, action: OkeyAction & { playerId: PlayerId }, ctx: GameCtx): OkeyState {
  const seat = seatOf(state, action.playerId);
  if (state.result || seat === null || action.hand !== state.deste.hand) return state;
  switch (action.t) {
    case 'kar': {
      const deste = passDeck(state.deste, seat, action);
      if (deste === state.deste) return state;
      const s = { ...state, deste, deadline: deadlineFrom(state, ctx.now) };
      return isShuffled(deste) ? dealHands(s, ctx.now) : s;
    }
    case 'kilit': {
      const deste = giveLocks(state.deste, seat, action);
      return deste === state.deste ? state : settle({ ...state, deste }, ctx.now);
    }
    case 'cek':
      return draw(state, seat, action.yan, ctx.now);
    case 'geri':
      return giveBack(state, seat);
    case 'at':
      return discard(state, seat, action.ref, ctx.now);
    case 'ac':
      return layGroups(state, seat, action.perler, ctx.now);
    case 'isle':
      return addTo(state, seat, action.ref, action.per);
    case 'bit':
      return finish(state, seat, action.ref, action.perler, ctx.now);
    case 'goster':
      return showTwin(state, seat, action.ref);
    case 'devam': {
      if (state.phase !== 'sayim' || state.ready[seat]) return state;
      const ready = change(state.ready, seat, true);
      return ready.every(Boolean) ? nextHand(state) : { ...state, ready };
    }
  }
}

/** Who the game is waiting for, or null (several, or nobody). A lock that is owed comes first. */
export function waitingFor(pub: OkeyPublic): number | null {
  if (pub.result || pub.phase === 'sayim') return null;
  if (pub.phase === 'kar') return shuffler(pub.deste);
  const late = [0, 1, 2, 3].filter((seat) => owed(pub.deste, seat).length > 0);
  if (late.length > 0) return late.length === 1 ? (late[0] ?? null) : null;
  return pub.phase === 'oyna' ? pub.turn : null;
}

export function okeyTick(state: OkeyState, now: number): OkeyState {
  if (state.result || state.deadline === null || now < state.deadline) return state;
  if (state.phase === 'sayim') return nextHand(state);
  if (now < state.deadline + GRACE_MS) return state;
  const late = waitingFor(state);
  return late === null ? state : okeyLose(state, state.players[late] ?? '', 'sure');
}

export function okeyScores(state: OkeyState): Record<PlayerId, number> {
  return Object.fromEntries(state.players.map((id) => [id, state.result?.winners.includes(id) ? 1 : 0]));
}
