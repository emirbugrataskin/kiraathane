import type { PlayerId, PlayerInfo } from '../types';

/** "Ali, Ece" for a list of player ids; someone who left the table is "Biri". */
export const namesOf = (ids: readonly PlayerId[], players: readonly PlayerInfo[]): string =>
  ids.map((id) => players.find((p) => p.id === id)?.name ?? 'Biri').join(', ');

/** Points with their sign: "+1.500", "−200", "0". */
export const signed = (n: number): string => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toLocaleString('tr-TR')}`;
