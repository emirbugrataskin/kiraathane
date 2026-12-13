/** Letters allowed in table codes: no O / I, which are easily confused with 0 / 1. */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const ROOM_CODE_LENGTH = 4;

export function randomRoomCode(): string {
  const buf = new Uint32Array(ROOM_CODE_LENGTH);
  crypto.getRandomValues(buf);
  let code = '';
  for (const n of buf) code += ROOM_CODE_ALPHABET[n % ROOM_CODE_ALPHABET.length];
  return code;
}

/**
 * Clean up user input into a candidate code: plain (non-Turkish) uppercase, allowed letters only.
 * Typing "kxpr" or " k x p r " gives "KXPR".
 */
export function sanitizeRoomCode(input: string): string {
  let out = '';
  for (const ch of input.toUpperCase()) {
    if (ROOM_CODE_ALPHABET.includes(ch)) out += ch;
    if (out.length === ROOM_CODE_LENGTH) break;
  }
  return out;
}

export function isRoomCode(input: string): boolean {
  return input.length === ROOM_CODE_LENGTH && sanitizeRoomCode(input) === input;
}

export function uuid(): string {
  return crypto.randomUUID();
}
