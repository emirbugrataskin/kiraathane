import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import { nameOf } from '../shared/kart/karma';
import type { PlayerId } from '../types';
import { DESTE, kalanKart, kartOf } from './deste';
import {
  CEZA_MS,
  EN_COK_KISI,
  GORUNEN,
  LAF_MS,
  kalan,
  KART_PULU,
  KUTLAMA_MS,
  kazanc,
  oyuncuOf,
  parseTombalaAction,
  paylar,
  sahibi,
  tombalaAddPlayer,
  tombalaInit,
  tombalaPrivate,
  tombalaPublic,
  tombalaReduce,
  tombalaScores,
  tombalaSkip,
  tombalaStop,
  tombalaTick,
  type TombalaAction,
  type TombalaState,
} from './logic';
import { lafMetni } from './laflar';
import { torbaSirasi, torbaTutuyor } from './torba';

const HIZ = 6000;
const kisi = (id: string) => ({ id, name: id.toUpperCase(), color: '#fff' });
const sirOf = (id: string) => nameOf(`sir ${id}`);
const muhurOf = (id: string) => nameOf(sirOf(id));

const kur = (...ids: string[]): TombalaState => tombalaInit({ now: 0, rng: createRng(1), players: ids.map(kisi), settings: { hiz: 6 }, content: { load: () => Promise.resolve(null) } });
const yap = (s: TombalaState, playerId: PlayerId, action: TombalaAction, now = 0) => tombalaReduce(s, { ...action, playerId }, { now, rng: createRng(1) });

/** Everybody buys the given cards and the first tile is about to come. */
function basla(kartlar: Record<PlayerId, number[]>): TombalaState {
  const ids = Object.keys(kartlar);
  let s = kur(...ids);
  for (const id of ids) {
    for (const no of kartlar[id] ?? []) s = yap(s, id, { t: 'sec', no, al: true });
    s = yap(s, id, { t: 'hazir', muhur: muhurOf(id) });
  }
  s = yap(s, ids[0] ?? '', { t: 'basla' });
  for (const id of ids) s = yap(s, id, { t: 'sir', sir: sirOf(id) });
  return s;
}

/** The next tile, as time passes. */
function tas(s: TombalaState): { s: TombalaState; now: number; n: number } {
  const now = s.deadline ?? 0;
  const next = tombalaTick(s, now);
  return { s: next, now, n: next.sira[next.cekilen - 1] ?? 0 };
}

function kapat(s: TombalaState, id: PlayerId, n: number, now: number): TombalaState {
  let next = s;
  for (const no of oyuncuOf(s, id)?.kartlar ?? []) if (kartOf(no)?.sayilar.includes(n)) next = yap(next, id, { t: 'koy', no, sayi: n }, now);
  return next;
}

const toplam = (s: TombalaState) => s.hareketler.reduce((sum, h) => sum + Object.values(h.pul).reduce((a, b) => a + b, 0), 0);

function oyna(s: TombalaState, dikkat: (id: PlayerId, n: number) => boolean = () => true): TombalaState {
  let state = s;
  for (let i = 0; i < 400 && state.phase !== 'bitti'; i++) {
    const t = tas(state);
    state = t.s;
    if (state.phase === 'cek') for (const o of state.oyuncular) if (dikkat(o.id, t.n)) state = kapat(state, o.id, t.n, t.now);
  }
  return state;
}

describe('buying cards', () => {
  it('gives a card to whoever takes it first, three at most', () => {
    let s = kur('a', 'b');
    s = yap(s, 'a', { t: 'sec', no: 7, al: true });
    expect(yap(s, 'b', { t: 'sec', no: 7, al: true })).toBe(s);
    expect(sahibi(s, 7)?.id).toBe('a');
    for (const no of [8, 9]) s = yap(s, 'a', { t: 'sec', no, al: true });
    expect(yap(s, 'a', { t: 'sec', no: 10, al: true })).toBe(s);
    s = yap(s, 'a', { t: 'sec', no: 7, al: false });
    s = yap(s, 'b', { t: 'sec', no: 7, al: true });
    expect(sahibi(s, 7)?.id).toBe('b');
  });

  it('starts when the owner says so, with two buyers, and returns what was not bought', () => {
    let s = kur('a', 'b', 'c');
    for (const [id, no] of [['a', 1], ['b', 2], ['c', 3]] as const) s = yap(s, id, { t: 'sec', no, al: true });
    s = yap(s, 'a', { t: 'hazir', muhur: muhurOf('a') });
    expect(yap(s, 'a', { t: 'basla' })).toBe(s);
    s = yap(s, 'b', { t: 'hazir', muhur: muhurOf('b') });
    expect(yap(s, 'a', { t: 'sec', no: 9, al: true })).toBe(s);
    expect(yap(s, 'b', { t: 'basla' })).toBe(s);
    s = yap(s, 'a', { t: 'basla' });
    expect(s.phase).toBe('karma');
    expect(s.pot).toBe(2 * KART_PULU);
    expect(oyuncuOf(s, 'c')?.kartlar).toEqual([]);
    expect(s.hareketler).toEqual([{ ne: 'kart', pul: { a: -2, b: -2 } }]);
  });

  it('seats twenty people with three cards each', () => {
    const s = basla(Object.fromEntries(Array.from({ length: EN_COK_KISI }, (_, i) => [`p${i}`, [i * 3 + 1, i * 3 + 2, i * 3 + 3]])));
    expect(s.pot).toBe(120);
    const son = oyna(s);
    expect(son.son).toBe('tombala');
    expect(JSON.stringify(tombalaPublic(son)).length).toBeLessThan(6000);
  });
});

describe('the bag', () => {
  it('is settled by the secrets of everybody, checked against their seals', () => {
    let s = kur('a', 'b');
    for (const [id, no] of [['a', 1], ['b', 2]] as const) s = yap(yap(s, id, { t: 'sec', no, al: true }), id, { t: 'hazir', muhur: muhurOf(id) });
    s = yap(s, 'a', { t: 'basla' });
    s = yap(s, 'a', { t: 'sir', sir: sirOf('a') });
    expect(yap(s, 'b', { t: 'sir', sir: sirOf('x') })).toBe(s);
    expect(s.sira).toEqual([]);
    s = yap(s, 'b', { t: 'sir', sir: sirOf('b') });
    expect([...s.sira].sort((x, y) => x - y)).toEqual(Array.from({ length: 90 }, (_, i) => i + 1));
    expect(s.sira).toEqual(torbaSirasi({ b: sirOf('b'), a: sirOf('a') }));
    expect(torbaSirasi({ a: sirOf('a'), b: sirOf('c') })).not.toEqual(s.sira);
  });

  it('does not wait for ever for a secret', () => {
    let s = kur('a', 'b');
    for (const [id, no] of [['a', 1], ['b', 2]] as const) s = yap(yap(s, id, { t: 'sec', no, al: true }), id, { t: 'hazir', muhur: muhurOf(id) });
    s = yap(yap(s, 'a', { t: 'basla' }), 'a', { t: 'sir', sir: sirOf('a') });
    s = tas(s).s;
    expect(s.sira).toHaveLength(90);
    expect(tas(s).s.cekilen).toBe(1);
  });

  it('never tells which tiles came earlier or come next, until the end, when all can check', () => {
    let s = basla({ a: [1], b: [2] });
    for (let i = 0; i < 10; i++) s = tas(s).s;
    const pub = tombalaPublic(s);
    expect(pub.taslar).toEqual(s.sira.slice(10 - GORUNEN, 10).reverse());
    expect(pub.acik).toBeNull();
    expect(JSON.stringify(pub)).not.toContain(sirOf('a'));
    const son = tombalaPublic(oyna(s));
    const muhurler = { a: muhurOf('a'), b: muhurOf('b') };
    expect(torbaTutuyor(muhurler, son.acik?.sirlar ?? {}, son.acik?.sira ?? [])).toBe(true);
    expect(torbaTutuyor({ ...muhurler, b: muhurOf('x') }, son.acik?.sirlar ?? {}, son.acik?.sira ?? [])).toBe(false);
    expect(torbaTutuyor(muhurler, son.acik?.sirlar ?? {}, [...(son.acik?.sira ?? [])].reverse())).toBe(false);
  });
});

describe('covering numbers', () => {
  it('counts only what is covered, and a forgotten number can be covered much later', () => {
    let s = basla({ a: [1], b: [2] });
    const nums = kartOf(1)?.sayilar ?? [];
    let kacan = 0;
    let t = tas(s);
    while (kacan === 0) {
      t = tas(t.s);
      if (nums.includes(t.n)) kacan = t.n;
    }
    for (let i = 0; i < 10; i++) t = tas(t.s);
    s = t.s;
    expect(tombalaPublic(s).taslar).not.toContain(kacan);
    expect(oyuncuOf(s, 'a')?.isaretler).toEqual([0]);
    s = kapat(s, 'a', kacan, t.now);
    expect(oyuncuOf(s, 'a')?.isaretler).toEqual([1 << nums.indexOf(kacan)]);
    expect(kapat(s, 'a', kacan, t.now)).toBe(s);
  });

  it('holds the hand of whoever taps a number that has not come out', () => {
    const t = tas(basla({ a: [1], b: [2] }));
    const nums = kartOf(1)?.sayilar ?? [];
    const [x, y] = nums.filter((n) => n !== t.n);
    let s = yap(t.s, 'a', { t: 'koy', no: 1, sayi: x ?? 0 }, t.now);
    expect(tombalaPrivate(s, 'a')).toEqual({ kadar: t.now + CEZA_MS, sayi: x, n: 1 });
    expect(tombalaPrivate(s, 'b')).toBeNull();
    expect(yap(s, 'a', { t: 'koy', no: 1, sayi: y ?? 0 }, t.now + 100)).toBe(s);
    s = yap(s, 'a', { t: 'koy', no: 1, sayi: y ?? 0 }, t.now + CEZA_MS);
    expect(tombalaPrivate(s, 'a')?.n).toBe(2);
    expect(oyuncuOf(s, 'a')?.isaretler).toEqual([0]);
    expect(yap(t.s, 'b', { t: 'koy', no: 1, sayi: t.n }, t.now)).toBe(t.s);
  });
});

describe('the stages', () => {
  it('pays çinko, ikinci çinko and tombala in order, and all of the pot', () => {
    for (let i = 0; i < 20; i++) {
      const son = oyna(basla({ [`a${i}`]: [1, 2], [`b${i}`]: [3, 4, 5], [`c${i}`]: [6] }));
      expect(son.son).toBe('tombala');
      expect(son.oduller).toHaveLength(3);
      const [x, y, z] = son.oduller.map((o) => o.tur);
      expect(x).toBeLessThan(y ?? 0);
      expect(y).toBeLessThan(z ?? 0);
      expect(son.hareketler.map((h) => h.ne)).toEqual(['kart', 'cinko', 'ikinci', 'tombala']);
      // Only what cannot be split evenly is left over.
      expect(toplam(son)).toBeLessThanOrEqual(0);
      expect(toplam(son)).toBeGreaterThan(-(son.oduller[2]?.kim.length ?? 1));
      const puan = (son.oduller[0]?.kim.length ?? 0) * 200 + (son.oduller[1]?.kim.length ?? 0) * 300 + (son.oduller[2]?.kim.length ?? 0) * 500;
      expect(Object.values(tombalaScores(son)).reduce((a, b) => a + b, 0)).toBe(puan);
    }
  });

  it('shares a stage between those who complete it on the same tile, and only them', () => {
    let s = basla({ a: [1], b: [2], c: [3] });
    s = tas(s).s;
    const satir = 0b11111;
    const nearly = (id: string) => s.oyuncular.map((o) => (o.id === id ? { ...o, isaretler: [satir] } : o));
    // Two rows filled by hand: the next covering of each is what completes them.
    s = { ...s, sira: [...new Set([kartOf(1)?.sayilar[5] ?? 0, kartOf(2)?.sayilar[5] ?? 0, ...s.sira])], cekilen: 2, tur: 2, oyuncular: nearly('a') };
    const now = 50_000;
    s = yap(s, 'a', { t: 'koy', no: 1, sayi: kartOf(1)?.sayilar[5] ?? 0 }, now);
    expect(s.oduller[0]).toMatchObject({ kim: [{ id: 'a' }], pul: 1 });
    expect(s.deadline).toBeGreaterThanOrEqual(now + KUTLAMA_MS);
    s = { ...s, pot: 20, oyuncular: nearly('b') };
    s = yap(s, 'b', { t: 'koy', no: 2, sayi: kartOf(2)?.sayilar[5] ?? 0 }, now + 10);
    expect(s.oduller[0]).toMatchObject({ kim: [{ id: 'a' }, { id: 'b' }], pul: 2 });
    expect(s.hareketler.map((h) => h.ne)).toEqual(['kart']);
    s = tas(s).s;
    expect(s.hareketler.at(-1)).toEqual({ ne: 'cinko', pul: { a: 2, b: 2 } });
  });

  it('gives the tombala to the fullest card when the bag is empty and nobody finds the rest', () => {
    const son = oyna(basla({ a: [1], b: [2] }), (id, n) => id === 'a' && n % 5 !== 0);
    expect(son.cekilen).toBe(90);
    expect(son.son).toBe('torba');
    expect(son.oduller.map((o) => o.kim.map((k) => k.id))).toEqual([['a'], ['a'], ['a']]);
    expect(kazanc(son, 'a')).toBe(4);
    expect(toplam(son)).toBe(0);
  });

  it('lets forgotten numbers win after the last tile', () => {
    let s = basla({ a: [1], b: [2] });
    while (s.cekilen < 90) s = tas(s).s;
    let t = tas(s);
    expect(t.s.arama).toBe(true);
    s = t.s;
    for (const n of kartOf(1)?.sayilar ?? []) s = kapat(s, 'a', n, t.now);
    expect(s.oduller).toHaveLength(1);
    while (s.phase !== 'bitti') {
      t = tas(s);
      s = t.s;
    }
    expect(s.son).toBe('tombala');
    expect(s.oduller).toHaveLength(3);
    expect(toplam(s)).toBe(0);
  });
});

describe('coming and going', () => {
  it('lets latecomers in for the next game', () => {
    const s = tombalaAddPlayer(basla({ a: [1], b: [2] }), kisi('c'));
    expect(yap(s, 'c', { t: 'sec', no: 9, al: true })).toBe(s);
    expect(tombalaAddPlayer(s, kisi('c'))).toBe(s);
  });

  it('gives the pot back by the card when the game is stopped', () => {
    const s = tombalaStop(basla({ a: [1, 2, 3], b: [4] }));
    expect(s.hareketler.at(-1)).toEqual({ ne: 'iade', pul: { a: 6, b: 2 } });
    expect(tombalaStop(s)).toBe(s);
    expect(tombalaStop(kur('a')).hareketler).toEqual([]);
  });
});

describe('turu atla', () => {
  it('closes the sale without the player who opened the table, once two have bought', () => {
    let s = kur('a', 'b', 'c');
    expect(tombalaSkip(s, 0)).toBe(s);
    for (const [id, no] of [['b', 1], ['c', 2]] as const) s = yap(yap(s, id, { t: 'sec', no, al: true }), id, { t: 'hazir', muhur: muhurOf(id) });
    expect(tombalaSkip(s, 0).phase).toBe('karma');
  });

  it('brings the next tile, but does not cut a win short', () => {
    const s = tas(basla({ a: [1], b: [2] })).s;
    expect(tombalaSkip(s, 20_000)).toMatchObject({ cekilen: 2, deadline: 20_000 + HIZ });
    const kazanan = { ...s, oduller: [{ kim: [{ id: 'a', ad: 'A' }], pul: 1, tur: s.tur }] };
    expect(tombalaSkip(kazanan, 20_000)).toBe(kazanan);
  });
});

describe('ready-made lines', () => {
  it('keeps the last few, one per person at a time', () => {
    let s = yap(kur('a', 'b'), 'a', { t: 'laf', id: 'cekildi', sayi: 52 }, 100);
    expect(yap(s, 'a', { t: 'laf', id: 'tek' }, 100 + LAF_MS - 1)).toBe(s);
    s = yap(s, 'b', { t: 'laf', id: 'kapat', sayi: 52 }, 200);
    expect(tombalaPublic(s).laflar).toEqual([
      { n: 1, kim: 'a', ad: 'A', id: 'cekildi', sayi: 52 },
      { n: 2, kim: 'b', ad: 'B', id: 'kapat', sayi: 52 },
    ]);
    for (let i = 1; i < 9; i++) s = yap(s, 'a', { t: 'laf', id: 'tek' }, 10_000 * i);
    expect(s.laflar).toHaveLength(4);
    expect(yap(s, 'x', { t: 'laf', id: 'tek' }, 999_999)).toBe(s);
  });

  it('lets nobody write their own', () => {
    expect(parseTombalaAction({ t: 'laf', id: 'merhaba' })).toBeNull();
    expect(parseTombalaAction({ t: 'laf', id: 'toString' })).toBeNull();
    expect(parseTombalaAction({ t: 'laf', id: 'cekildi', sayi: '<b>' })).toEqual({ t: 'laf', id: 'cekildi' });
    expect(parseTombalaAction({ t: 'laf', id: 'tek', sayi: 5 })).toEqual({ t: 'laf', id: 'tek' });
    expect(lafMetni('cekildi', 52)).toBe('52 çekildi mi?');
    expect(lafMetni('kapat')).toBe('Çekildi, kapat!');
  });
});

describe('small print', () => {
  it('splits the pot without losing any', () => {
    expect(paylar(0)).toEqual([0, 0, 0]);
    expect(paylar(4)).toEqual([1, 1, 2]);
    expect(paylar(28)).toEqual([5, 8, 15]);
    expect(paylar(62)).toEqual([12, 18, 32]);
  });

  it('drops actions that make no sense', () => {
    const bad: unknown[] = [null, {}, { t: 'sec', no: 0, al: true }, { t: 'sec', no: 73, al: true }, { t: 'sec', no: 1 }, { t: 'hazir', muhur: 'x' }, { t: 'koy', no: 1, sayi: 91 }, { t: 'koy', no: 1.5, sayi: 3 }, { t: 'sir' }];
    for (const raw of bad) expect(parseTombalaAction(raw)).toBeNull();
    expect(parseTombalaAction({ t: 'koy', no: 1, sayi: 33, x: 1 })).toEqual({ t: 'koy', no: 1, sayi: 33 });
  });

  it('counts what is missing on the best card', () => {
    expect(kalanKart(0, 0)).toBe(5);
    expect(kalanKart(0b111100000, 0)).toBe(1);
    expect(kalanKart(0b111100000, 1)).toBe(6);
    expect(kalan({ id: 'a', ad: 'A', kartlar: [1, 2], isaretler: [0, 0b11111], muhur: null }, 2)).toBe(10);
  });

  it('keeps time', () => {
    const t = tas(basla({ a: [1], b: [2] }));
    expect(t.s.deadline).toBe(t.now + HIZ);
    expect(tombalaTick(t.s, t.now + HIZ - 1)).toBe(t.s);
  });
});

describe('the deck', () => {
  it('follows the rules of the 90-number game', () => {
    expect(DESTE).toHaveLength(72);
    expect(new Set(DESTE.map((k) => [...k.sayilar].sort((a, b) => a - b).join())).size).toBe(72);
    for (const k of DESTE) {
      expect(k.sayilar).toHaveLength(15);
      expect(new Set(k.sayilar).size).toBe(15);
      for (const row of k.satirlar) expect(row.filter((n) => n !== null)).toHaveLength(5);
      for (let c = 0; c < 9; c++) {
        const col = k.satirlar.map((row) => row[c] ?? null).filter((n) => n !== null);
        expect(col.length).toBeGreaterThan(0);
        expect(col).toEqual([...col].sort((a, b) => a - b));
      }
    }
    for (let i = 0; i < 72; i += 6) expect(new Set(DESTE.slice(i, i + 6).flatMap((k) => k.sayilar)).size).toBe(90);
  });

  it('is balanced: no two cards are nearly alike', () => {
    const shared = (a: readonly number[], b: readonly number[]) => a.filter((n) => b.includes(n)).length;
    const rows = DESTE.map((k) => [0, 5, 10].map((i) => k.sayilar.slice(i, i + 5)));
    for (let i = 0; i < 72; i++)
      for (let j = i + 1; j < 72; j++) {
        expect(shared(DESTE[i]?.sayilar ?? [], DESTE[j]?.sayilar ?? [])).toBeLessThanOrEqual(4);
        for (const r of rows[i] ?? []) for (const q of rows[j] ?? []) expect(shared(r, q)).toBeLessThanOrEqual(2);
      }
  });
});
