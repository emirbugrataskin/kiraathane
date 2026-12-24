import { duzgun, okuSira, type Per, type Yuz } from './tas';

/** A player's rack: one place per slot, row after row, null where it is empty. */
export type Istaka = readonly (number | null)[];

/** Slots in a row and in all. A phone gets a third row for 101. */
export const COLS = { wide: { duz: 10, yuzbir: 15 }, phone: { duz: 10, yuzbir: 10 } } as const;
export const SLOTS = { duz: 20, yuzbir: 30 } as const;

/** The rack after the hand changed: gone tiles leave a gap, new ones go to the first gap from the right. */
export function esitle(raf: Istaka, el: readonly number[], size: number): Istaka {
  const out = Array.from({ length: size }, (_, i) => {
    const p = raf[i] ?? null;
    return p !== null && el.includes(p) ? p : null;
  });
  for (const p of el) if (!out.includes(p)) out[out.lastIndexOf(null)] = p;
  return out;
}

/** Puts a tile into a slot; tiles in the way move over towards the nearest gap in the row. */
export function tasi(raf: Istaka, cols: number, p: number, to: number): Istaka {
  const from = raf.indexOf(p);
  if (from < 0 || from === to || to < 0 || to >= raf.length) return raf;
  const out = [...raf];
  out[from] = null;
  if (out[to] === null) {
    out[to] = p;
    return out;
  }
  const start = Math.floor(to / cols) * cols;
  const end = Math.min(raf.length, start + cols);
  const gaps = out.flatMap((x, i) => (x === null && i >= start && i < end ? [i] : []));
  const gap = gaps.sort((a, b) => Math.abs(a - to) - Math.abs(b - to))[0];
  if (gap === undefined) {
    // A full row: the two tiles change places.
    out[from] = out[to] ?? null;
    out[to] = p;
    return out;
  }
  const step = gap > to ? -1 : 1;
  for (let i = gap; i !== to; i += step) out[i] = out[i + step] ?? null;
  out[to] = p;
  return out;
}

/** Lays groups out with a gap between them, never over the end of a row, and the rest after them. */
export function diz(groups: readonly (readonly number[])[], rest: readonly number[], cols: number, size: number): Istaka {
  const place = (gap: number): Istaka | null => {
    const out = Array<number | null>(size).fill(null);
    let at = 0;
    for (const g of groups) {
      if ((at % cols) + g.length > cols) at += cols - (at % cols);
      if (at + g.length > size) return null;
      for (const p of g) out[at++] = p;
      if (at % cols !== 0) at += gap;
    }
    const free = out.flatMap((x, i) => (x === null && i >= at ? [i] : []));
    const more = out.flatMap((x, i) => (x === null && i < at ? [i] : [])).reverse();
    const slots = [...free, ...more].slice(0, rest.length);
    if (slots.length < rest.length) return null;
    slots.forEach((slot, i) => {
      out[slot] = rest[i] ?? null;
    });
    return out;
  };
  return place(1) ?? place(0) ?? esitle([], [...groups.flat(), ...rest], size);
}

export interface RafPer {
  /** Places in the order they are laid down. */
  yerler: number[];
  per: Per;
}
/** The groups lying on the rack: neighbours in a row that form something. */
export function oku(raf: Istaka, cols: number, tasOf: (p: number) => number | null, okey: Yuz, how: { cift: boolean; donus: boolean; points: boolean }): RafPer[] {
  const out: RafPer[] = [];
  let line: { p: number; tas: number }[] = [];
  const flush = () => {
    for (const part of okuSira(line.map((x) => x.tas), okey, how)) {
      out.push({ yerler: duzgun(line.slice(part.from, part.to), okey, how.donus).map((x) => x.p), per: part.per });
    }
    line = [];
  };
  raf.forEach((p, i) => {
    if (i % cols === 0) flush();
    const tas = p === null ? null : tasOf(p);
    if (p === null || tas === null) flush();
    else line.push({ p, tas });
  });
  flush();
  return out;
}
