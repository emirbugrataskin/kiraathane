/**
 * Okey tiles and what they form. A tile is a number: two copies of 1–13 in four colours, then the
 * two false jokers, which stand for the okey tile. The okey itself is wild.
 */
export const RENKLER = ['sari', 'kirmizi', 'mavi', 'siyah'] as const;
export type Renk = (typeof RENKLER)[number];
export const RENK_ADI: Record<Renk, string> = { sari: 'Sarı', kirmizi: 'Kırmızı', mavi: 'Mavi', siyah: 'Siyah' };

export const isSahte = (tas: number): boolean => tas >= 104;
/** Colour (0–3) and number of a printed tile. */
export interface Yuz {
  renk: number;
  sayi: number;
}
export const yuzOf = (tas: number): Yuz => ({ renk: Math.floor((tas % 52) / 13), sayi: (tas % 13) + 1 });
export const tasOf = (renk: number, sayi: number, copy = 0): number => copy * 52 + renk * 13 + sayi - 1;

/** The okey is one above the tile turned up; after 13 comes 1. */
export function okeyOf(gosterge: number): Yuz {
  const { renk, sayi } = yuzOf(gosterge);
  return { renk, sayi: (sayi % 13) + 1 };
}
export const isOkey = (tas: number, okey: Yuz): boolean => !isSahte(tas) && yuzOf(tas).renk === okey.renk && yuzOf(tas).sayi === okey.sayi;
/** What a tile counts as; null is wild. */
export const degerOf = (tas: number, okey: Yuz): Yuz | null => (isSahte(tas) ? okey : isOkey(tas, okey) ? null : yuzOf(tas));
export function tasAdi(tas: number): string {
  if (isSahte(tas)) return 'Sahte okey';
  const { renk, sayi } = yuzOf(tas);
  return `${RENK_ADI[RENKLER[renk] ?? 'sari']} ${sayi}`;
}

export interface Per {
  tur: 'seri' | 'ayni' | 'cift';
  /** Sum of the numbers, an okey counting as the tile it stands for. */
  deger: number;
}

/** A run laid out left to right; `donus` also allows 12-13-1. */
function seri(faces: readonly (Yuz | null)[], donus: boolean): Per | null {
  if (faces.length < 3 || faces.length > 13) return null;
  const at = faces.findIndex((f) => f !== null);
  const real = faces[at];
  if (!real) return null;
  const last = donus ? 14 : 13;
  // A one can also be the tile after thirteen.
  const starts = [real.sayi - at, ...(donus && real.sayi === 1 ? [14 - at] : [])];
  for (const start of starts) {
    if (start < 1 || start + faces.length - 1 > last) continue;
    if (faces.every((f, i) => f === null || (f.renk === real.renk && (f.sayi === start + i || (f.sayi === 1 && start + i === 14 && i > 0))))) {
      const deger = faces.reduce((sum: number, _, i) => sum + (start + i === 14 ? 1 : start + i), 0);
      return { tur: 'seri', deger };
    }
  }
  return null;
}

/** The same number in different colours. */
function ayni(faces: readonly (Yuz | null)[]): Per | null {
  if (faces.length !== 3 && faces.length !== 4) return null;
  const real = faces.filter((f) => f !== null);
  const sayi = real[0]?.sayi;
  if (sayi === undefined || !real.every((f) => f.sayi === sayi) || new Set(real.map((f) => f.renk)).size !== real.length) return null;
  return { tur: 'ayni', deger: sayi * faces.length };
}

/** What these tiles form as they lie, or null. Two are a pair, three or more a run or a set. */
export function perOf(taslar: readonly number[], okey: Yuz, donus: boolean): Per | null {
  const faces = taslar.map((t) => degerOf(t, okey));
  if (faces.length === 2) {
    const [a, b] = faces;
    if (a && b && (a.renk !== b.renk || a.sayi !== b.sayi)) return null;
    return { tur: 'cift', deger: 2 * ((a ?? b)?.sayi ?? 0) };
  }
  const run = seri(faces, donus);
  const set = ayni(faces);
  return run && set ? (run.deger >= set.deger ? run : set) : (run ?? set);
}

/** Where a tile can be added to a group on the table, or null: at its start or its end. */
export function islenir(per: readonly number[], tas: number, okey: Yuz): 'bas' | 'son' | null {
  if (per.length < 3) return null;
  if (perOf([...per, tas], okey, false)) return 'son';
  return perOf([tas, ...per], okey, false) ? 'bas' : null;
}

/** One stretch of the rack that forms something: positions `from` up to `to`. */
export interface Parca {
  from: number;
  to: number;
  per: Per;
}

/**
 * Reads tiles lying side by side: the split into groups worth most (`points`), or covering most
 * tiles. Runs may lie either way round.
 */
export function okuSira(taslar: readonly number[], okey: Yuz, how: { cift: boolean; donus: boolean; points: boolean }): Parca[] {
  const best: { score: number; parts: Parca[] }[] = [{ score: 0, parts: [] }];
  for (let to = 1; to <= taslar.length; to++) {
    let top = best[to - 1] ?? { score: 0, parts: [] };
    for (let from = Math.max(0, to - (how.cift ? 2 : 13)); from <= to - (how.cift ? 2 : 3); from++) {
      const some = taslar.slice(from, to);
      const per = perOf(some, okey, how.donus) ?? perOf([...some].reverse(), okey, how.donus);
      if (!per) continue;
      const before = best[from] ?? { score: 0, parts: [] };
      const score = before.score + (how.points ? per.deger : to - from);
      if (score > top.score) top = { score, parts: [...before.parts, { from, to, per }] };
    }
    best.push(top);
  }
  return best.at(-1)?.parts ?? [];
}
/** The tiles of a group in the order they are laid down. */
export const duzgun = <T extends { tas: number }>(some: readonly T[], okey: Yuz, donus: boolean): T[] => (perOf(some.map((x) => x.tas), okey, donus) ? [...some] : [...some].reverse());

/**
 * The best groups in a hand, for the "arrange" buttons: worth most, or covering most tiles. Goes
 * through the tiles from low to high; each is left out or taken into a group that starts with it.
 */
export function enIyi(el: readonly number[], okey: Yuz, how: { donus: boolean; points: boolean }): number[][] {
  const bins = Array.from({ length: 52 }, (): number[] => []);
  const wild: number[] = [];
  for (const tas of el) {
    const face = degerOf(tas, okey);
    // By number first: groups then only reach a little ahead.
    if (face) bins[(face.sayi - 1) * 4 + face.renk]?.push(tas);
    else wild.push(tas);
  }
  const left = bins.map((b) => b.length);
  /** A group as bins, -1 for a wild one. */
  type Grup = number[];
  const memo = new Map<string, { score: number; groups: Grup[] }>();
  const last = how.donus ? 14 : 13;
  const binAt = (renk: number, sayi: number) => ((sayi === 14 ? 1 : sayi) - 1) * 4 + renk;

  function starts(bin: number, jokers: number): Grup[] {
    const renk = bin % 4;
    const sayi = Math.floor(bin / 4) + 1;
    const out: Grup[] = [];
    for (const own of sayi === 1 && last === 14 ? [1, 14] : [sayi]) {
      for (let start = Math.max(1, own - (own === 14 ? 4 : jokers)); start <= own; start++) {
        for (let len = 3; len <= 5; len++) {
          if (start + len - 1 > last || start + len - 1 < own || (own === 14 && start + len - 1 !== 14)) continue;
          let used = 0;
          const run: Grup = [];
          for (let n = start; n < start + len; n++) {
            const b = binAt(renk, n);
            const have = n === own || (b > bin && (left[b] ?? 0) > 0);
            if (!have) used++;
            run.push(have ? b : -1);
          }
          if (used <= jokers) out.push(run);
        }
      }
    }
    const others = [renk + 1, renk + 2, renk + 3].filter((r) => r < 4 && (left[(sayi - 1) * 4 + r] ?? 0) > 0).map((r) => (sayi - 1) * 4 + r);
    for (let mask = 0; mask < 1 << others.length; mask++) {
      const set = [bin, ...others.filter((_, i) => mask & (1 << i))];
      for (const size of [3, 4]) {
        const need = size - set.length;
        if (need >= 0 && need <= jokers) out.push([...set, ...Array<number>(need).fill(-1)]);
      }
    }
    return out;
  }
  const worth = (g: Grup): number => {
    if (!how.points) return g.length;
    const at = g.findIndex((b) => b >= 0);
    const first = g[at] ?? 0;
    const second = g.find((b, i) => i > at && b >= 0);
    const sayi = Math.floor(first / 4) + 1;
    const same = second === undefined ? g.length - at < 3 : Math.floor(second / 4) === Math.floor(first / 4);
    return same ? sayi * g.length : g.reduce((sum: number, _, i) => sum + sayi - at + i, 0);
  };

  function solve(from: number, jokers: number): { score: number; groups: Grup[] } {
    let bin = from;
    while (bin < 52 && !left[bin]) bin++;
    if (bin >= 52) return { score: 0, groups: [] };
    const key = `${bin}|${jokers}|${left.slice(bin).join('')}`;
    const known = memo.get(key);
    if (known) return known;
    left[bin] = (left[bin] ?? 0) - 1;
    let top = solve(bin, jokers);
    for (const g of starts(bin, jokers)) {
      const rest = g.filter((b) => b >= 0 && b !== bin);
      for (const b of rest) left[b] = (left[b] ?? 0) - 1;
      const then = solve(bin, jokers - g.filter((b) => b < 0).length);
      const score = then.score + worth(g);
      if (score > top.score) top = { score, groups: [g, ...then.groups] };
      for (const b of rest) left[b] = (left[b] ?? 0) + 1;
    }
    left[bin] = (left[bin] ?? 0) + 1;
    memo.set(key, top);
    return top;
  }
  return solve(0, wild.length).groups.map((g) => g.map((b) => (b < 0 ? wild.pop() : bins[b]?.pop()) ?? 0));
}

/** Pairs in a hand; okeys complete single tiles, the highest first. */
export function ciftler(el: readonly number[], okey: Yuz): number[][] {
  const by = new Map<number, number[]>();
  const wild: number[] = [];
  for (const tas of el) {
    const face = degerOf(tas, okey);
    if (!face) wild.push(tas);
    else by.set(face.renk * 13 + face.sayi, [...(by.get(face.renk * 13 + face.sayi) ?? []), tas]);
  }
  const out: number[][] = [];
  const single: number[] = [];
  for (const group of by.values()) {
    if (group.length >= 2) out.push(group.slice(0, 2));
    if (group.length % 2) single.push(...group.slice(-1));
  }
  single.sort((a, b) => (degerOf(b, okey)?.sayi ?? 0) - (degerOf(a, okey)?.sayi ?? 0));
  for (const w of wild) {
    const mate = single.shift();
    if (mate !== undefined) out.push([mate, w]);
  }
  return out;
}
