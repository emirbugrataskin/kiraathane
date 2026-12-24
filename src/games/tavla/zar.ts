import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, randomBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { isRecord, readJson, writeJson, type KeyValueStore } from '../../lib/storage';

/**
 * Dice nobody can hold, although one of the players' browsers runs the game.
 *
 * Each player makes a chain: a secret hashed `MAX_ROLLS` times. The end of the chain is promised
 * before the first roll, then every roll opens one link further back. A link is checked by hashing
 * it once, so it cannot be swapped, and the dice come from both links together: neither player can
 * choose them, and neither knows the rival's next link in advance.
 */
export const MAX_ROLLS = 1000;
const LINK = 32;

const hash = (text: string) => bytesToHex(sha256(utf8ToBytes(text)));
/** The link that comes before `link` was opened. */
export const nextLink = (link: string): string => hash(link).slice(0, LINK);
export const isLink = (raw: unknown): raw is string => typeof raw === 'string' && /^[0-9a-f]{32}$/.test(raw);

function walk(link: string, times: number): string {
  let at = link;
  for (let i = 0; i < times; i++) at = nextLink(at);
  return at;
}

/** The two dice of roll `n`, even odds for every face. */
export function rollOf(a: string, b: string, n: number): [number, number] {
  const dice: number[] = [];
  for (let round = 0; dice.length < 2; round++) {
    // 252 is the last multiple of six in a byte; the rest would favour the small faces.
    for (const byte of sha256(utf8ToBytes(`${a}:${b}:${n}:${round}`))) if (byte < 252) dice.push((byte % 6) + 1);
  }
  return [dice[0] ?? 1, dice[1] ?? 1];
}

export interface Chain {
  promise: string;
  secret: string;
}
export function newChain(): Chain {
  const secret = bytesToHex(randomBytes(16));
  return { secret, promise: walk(secret, MAX_ROLLS) };
}
/** The link for roll `n`, counted from 1. */
export const linkOf = (chain: Chain, n: number): string => walk(chain.secret, MAX_ROLLS - n);

/** Whether the last roll follows from both promises. */
export function rollIsHonest(promise: readonly (string | null)[], link: readonly (string | null)[], roll: { n: number; zar: readonly number[] }): boolean {
  const [a, b] = link;
  if (!a || !b || roll.n < 1 || roll.n > MAX_ROLLS) return false;
  const dice = rollOf(a, b, roll.n);
  return walk(a, roll.n) === promise[0] && walk(b, roll.n) === promise[1] && dice[0] === roll.zar[0] && dice[1] === roll.zar[1];
}

const KEY = 'kiraathane:zar';
/** Chains are kept so that a reload in the middle of a game can go on opening links. */
const KEEP = 6;

function load(store: KeyValueStore): Chain[] {
  const raw = readJson(store, KEY);
  return Array.isArray(raw) ? raw.filter((c): c is Chain & Record<string, unknown> => isRecord(c) && isLink(c.promise) && isLink(c.secret)) : [];
}
export function saveChain(store: KeyValueStore, chain: Chain): void {
  writeJson(store, KEY, [chain, ...load(store).filter((c) => c.promise !== chain.promise)].slice(0, KEEP));
}
export function findChain(store: KeyValueStore, promise: string): Chain | null {
  return load(store).find((c) => c.promise === promise) ?? null;
}
