import { isRecord } from '../../lib/storage';
import { nameOf } from '../shared/kart/karma';
import type { GameCtx, HareketTuru, InitCtx, PlayerId, PlayerInfo, PulHareketi } from '../types';
import { isLafId, lafSayili, type TombalaLaf } from './laflar';
import { DOLU, kalanKart, kartOf } from './deste';
import { torbaSirasi } from './torba';

/**
 * Tombala for as many as are at the table. Everyone buys up to three cards from the one deck, a
 * card belongs to whoever takes it first. Then the bag gives a tile every few seconds and each
 * player covers their own numbers by hand; a number that slipped by can be covered at any later
 * time. The pot goes to the first row, the first two rows and the first full card.
 */
export const KART_PULU = 2;
export const EN_COK_KART = 3;
export const EN_COK_KISI = 20;
export const HIZLAR = [8, 6, 4] as const;
/** What each stage takes from the pot; the last one takes what is left. */
const PAYLAR = [0.2, 0.3] as const;
export const ASAMALAR = ['cinko', 'ikinci', 'tombala'] as const satisfies readonly HareketTuru[];

/** Tapping a number that has not come out keeps the hand in the air this long. */
export const CEZA_MS = 3_000;
/** The bag is shaken at least this long, and waits this long for everyone's secret. */
export const KARMA_MS = 3_500;
const SIR_MS = 10_000;
/** A win stays on the table this long before the next tile. */
export const KUTLAMA_MS = 5_000;
/** The bag is empty: this long to find the numbers that slipped by. */
const SON_ARAMA_MS = 60_000;
/** One line per person in this time, and the last few stay in the state. */
export const LAF_MS = 2_000;
const LAF_SAYISI = 4;
/** The tiles that stay in sight. */
export const GORUNEN = 3;

export interface TombalaSettings {
  /** Seconds between two tiles. */
  hiz: number;
}
export const TOMBALA_DEFAULTS: TombalaSettings = { hiz: 6 };
export function parseTombalaSettings(raw: unknown): TombalaSettings {
  const r = isRecord(raw) ? raw : {};
  return { hiz: HIZLAR.find((h) => h === r.hiz) ?? TOMBALA_DEFAULTS.hiz };
}

export type TombalaAction =
  /** Take a card from the deck, or put it back. */
  | { t: 'sec'; no: number; al: boolean }
  /** Buy the cards taken, with the seal of this player's secret; or think again. */
  | { t: 'hazir'; muhur: string }
  | { t: 'vazgec' }
  /** Whoever opened the table closes the sale. */
  | { t: 'basla' }
  | { t: 'sir'; sir: string }
  | { t: 'koy'; no: number; sayi: number }
  /** Say one of the ready-made lines, some of them about a number. */
  | { t: 'laf'; id: TombalaLaf; sayi?: number };

const isHex = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{32}$/.test(v);
const isBetween = (v: unknown, max: number): v is number => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= max;

export function parseTombalaAction(raw: unknown): TombalaAction | null {
  if (!isRecord(raw)) return null;
  switch (raw.t) {
    case 'sec':
      return isBetween(raw.no, 72) && typeof raw.al === 'boolean' ? { t: 'sec', no: raw.no, al: raw.al } : null;
    case 'hazir':
      return isHex(raw.muhur) ? { t: 'hazir', muhur: raw.muhur } : null;
    case 'vazgec':
    case 'basla':
      return { t: raw.t };
    case 'sir':
      return isHex(raw.sir) ? { t: 'sir', sir: raw.sir } : null;
    case 'koy':
      return isBetween(raw.no, 72) && isBetween(raw.sayi, 90) ? { t: 'koy', no: raw.no, sayi: raw.sayi } : null;
    case 'laf':
      if (!isLafId(raw.id)) return null;
      return lafSayili(raw.id) && isBetween(raw.sayi, 90) ? { t: 'laf', id: raw.id, sayi: raw.sayi } : { t: 'laf', id: raw.id };
    default:
      return null;
  }
}

/** A line somebody said at the table. */
export interface Soz {
  n: number;
  kim: PlayerId;
  ad: string;
  id: TombalaLaf;
  sayi?: number;
}

export interface Oyuncu {
  id: PlayerId;
  ad: string;
  kartlar: number[];
  /** Covered numbers of each card, as bits (see `TombalaKart.sayilar`). */
  isaretler: number[];
  /** The seal of their secret: set once the cards are bought. */
  muhur: string | null;
}

export interface Odul {
  /** Everyone who got there on the same tile shares it. Names stay even if they leave. */
  kim: { id: PlayerId; ad: string }[];
  /** What each of them gets. */
  pul: number;
  /** On which turn (see `tur`). */
  tur: number;
}

export type TombalaEnd = 'tombala' | 'torba' | 'yarim';
/** `sec`: cards are on sale; `karma`: the bag is shaken; `cek`: tiles come out. */
type Asama = 'sec' | 'karma' | 'cek' | 'bitti';

interface Ortak {
  phase: Asama;
  kurucu: PlayerId;
  oyuncular: Oyuncu[];
  settings: TombalaSettings;
  pot: number;
  oduller: Odul[];
  /** How many tiles are out. */
  cekilen: number;
  /** Counts the tiles, and goes on when the bag is empty: each turn can complete one stage. */
  tur: number;
  /** When the next tile comes, in game time. */
  deadline: number | null;
  son: TombalaEnd | null;
  /** The bag is empty: a last look for numbers that slipped by. */
  arama: boolean;
  /** The last things said, oldest first. */
  laflar: Soz[];
}

interface Ceza {
  /** Until when their hand is in the air, for which number, and the how manieth time. */
  kadar: number;
  sayi: number;
  n: number;
}

/** Known only to the host's browser. */
export interface TombalaState extends Ortak {
  sirlar: Record<PlayerId, string>;
  sira: number[];
  cezalar: Record<PlayerId, Ceza>;
  /** When each player last said something, in game time. */
  sonLaf: Record<PlayerId, number>;
  /** How many of `oduller` are paid. */
  odenen: number;
  hareketler: PulHareketi[];
  /** The earliest moment the first tile may come. */
  enErken: number;
}

export interface TombalaPublic extends Ortak {
  /** The last tiles, newest first. Earlier ones are for people to remember. */
  taslar: number[];
  /** What each stage pays altogether. */
  paylar: number[];
  /** When it is over: the opened secrets and every tile, so that all can check the bag. */
  acik: { sirlar: Record<PlayerId, string>; sira: number[] } | null;
}

export type TombalaPrivate = Ceza | null;

const yeniOyuncu = (p: PlayerInfo): Oyuncu => ({ id: p.id, ad: p.name, kartlar: [], isaretler: [], muhur: null });
export const oyuncuOf = (s: Pick<Ortak, 'oyuncular'>, id: PlayerId): Oyuncu | undefined => s.oyuncular.find((o) => o.id === id);
const degistir = (s: TombalaState, id: PlayerId, yeni: Partial<Oyuncu>): TombalaState => ({ ...s, oyuncular: s.oyuncular.map((o) => (o.id === id ? { ...o, ...yeni } : o)) });
const kartli = (s: Pick<Ortak, 'oyuncular'>) => s.oyuncular.filter((o) => o.kartlar.length > 0);

/** Whose card is it? */
export const sahibi = (s: Pick<Ortak, 'oyuncular'>, no: number): Oyuncu | undefined => s.oyuncular.find((o) => o.kartlar.includes(no));
/** Which stage is being played for: 0 çinko, 1 ikinci çinko, 2 tombala, 3 nothing left. */
export const asamaOf = (s: Pick<Ortak, 'oduller'>): number => s.oduller.length;

/** How many numbers this player still needs for a stage, on their best card. */
export function kalan(o: Oyuncu, asama: number): number {
  return Math.min(15, ...o.isaretler.map((m) => kalanKart(m, Math.min(asama, 2))));
}

/** A fifth, three tenths and the rest; nobody wins nothing. */
export function paylar(pot: number): number[] {
  const [a, b] = PAYLAR.map((p) => Math.max(1, Math.floor(pot * p)));
  const cinko = a ?? 0;
  const ikinci = b ?? 0;
  return pot === 0 ? [0, 0, 0] : [cinko, ikinci, pot - cinko - ikinci];
}

export function tombalaInit(ctx: InitCtx<TombalaSettings>): TombalaState {
  const [kurucu] = ctx.players;
  if (!kurucu) throw new Error('tombala needs an owner');
  return {
    phase: 'sec',
    kurucu: kurucu.id,
    oyuncular: ctx.players.map(yeniOyuncu),
    settings: ctx.settings,
    pot: 0,
    oduller: [],
    cekilen: 0,
    tur: 0,
    arama: false,
    deadline: null,
    son: null,
    sirlar: {},
    sira: [],
    cezalar: {},
    laflar: [],
    sonLaf: {},
    odenen: 0,
    hareketler: [],
    enErken: 0,
  };
}

/** Whoever comes later buys cards while they are on sale, and otherwise watches until the next game. */
export function tombalaAddPlayer(state: TombalaState, player: PlayerInfo): TombalaState {
  return oyuncuOf(state, player.id) || state.phase === 'bitti' ? state : { ...state, oyuncular: [...state.oyuncular, yeniOyuncu(player)] };
}

const hareket = (s: TombalaState, ne: HareketTuru, pul: Record<PlayerId, number>): TombalaState => ({ ...s, hareketler: [...s.hareketler, { ne, pul }] });

/** Pays the stage that was won on the tile before; until then others could still share it. */
function ode(state: TombalaState): TombalaState {
  const i = state.odenen;
  const odul = state.oduller[i];
  const ne = ASAMALAR[i];
  if (!odul || !ne) return state;
  return hareket({ ...state, odenen: i + 1 }, ne, Object.fromEntries(odul.kim.map((k) => [k.id, odul.pul])));
}

/** What a stage has to share out: its part, and for the tombala also what the others could not split evenly. */
function kasa(s: TombalaState, asama: number): number {
  const parts = paylar(s.pot);
  if (asama < 2) return parts[asama] ?? 0;
  return s.pot - s.oduller.slice(0, 2).reduce((sum, o) => sum + o.pul * o.kim.length, 0);
}

function bol(s: TombalaState, asama: number, kim: Odul['kim']): Odul {
  return { kim, pul: Math.floor(kasa(s, asama) / Math.max(1, kim.length)), tur: s.tur };
}

/** Has anybody just completed something? One stage a tile, shared by all who complete it on that tile. */
function bak(state: TombalaState, now: number): TombalaState {
  const last = state.oduller.at(-1);
  const paylasilan = last?.tur === state.tur ? state.oduller.length - 1 : null;
  const asama = paylasilan ?? state.oduller.length;
  if (asama > 2) return state;
  const once = paylasilan === null ? [] : (last?.kim ?? []);
  const yeni = kartli(state).filter((o) => kalan(o, asama) === 0 && !once.some((k) => k.id === o.id));
  if (yeni.length === 0) return state;
  const kim = [...once, ...yeni.map(({ id, ad }) => ({ id, ad }))];
  const odul = bol(state, asama, kim);
  return {
    ...state,
    oduller: paylasilan === null ? [...state.oduller, odul] : state.oduller.map((o, i) => (i === asama ? odul : o)),
    deadline: paylasilan === null ? Math.max(state.deadline ?? 0, now + KUTLAMA_MS) : state.deadline,
  };
}

function bitir(state: TombalaState, son: TombalaEnd): TombalaState {
  return { ...ode(state), phase: 'bitti', son, deadline: null };
}

/** The game cannot go on: what is left in the pot goes back, by the card. */
export function tombalaStop(state: TombalaState): TombalaState {
  if (state.phase === 'bitti') return state;
  if (state.phase === 'sec') return { ...state, phase: 'bitti', son: 'yarim', deadline: null };
  const s = ode(state);
  const kalanPul = kasa(s, 2) - (s.oduller[2] ? s.oduller[2].pul * s.oduller[2].kim.length : 0);
  const alanlar = kartli(s);
  const kart = alanlar.reduce((sum, o) => sum + o.kartlar.length, 0);
  if (kalanPul <= 0 || kart === 0) return bitir(s, 'yarim');
  const iade = Object.fromEntries(alanlar.map((o) => [o.id, Math.floor((kalanPul * o.kartlar.length) / kart)]));
  return bitir(hareket(s, 'iade', iade), 'yarim');
}

function basla(state: TombalaState, now: number): TombalaState {
  const alan = state.oyuncular.filter((o) => o.muhur !== null && o.kartlar.length > 0);
  if (alan.length < 2) return state;
  const kart = alan.reduce((sum, o) => sum + o.kartlar.length, 0);
  const s: TombalaState = {
    ...state,
    phase: 'karma',
    pot: kart * KART_PULU,
    // Cards somebody took but did not buy go back into the deck.
    oyuncular: state.oyuncular.map((o) => (o.muhur === null ? { ...o, kartlar: [], isaretler: [] } : { ...o, isaretler: o.kartlar.map(() => 0) })),
    enErken: now + KARMA_MS,
    deadline: now + SIR_MS,
  };
  return hareket(s, 'kart', Object.fromEntries(alan.map((o) => [o.id, -o.kartlar.length * KART_PULU])));
}

function cek(state: TombalaState, now: number): TombalaState {
  const s = ode(state);
  // Somebody who covered an old number late may be ahead already; they win as this tile lands.
  return bak({ ...s, phase: 'cek', cekilen: s.cekilen + 1, tur: s.tur + 1, deadline: now + s.settings.hiz * 1000 }, now);
}

/** All secrets are here (or their time is up): the order of the tiles is settled. */
function torbayiKar(state: TombalaState): TombalaState {
  return { ...state, sira: torbaSirasi(state.sirlar), deadline: state.enErken };
}

export function tombalaReduce(state: TombalaState, action: TombalaAction & { playerId: PlayerId }, ctx: GameCtx): TombalaState {
  const id = action.playerId;
  const ben = oyuncuOf(state, id);
  if (!ben) return state;
  switch (action.t) {
    case 'sec': {
      if (state.phase !== 'sec' || ben.muhur !== null) return state;
      if (!action.al) return ben.kartlar.includes(action.no) ? degistir(state, id, { kartlar: ben.kartlar.filter((n) => n !== action.no) }) : state;
      if (ben.kartlar.length >= EN_COK_KART || !kartOf(action.no) || sahibi(state, action.no)) return state;
      return degistir(state, id, { kartlar: [...ben.kartlar, action.no] });
    }
    case 'hazir':
      return state.phase === 'sec' && ben.kartlar.length > 0 && ben.muhur === null ? degistir(state, id, { muhur: action.muhur }) : state;
    case 'vazgec':
      return state.phase === 'sec' && ben.muhur !== null ? degistir(state, id, { muhur: null }) : state;
    case 'basla':
      return state.phase === 'sec' && id === state.kurucu ? basla(state, ctx.now) : state;
    case 'sir': {
      if (state.phase !== 'karma' || state.sira.length > 0 || state.sirlar[id] !== undefined || ben.muhur === null || nameOf(action.sir) !== ben.muhur) return state;
      const s: TombalaState = { ...state, sirlar: { ...state.sirlar, [id]: action.sir } };
      return kartli(s).every((o) => s.sirlar[o.id] !== undefined) ? torbayiKar(s) : s;
    }
    case 'koy':
      return koy(state, ben, action.no, action.sayi, ctx.now);
    case 'laf': {
      if (state.phase === 'bitti' || ctx.now - (state.sonLaf[id] ?? -Infinity) < LAF_MS) return state;
      const soz: Soz = { n: (state.laflar.at(-1)?.n ?? 0) + 1, kim: id, ad: ben.ad, id: action.id, ...(action.sayi === undefined ? {} : { sayi: action.sayi }) };
      return { ...state, laflar: [...state.laflar, soz].slice(-LAF_SAYISI), sonLaf: { ...state.sonLaf, [id]: ctx.now } };
    }
  }
}

function koy(state: TombalaState, ben: Oyuncu, no: number, sayi: number, now: number): TombalaState {
  const yer = ben.kartlar.indexOf(no);
  const bit = kartOf(no)?.sayilar.indexOf(sayi) ?? -1;
  const isaret = ben.isaretler[yer];
  const ceza = state.cezalar[ben.id];
  if (state.phase !== 'cek' || isaret === undefined || bit < 0 || isaret & (1 << bit) || now < (ceza?.kadar ?? 0)) return state;
  if (state.oduller.length === 3 && state.oduller[2]?.tur !== state.tur) return state;
  if (!state.sira.slice(0, state.cekilen).includes(sayi)) {
    return { ...state, cezalar: { ...state.cezalar, [ben.id]: { kadar: now + CEZA_MS, sayi, n: (ceza?.n ?? 0) + 1 } } };
  }
  const isaretler = ben.isaretler.map((m, i) => (i === yer ? m | (1 << bit) : m) & DOLU);
  return bak(degistir(state, ben.id, { isaretler }), now);
}

/** "Turu atla": closes the sale, or brings the next tile right away. On a TV table it is the way to start. */
export function tombalaSkip(state: TombalaState, now: number): TombalaState {
  if (state.phase === 'sec') return basla(state, now);
  // A win keeps its moment, and the opened secrets are waited for.
  if (state.phase !== 'cek' || state.arama || state.oduller.at(-1)?.tur === state.tur) return state;
  return tombalaTick({ ...state, deadline: now }, now);
}

export function tombalaTick(state: TombalaState, now: number): TombalaState {
  if (state.deadline === null || now < state.deadline) return state;
  if (state.phase === 'karma') return state.sira.length === 0 ? torbayiKar(state) : cek(state, now);
  if (state.phase !== 'cek') return state;
  if (state.oduller.length === 3) return bitir(state, 'tombala');
  if (state.cekilen < 90) return cek(state, now);
  // The bag is empty: one last look for forgotten numbers, then the fullest card takes the tombala.
  if (state.odenen < state.oduller.length || !state.arama) {
    return bak({ ...ode(state), arama: true, tur: state.tur + 1, deadline: now + SON_ARAMA_MS }, now);
  }
  return torbaBitti(state);
}

function torbaBitti(state: TombalaState): TombalaState {
  let s = state;
  while (s.oduller.length < 3) {
    const asama = s.oduller.length;
    const en = Math.min(...kartli(s).map((o) => kalan(o, asama)));
    const kim = kartli(s)
      .filter((o) => kalan(o, asama) === en)
      .map(({ id, ad }) => ({ id, ad }));
    s = ode({ ...s, oduller: [...s.oduller, bol(s, asama, kim)] });
  }
  return { ...s, phase: 'bitti', son: 'torba', deadline: null };
}

export function tombalaPublic(s: TombalaState): TombalaPublic {
  return {
    phase: s.phase,
    kurucu: s.kurucu,
    oyuncular: s.oyuncular,
    settings: s.settings,
    pot: s.pot,
    oduller: s.oduller,
    cekilen: s.cekilen,
    tur: s.tur,
    arama: s.arama,
    laflar: s.laflar,
    deadline: s.deadline,
    son: s.son,
    taslar: s.sira.slice(Math.max(0, s.cekilen - GORUNEN), s.cekilen).reverse(),
    paylar: paylar(s.pot),
    acik: s.phase === 'bitti' ? { sirlar: s.sirlar, sira: s.sira.slice(0, s.cekilen) } : null,
  };
}

export const tombalaPrivate = (s: TombalaState, id: PlayerId): TombalaPrivate => s.cezalar[id] ?? null;

/** For the kara tahta, in the same proportions as the pot. */
const PUANLAR = [200, 300, 500] as const;
export function tombalaScores(s: TombalaState): Record<PlayerId, number> {
  return Object.fromEntries(s.oyuncular.map((o) => [o.id, s.oduller.reduce((sum, odul, i) => sum + (odul.kim.some((k) => k.id === o.id) ? (PUANLAR[i] ?? 0) : 0), 0)]));
}

/** What one player won in this game. */
export const kazanc = (s: Pick<Ortak, 'oduller'>, id: PlayerId): number => s.oduller.reduce((sum, o) => sum + (o.kim.some((k) => k.id === id) ? o.pul : 0), 0);

export const adlar = (list: readonly { ad: string }[]): string => (list.length < 2 ? (list[0]?.ad ?? '') : `${list.slice(0, -1).map((k) => k.ad).join(', ')} ve ${list.at(-1)?.ad ?? ''}`);
