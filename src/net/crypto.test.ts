import { describe, expect, it } from 'vitest';
import { decryptJson, deriveSharedKey, encryptJson, fromBase64, generateKeyPair, toBase64 } from './crypto';

describe('crypto', () => {
  it('both sides derive the same key and can exchange messages', async () => {
    const host = await generateKeyPair();
    const player = await generateKeyPair();
    const hostKey = await deriveSharedKey(host.privateJwk, player.publicJwk);
    const playerKey = await deriveSharedKey(player.privateJwk, host.publicJwk);

    const secret = { role: 'vampir', friends: ['ayşe'], n: 3 };
    const cipher = await encryptJson(hostKey, secret);
    expect(cipher.data).not.toContain('vampir');
    expect(await decryptJson(playerKey, cipher)).toEqual(secret);

    const back = await encryptJson(playerKey, { vote: 'x' });
    expect(await decryptJson(hostKey, back)).toEqual({ vote: 'x' });
  });

  it('a third player cannot read a message meant for someone else', async () => {
    const host = await generateKeyPair();
    const alice = await generateKeyPair();
    const eve = await generateKeyPair();
    const cipher = await encryptJson(await deriveSharedKey(host.privateJwk, alice.publicJwk), { role: 'doktor' });
    const eveKey = await deriveSharedKey(eve.privateJwk, host.publicJwk);
    await expect(decryptJson(eveKey, cipher)).rejects.toThrow();
  });

  it('rejects tampered ciphertext', async () => {
    const a = await generateKeyPair();
    const b = await generateKeyPair();
    const key = await deriveSharedKey(a.privateJwk, b.publicJwk);
    const cipher = await encryptJson(key, 'merhaba');
    const bytes = fromBase64(cipher.data);
    bytes[0] = (bytes[0] ?? 0) ^ 0xff;
    await expect(decryptJson(key, { iv: cipher.iv, data: toBase64(bytes) })).rejects.toThrow();
  });

  it('uses a fresh nonce for every message', async () => {
    const a = await generateKeyPair();
    const b = await generateKeyPair();
    const key = await deriveSharedKey(a.privateJwk, b.publicJwk);
    const one = await encryptJson(key, 'x');
    const two = await encryptJson(key, 'x');
    expect(one.iv).not.toBe(two.iv);
    expect(one.data).not.toBe(two.data);
  });

  it('round-trips base64 for large buffers', () => {
    const bytes = new Uint8Array(100_000).map((_, i) => i % 251);
    expect(fromBase64(toBase64(bytes))).toEqual(bytes);
  });
});
