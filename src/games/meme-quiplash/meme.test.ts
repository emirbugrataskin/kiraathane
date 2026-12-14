import { describe, expect, it } from 'vitest';
import { MEME_WIDTH, memeHeight, wrapLines } from './meme';

/** Every character is 10 wide: enough to test the wrapping rules without a canvas. */
const measure = (s: string) => s.length * 10;

describe('meme captions', () => {
  it('wraps by words to the width', () => {
    expect(wrapLines('PAZARTESİ SABAHI DEPLOY', 100, measure)).toEqual(['PAZARTESİ', 'SABAHI', 'DEPLOY']);
    expect(wrapLines('PAZARTESİ SABAHI DEPLOY', 160, measure)).toEqual(['PAZARTESİ SABAHI', 'DEPLOY']);
    expect(wrapLines('KISA', 500, measure)).toEqual(['KISA']);
    expect(wrapLines('', 500, measure)).toEqual([]);
    expect(wrapLines('  iki   boşluk ', 500, measure)).toEqual(['iki boşluk']);
  });

  it('keeps a word that is too long on a line of its own', () => {
    expect(wrapLines('A ÇOKUZUNBİRKELİMEBURADA B', 100, measure)).toEqual(['A', 'ÇOKUZUNBİRKELİMEBURADA', 'B']);
  });

  it('keeps the picture shape within sane limits', () => {
    expect(memeHeight(800, 600)).toBe(600);
    expect(memeHeight(400, 300)).toBe(600);
    expect(memeHeight(3000, 300)).toBe(MEME_WIDTH * 0.5);
    expect(memeHeight(300, 3000)).toBe(MEME_WIDTH * 1.25);
    expect(memeHeight(0, 0)).toBe(600);
  });
});
