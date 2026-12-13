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
 */
export type Envelope =
  | { t: 'hello'; from: PlayerId; name: string; color: string; pubKey: JsonWebKey; role: 'player' | 'stage' }
  | { t: 'action'; from: PlayerId; seq: number; action?: unknown; enc?: Cipher }
  | { t: 'snapshot'; from: HostId; rev: number; hostNow: number; public: unknown }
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
      return { t: 'hello', from, name: raw.name, color: raw.color, pubKey: raw.pubKey as JsonWebKey, role: raw.role };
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
      if (!isNum(raw.rev) || !isNum(raw.hostNow) || !isRecord(raw.public)) return null;
      return { t: 'snapshot', from, rev: raw.rev, hostNow: raw.hostNow, public: raw.public };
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
