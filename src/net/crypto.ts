import type { Cipher } from './protocol';

/**
 * Per-player encryption for the public broadcast channel.
 *
 * Every participant has an ECDH P-256 key pair. The host combines its private key with a
 * player's public key (and the player does the mirror image) to get the same AES-GCM key
 * without ever sending it. Roles, private hints and submitted answers travel encrypted
 * with that key, so opening the network tab reveals nothing about other players.
 *
 * The host itself sees everything: that is the accepted trust model.
 */
export interface KeyPairJwk {
  publicJwk: JsonWebKey;
  privateJwk: JsonWebKey;
}

const CURVE: EcKeyGenParams = { name: 'ECDH', namedCurve: 'P-256' };
const HKDF_INFO = new TextEncoder().encode('kiraathane/v1/aes-gcm');
const HKDF_SALT = new Uint8Array(32);

export function isCryptoAvailable(): boolean {
  return typeof crypto !== 'undefined' && typeof crypto.subtle !== 'undefined';
}

export async function generateKeyPair(): Promise<KeyPairJwk> {
  const pair = await crypto.subtle.generateKey(CURVE, true, ['deriveBits']);
  const [publicJwk, privateJwk] = await Promise.all([
    crypto.subtle.exportKey('jwk', pair.publicKey),
    crypto.subtle.exportKey('jwk', pair.privateKey),
  ]);
  return { publicJwk, privateJwk };
}

/** ECDH shared secret → HKDF-SHA-256 → AES-GCM-256 key. Both sides derive the same key. */
export async function deriveSharedKey(ownPrivateJwk: JsonWebKey, peerPublicJwk: JsonWebKey): Promise<CryptoKey> {
  const [priv, pub] = await Promise.all([
    crypto.subtle.importKey('jwk', ownPrivateJwk, CURVE, false, ['deriveBits']),
    // Only the public coordinates are used, whatever else the peer put in the JWK.
    crypto.subtle.importKey(
      'jwk',
      { kty: peerPublicJwk.kty, crv: peerPublicJwk.crv, x: peerPublicJwk.x, y: peerPublicJwk.y, ext: true },
      CURVE,
      false,
      [],
    ),
  ]);
  const secret = await crypto.subtle.deriveBits({ name: 'ECDH', public: pub }, priv, 256);
  const material = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: HKDF_SALT, info: HKDF_INFO },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptJson(key: CryptoKey, value: unknown): Promise<Cipher> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(value ?? null));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain);
  return { iv: toBase64(iv), data: toBase64(new Uint8Array(cipher)) };
}

/** Throws when the key is wrong or the message was tampered with. */
export async function decryptJson(key: CryptoKey, cipher: Cipher): Promise<unknown> {
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(cipher.iv) },
    key,
    fromBase64(cipher.data),
  );
  return JSON.parse(new TextDecoder().decode(plain)) as unknown;
}

/**
 * Host signatures (ECDSA P-256). The channel is public, so anyone could broadcast a snapshot that
 * claims to come from the host (the `from` field is just text). The host signs the exact JSON
 * text of every snapshot; players pin the first valid signing key they see and drop anything
 * signed by another key. The text is signed, not the object, so a relay that reorders JSON keys
 * cannot break it.
 */
const SIGN_CURVE: EcKeyGenParams = { name: 'ECDSA', namedCurve: 'P-256' };
const SIGN_ALG: EcdsaParams = { name: 'ECDSA', hash: 'SHA-256' };

export async function generateSigningKeyPair(): Promise<KeyPairJwk> {
  const pair = await crypto.subtle.generateKey(SIGN_CURVE, true, ['sign', 'verify']);
  const [publicJwk, privateJwk] = await Promise.all([
    crypto.subtle.exportKey('jwk', pair.publicKey),
    crypto.subtle.exportKey('jwk', pair.privateKey),
  ]);
  return { publicJwk: { kty: publicJwk.kty, crv: publicJwk.crv, x: publicJwk.x, y: publicJwk.y }, privateJwk };
}

export async function importSigningKey(privateJwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey('jwk', privateJwk, SIGN_CURVE, false, ['sign']);
}

export async function importVerifyKey(publicJwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'jwk',
    { kty: publicJwk.kty, crv: publicJwk.crv, x: publicJwk.x, y: publicJwk.y, ext: true },
    SIGN_CURVE,
    false,
    ['verify'],
  );
}

export async function signText(key: CryptoKey, text: string): Promise<string> {
  const sig = await crypto.subtle.sign(SIGN_ALG, key, new TextEncoder().encode(text));
  return toBase64(new Uint8Array(sig));
}

/** False for a bad signature, a malformed one, or the wrong key. Never throws. */
export async function verifyText(key: CryptoKey, text: string, signature: string): Promise<boolean> {
  try {
    return await crypto.subtle.verify(SIGN_ALG, key, fromBase64(signature), new TextEncoder().encode(text));
  } catch {
    return false;
  }
}

/**
 * A short piece of the host's signing key that travels in the join link and QR code. A player who
 * opens such a link only accepts a host whose key starts like this, so someone else on the same
 * code cannot pose as the host before the real one is heard. 16 base64url characters = 96 bits.
 */
export const KEY_HINT_LENGTH = 16;

export function keyHint(jwk: JsonWebKey | undefined): string {
  const x = jwk?.x ?? '';
  return x.length >= KEY_HINT_LENGTH ? x.slice(0, KEY_HINT_LENGTH) : '';
}

export function isKeyHint(value: unknown): value is string {
  return typeof value === 'string' && new RegExp(`^[A-Za-z0-9_-]{${KEY_HINT_LENGTH}}$`).test(value);
}

/** Stable identity of an EC public key, for pinning. */
export function keyFingerprint(jwk: JsonWebKey | undefined): string {
  return jwk ? `${jwk.crv ?? ''}.${jwk.x ?? ''}.${jwk.y ?? ''}` : '';
}

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

export function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
