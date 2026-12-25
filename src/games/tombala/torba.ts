import { sha512 } from '@noble/hashes/sha2.js';
import { utf8ToBytes } from '@noble/hashes/utils.js';
import { nameOf } from '../shared/kart/karma';
import type { PlayerId } from '../types';

/**
 * The bag nobody can stack. One player's browser runs the game, so it may not draw alone: everyone
 * who buys cards puts a sealed secret with them (its hash), and only once all cards are sold are
 * the secrets opened. Together they decide the order of the ninety tiles. No one can pick a secret
 * to suit their cards, and at the end every browser checks the whole draw again.
 */
export function torbaSirasi(sirlar: Readonly<Record<PlayerId, string>>): number[] {
  const seed = Object.keys(sirlar)
    .sort()
    .map((id) => `${id}=${sirlar[id] ?? ''}`)
    .join('&');
  const out = Array.from({ length: 90 }, (_, i) => i + 1);
  for (let i = out.length - 1; i > 0; i--) {
    let n = 0n;
    for (const b of sha512(utf8ToBytes(`tombala:${seed}:${i}`))) n = (n << 8n) | BigInt(b);
    const j = Number(n % BigInt(i + 1));
    [out[i], out[j]] = [out[j] ?? 0, out[i] ?? 0];
  }
  return out;
}

/** Do the opened secrets fit their seals, and the tiles drawn fit the secrets? */
export function torbaTutuyor(muhurler: Readonly<Record<PlayerId, string>>, sirlar: Readonly<Record<PlayerId, string>>, cekilen: readonly number[]): boolean {
  if (!Object.entries(sirlar).every(([id, sir]) => muhurler[id] === nameOf(sir))) return false;
  const sira = torbaSirasi(sirlar);
  return cekilen.every((n, i) => sira[i] === n);
}
