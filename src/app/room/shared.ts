import type { PlayerInfo } from '../../games/types';
import type { PublicRoomState } from '../../room/types';

/** The link a teammate opens to sit at this table. */
export function joinUrl(code: string): string {
  return `${window.location.origin}${import.meta.env.BASE_URL}#/m/${code}`;
}

export function tvUrl(code: string): string {
  return `${joinUrl(code)}/tv`;
}

export function toPlayerInfos(pub: PublicRoomState): PlayerInfo[] {
  return pub.players.map((p) => ({ id: p.id, name: p.name, color: p.color }));
}
