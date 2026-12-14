import type { PlayerInfo } from '../../games/types';
import type { PublicRoomState } from '../../room/types';

/**
 * Builds the table link from the site's base and the page's own address. The base is resolved
 * against the address instead of being glued to the origin, so a relative base (`./`, used when
 * the build is mounted under another site) gives the right link too.
 */
export function joinUrlFrom(baseUrl: string, pageHref: string, code: string): string {
  const base = new URL(baseUrl, pageHref);
  return `${base.origin}${base.pathname}#/m/${code}`;
}

/** The link a teammate opens to sit at this table. */
export function joinUrl(code: string): string {
  return joinUrlFrom(import.meta.env.BASE_URL, window.location.href, code);
}

export function tvUrl(code: string): string {
  return `${joinUrl(code)}/tv`;
}

export function toPlayerInfos(pub: PublicRoomState): PlayerInfo[] {
  return pub.players.map((p) => ({ id: p.id, name: p.name, color: p.color }));
}
