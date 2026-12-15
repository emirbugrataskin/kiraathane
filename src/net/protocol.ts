import { isRecord } from '../lib/storage';

export type PlayerId = string;
export type HostId = PlayerId;

export interface Cipher {
  /** Base64 AES-GCM nonce (12 bytes). */
  iv: string;
  /** Base64 ciphertext. */
  data: string;
}

export interface StrokeMeta {
  color: string;
  size: number;
  /** Stroke id, so batched point packets can be stitched together. */
  id: string;
  erase?: boolean;
}

/**
 * Everything that travels over the realtime channel. The channel is a broadcast: every
 * participant (and anyone watching the network tab) sees every envelope, so anything
 * personal goes in `private` / `action.enc`, encrypted per player.
 *
 * Nothing here proves who sent it: `from` is just text. So:
 *   - `snapshot.body` is the JSON text of a `SnapshotBody`, signed by the host (`sig`, ECDSA).
 *   - every player action travels in `enc` (AES-GCM with the player's key), holding `ActionBody`
 *     with the same `seq`, so it can be neither forged nor replayed under a new number.
 *   - a `private` decrypts to `PrivateBody` with the same `rev`, for the same reason.
 *   - `hello.proof` lets a known player rename themselves; without it only the first hello counts.
 */
export interface SnapshotBody {
  rev: number;
  hostNow: number;
  public: unknown;
}

export interface ActionBody {
  s: number;
  a: unknown;
}

export interface PrivateBody {
  r: number;
  v: unknown;
}

export interface HelloProof {
  n: string;
  c: string;
}

/** Largest snapshot text we accept (a public state is a few KB). */
const MAX_SNAPSHOT = 512 * 1024;

export function parseSnapshotBody(text: string): SnapshotBody | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(raw) || !isNum(raw.rev) || !isNum(raw.hostNow) || !isRecord(raw.public)) return null;
  return { rev: raw.rev, hostNow: raw.hostNow, public: raw.public };
}
export type Envelope =
  | { t: 'hello'; from: PlayerId; name: string; color: string; pubKey: JsonWebKey; role: 'player' | 'stage'; proof?: Cipher }
  | { t: 'action'; from: PlayerId; seq: number; action?: unknown; enc?: Cipher }
  | { t: 'snapshot'; from: HostId; body: string; sig: string }
  | { t: 'private'; from: HostId; to: PlayerId; rev: number; iv: string; data: string }
  | { t: 'blob'; from: PlayerId; id: string; chunk: number; total: number; data: string }
  | { t: 'stroke'; from: PlayerId; points: number[]; meta: StrokeMeta };

const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isId = (v: unknown): v is string => isStr(v) && v.length > 0 && v.length <= 80;

function isCipher(v: unknown): v is Cipher {
  return isRecord(v) && isStr(v.iv) && isStr(v.data);
}

/**
 * Validate an incoming message. Anything malformed returns null and is dropped silently:
 * the channel is public, so nothing received from it is trusted.
 */
export function parseEnvelope(raw: unknown): Envelope | null {
  if (!isRecord(raw) || !isId(raw.from)) return null;
  const from = raw.from;

  switch (raw.t) {
    case 'hello': {
      if (!isStr(raw.name) || !isStr(raw.color) || !isRecord(raw.pubKey)) return null;
      if (raw.role !== 'player' && raw.role !== 'stage') return null;
      const hello: Envelope = { t: 'hello', from, name: raw.name, color: raw.color, pubKey: raw.pubKey as JsonWebKey, role: raw.role };
      if (isCipher(raw.proof)) hello.proof = { iv: raw.proof.iv, data: raw.proof.data };
      return hello;
    }
    case 'action': {
      if (!isNum(raw.seq)) return null;
      if (raw.enc !== undefined) {
        if (!isCipher(raw.enc)) return null;
        return { t: 'action', from, seq: raw.seq, enc: { iv: raw.enc.iv, data: raw.enc.data } };
      }
      return { t: 'action', from, seq: raw.seq, action: raw.action };
    }
    case 'snapshot': {
      if (!isStr(raw.body) || raw.body.length > MAX_SNAPSHOT || !isStr(raw.sig) || raw.sig.length > 200) return null;
      return { t: 'snapshot', from, body: raw.body, sig: raw.sig };
    }
    case 'private': {
      if (!isId(raw.to) || !isNum(raw.rev) || !isStr(raw.iv) || !isStr(raw.data)) return null;
      return { t: 'private', from, to: raw.to, rev: raw.rev, iv: raw.iv, data: raw.data };
    }
    case 'blob': {
      if (!isId(raw.id) || !isNum(raw.chunk) || !isNum(raw.total) || !isStr(raw.data)) return null;
      return { t: 'blob', from, id: raw.id, chunk: raw.chunk, total: raw.total, data: raw.data };
    }
    case 'stroke': {
      if (!Array.isArray(raw.points) || !raw.points.every(isNum) || !isRecord(raw.meta)) return null;
      const m = raw.meta;
      if (!isStr(m.color) || !isNum(m.size) || !isStr(m.id)) return null;
      const meta: StrokeMeta = { color: m.color, size: m.size, id: m.id };
      if (m.erase === true) meta.erase = true;
      return { t: 'stroke', from, points: raw.points, meta };
    }
    default:
      return null;
  }
}
