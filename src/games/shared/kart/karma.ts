import { ristretto255, ristretto255_hasher } from '@noble/curves/ed25519.js';
import { sha512 } from '@noble/hashes/sha2.js';
import { bytesToHex, randomBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { isRecord, readJson, writeJson, type KeyValueStore } from '../../../lib/storage';

/**
 * Cards nobody can peek at, although one of the players' browsers runs the game ("mental poker").
 *
 * Every card is a fixed public point on a curve. The deck goes round the table twice. First each
 * player shuffles it and locks all of it with one secret; then each swaps that lock for a separate
 * lock on every place in the deck. The result is an order nobody knows, and `n` locks per card.
 *
 * To deal place `p` to somebody, everyone else gives up their lock for `p`: only the owner can then
 * read it, and the host's browser, which sees everything, still cannot. Playing the card gives up
 * the last lock, and anybody can check that the card really was the one lying at `p`: a lock that
 * would turn it into another card cannot be computed.
 */
const { Point } = ristretto255;
const { Fn } = Point;
type P = InstanceType<typeof Point>;

export const DECK_SIZE = 52;
/** Okey: 106 tiles. */
export const TILE_COUNT = 106;

const encode = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const decode = (text: string): Uint8Array => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
/** A point or a lock on the wire: 32 bytes. */
export const isWord = (raw: unknown): raw is string => typeof raw === 'string' && /^[\w-]{43}$/.test(raw);

function pointOf(text: string): P | null {
  try {
    const p = Point.fromBytes(decode(text));
    return p.is0() ? null : p;
  } catch {
    return null;
  }
}
function lockOf(text: string): bigint | null {
  try {
    const k = Fn.fromBytes(decode(text));
    return Fn.is0(k) ? null : k;
  } catch {
    return null;
  }
}
const textOf = (p: P) => encode(p.toBytes());
const lockText = (k: bigint) => encode(Fn.toBytes(k));

/** A number below the group order drawn from a secret and a label. */
function draw(secret: string, label: string): bigint {
  let n = 0n;
  for (const b of sha512(utf8ToBytes(`${secret}:${label}`))) n = (n << 8n) | BigInt(b);
  return Fn.create(n) || 1n;
}

let faces: { points: P[]; index: Map<string, number> } | null = null;
/** The public points, made once; a deck of cards uses the first 52. */
function table() {
  if (!faces) {
    const points = Array.from({ length: TILE_COUNT }, (_, i) => ristretto255_hasher.hashToCurve(utf8ToBytes(`kart ${i}`), { DST: 'kiraathane-kart-v1' }) as P);
    faces = { points, index: new Map(points.map((p, i) => [textOf(p), i])) };
  }
  return faces;
}

export const newSecret = (): string => bytesToHex(randomBytes(16));
/** Names a secret without giving it away, so a reloaded page finds its own again. */
export const nameOf = (secret: string): string => bytesToHex(sha512(utf8ToBytes(`ad:${secret}`))).slice(0, 32);
/** Every hand of a game has its own locks. */
const handSecret = (secret: string, hand: number) => `${secret}/${hand}`;

/** First round: shuffle the deck (null: the sorted one) and lock all of it. */
export function shuffleDeck(deck: readonly string[] | null, secret: string, hand: number, size = DECK_SIZE): string[] | null {
  const mine = handSecret(secret, hand);
  const lock = draw(mine, 'karma');
  const points = deck ? deck.map(pointOf) : table().points.slice(0, size);
  const out: string[] = [];
  for (const p of points) {
    if (!p) return null;
    out.push(textOf(p.multiplyUnsafe(lock)));
  }
  for (let i = out.length - 1; i > 0; i--) {
    const j = Number(draw(mine, `yer ${i}`) % BigInt(i + 1));
    [out[i], out[j]] = [out[j] ?? '', out[i] ?? ''];
  }
  return out;
}

/** Second round: take my whole-deck lock off and put one on every place. */
export function lockPlaces(deck: readonly string[], secret: string, hand: number): string[] | null {
  const mine = handSecret(secret, hand);
  const off = Fn.inv(draw(mine, 'karma'));
  const out: string[] = [];
  for (const [i, text] of deck.entries()) {
    const p = pointOf(text);
    if (!p) return null;
    out.push(textOf(p.multiplyUnsafe(Fn.mul(off, draw(mine, `kilit ${i}`)))));
  }
  return out;
}

/** My lock for place `p`. */
export const myLock = (secret: string, hand: number, p: number): string => lockText(draw(handSecret(secret, hand), `kilit ${p}`));

/** Two locks as one, or null if either is broken. */
export function joinLocks(a: string | null, b: string): string | null {
  const y = lockOf(b);
  if (y === null) return null;
  if (a === null) return lockText(y);
  const x = lockOf(a);
  return x === null ? null : lockText(Fn.mul(x, y));
}

/** The card at a place once every lock on it is known, or null if they do not fit. */
export function cardUnder(point: string, locks: string | null): number | null {
  const p = pointOf(point);
  const k = locks === null ? null : lockOf(locks);
  if (!p || k === null) return null;
  return table().index.get(textOf(p.multiplyUnsafe(Fn.inv(k)))) ?? null;
}

/** A deck as it may arrive from a player: different, well formed points. */
export function parseDeck(raw: unknown): string[] | null {
  if (!Array.isArray(raw) || (raw.length !== DECK_SIZE && raw.length !== TILE_COUNT) || !raw.every(isWord) || new Set(raw).size !== raw.length) return null;
  return raw.every((t) => pointOf(t) !== null) ? raw : null;
}

const KEY = 'kiraathane:karma';
const KEEP = 6;
function load(store: KeyValueStore): string[] {
  const raw = readJson(store, KEY);
  const list = isRecord(raw) ? raw.s : null;
  return Array.isArray(list) ? list.filter((s): s is string => typeof s === 'string') : [];
}
export function saveSecret(store: KeyValueStore, secret: string): void {
  writeJson(store, KEY, { s: [secret, ...load(store).filter((s) => s !== secret)].slice(0, KEEP) });
}
export function findSecret(store: KeyValueStore, name: string): string | null {
  return load(store).find((s) => nameOf(s) === name) ?? null;
}
