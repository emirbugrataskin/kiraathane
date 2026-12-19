import { describe, expect, it } from 'vitest';
import { cayciPace } from './cayciPace';

describe('cayciPace', () => {
  it('walks while more than a third of the time is left', () => {
    expect(cayciPace(60_000, 60_000)).toBe('walk');
    expect(cayciPace(20_001, 60_000)).toBe('walk');
  });
  it('runs for the last third', () => {
    expect(cayciPace(20_000, 60_000)).toBe('run');
    expect(cayciPace(1, 60_000)).toBe('run');
    expect(cayciPace(4_000, 12_000)).toBe('run');
  });
  it('stops when time is up', () => {
    expect(cayciPace(0, 60_000)).toBe('stop');
    expect(cayciPace(-50, 60_000)).toBe('stop');
  });
});
