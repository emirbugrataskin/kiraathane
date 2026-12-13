import { describe, expect, it } from 'vitest';
import { levenshtein } from './levenshtein';

describe('levenshtein', () => {
  it('computes edit distances', () => {
    expect(levenshtein('', '')).toBe(0);
    expect(levenshtein('kafka', 'kafka')).toBe(0);
    expect(levenshtein('', 'abc')).toBe(3);
    expect(levenshtein('kafka', 'kafa')).toBe(1);
    expect(levenshtein('kitten', 'sitting')).toBe(3);
    expect(levenshtein('redis', 'radyo')).toBe(3);
  });
});
