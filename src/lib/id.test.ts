import { describe, expect, it } from 'vitest';
import { isRoomCode, randomRoomCode, sanitizeRoomCode } from './id';

describe('room codes', () => {
  it('generates 4 letters without confusable characters', () => {
    for (let i = 0; i < 200; i++) {
      const code = randomRoomCode();
      expect(code).toMatch(/^[A-HJ-NP-Z]{4}$/);
      expect(isRoomCode(code)).toBe(true);
    }
  });

  it('sanitizes typed input', () => {
    expect(sanitizeRoomCode(' k x-p r ')).toBe('KXPR');
    expect(sanitizeRoomCode('ko1ipzzz')).toBe('KPZZ');
    expect(isRoomCode('KOPR')).toBe(false);
    expect(isRoomCode('KXP')).toBe(false);
  });
});
