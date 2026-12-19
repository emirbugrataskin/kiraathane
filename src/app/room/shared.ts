import type { PlayerInfo } from '../../games/types';
import { isKeyHint, keyHint } from '../../net/crypto';
import type { PublicRoomState } from '../../room/types';

/**
 * Builds the table link from the site's base and the page's own address. The base is resolved
 * against the address instead of being glued to the origin, so a relative base (`./`, used when
 * the build is mounted under another site) gives the right link too.
 */
export function joinUrlFrom(baseUrl: string, pageHref: string, code: string, hint = '', suffix = ''): string {
  const base = new URL(baseUrl, pageHref);
  return `${base.origin}${base.pathname}#/m/${code}${suffix}${hint ? `?k=${hint}` : ''}`;
}

/**
 * The link a teammate opens to sit at this table. With the host's signing key it also carries
 * the key's hint (see keyHint), so the phone trusts only this host.
 */
export function joinUrl(code: string, hostSignKey?: JsonWebKey): string {
  return joinUrlFrom(import.meta.env.BASE_URL, window.location.href, code, keyHint(hostSignKey));
}

export function tvUrl(code: string, hostSignKey?: JsonWebKey): string {
  return joinUrlFrom(import.meta.env.BASE_URL, window.location.href, code, keyHint(hostSignKey), '/tv');
}

/** The host key hint from the current address (`#/m/CODE?k=…`), or undefined. */
export function hintFromLocation(hash: string): string | undefined {
  const query = hash.split('?')[1];
  if (!query) return undefined;
  const k = new URLSearchParams(query).get('k');
  return isKeyHint(k) ? k : undefined;
}

export function toPlayerInfos(pub: PublicRoomState): PlayerInfo[] {
  return pub.players.map((p) => ({ id: p.id, name: p.name, color: p.color }));
}
