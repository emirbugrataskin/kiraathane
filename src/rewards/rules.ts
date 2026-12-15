import type { PlayerId } from '../games/types';
import { GAME_PUL, kupaForPlace, type IkramId, type KupaId } from './catalog';

/** One thing that happened at the table that changes somebody's kese. Kept by the host. */
export type LedgerEvent =
  | { n: number; t: 'oyun'; gameId: string; place: Record<PlayerId, number>; pul: Record<PlayerId, number> }
  | { n: number; t: 'turnuva'; games: number; place: Record<PlayerId, number>; kupa: Record<PlayerId, KupaId>; pul: Record<PlayerId, number> }
  | { n: number; t: 'ikram'; from: PlayerId; to: PlayerId; item: IkramId };

/** Competition ranking (1, 1, 3…) of the given scores, highest first. */
export function places(scores: Record<PlayerId, number>): Record<PlayerId, number> {
  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const out: Record<PlayerId, number> = {};
  sorted.forEach(([id, score], index) => {
    const above = sorted[index - 1];
    out[id] = above && above[1] === score ? (out[above[0]] ?? index + 1) : index + 1;
  });
  return out;
}

/**
 * Pul for one finished game. Everyone who played gets something; the podium gets more. Alone at
 * the table there is nobody to beat, so a solo game pays only for playing.
 */
export function gameRewards(scores: Record<PlayerId, number>): { place: Record<PlayerId, number>; pul: Record<PlayerId, number> } {
  const place = places(scores);
  const solo = Object.keys(scores).length < 2;
  const pul: Record<PlayerId, number> = {};
  for (const [id, p] of Object.entries(place)) {
    pul[id] = solo ? GAME_PUL.played : p === 1 ? GAME_PUL.first : p === 2 ? GAME_PUL.second : p === 3 ? GAME_PUL.third : GAME_PUL.played;
  }
  return { place, pul };
}

/**
 * A tournament is the table's kara tahta, closed by the host. The top three by total take a
 * trophy and its bonus pul; ties share the higher place. Needs two players and one game.
 */
export function tournamentRewards(
  totals: Record<PlayerId, number>,
): { place: Record<PlayerId, number>; kupa: Record<PlayerId, KupaId>; pul: Record<PlayerId, number> } | null {
  if (Object.keys(totals).length < 2) return null;
  const place = places(totals);
  const kupa: Record<PlayerId, KupaId> = {};
  const pul: Record<PlayerId, number> = {};
  for (const [id, p] of Object.entries(place)) {
    const k = kupaForPlace(p);
    if (!k) continue;
    kupa[id] = k.id;
    pul[id] = k.pul;
  }
  return { place, kupa, pul };
}

export function parseLedger(raw: unknown): LedgerEvent[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((e): e is LedgerEvent => {
    if (typeof e !== 'object' || e === null) return false;
    const r = e as Record<string, unknown>;
    if (typeof r.n !== 'number') return false;
    if (r.t === 'ikram') return typeof r.from === 'string' && typeof r.to === 'string' && typeof r.item === 'string';
    if (r.t === 'oyun' || r.t === 'turnuva') return typeof r.pul === 'object' && r.pul !== null && typeof r.place === 'object' && r.place !== null;
    return false;
  });
}
