import type { PlayerId, PlayerInfo } from '../types';

export const nameOf = (id: PlayerId | null | undefined, players: readonly PlayerInfo[]): string => players.find((p) => p.id === id)?.name ?? 'Biri';
