import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStore } from '../../lib/storage';
import { recallChore, rememberChore } from './choreMemory';
import { CHORES, CUPS, choreLine, flock, grounds, madeUpResult, seconds, shuffled } from './chores';

/** A small fixed generator: the tests must not depend on luck. */
function dice(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('gece uğraşları', () => {
  it('makes up a night that reads like a played one', () => {
    for (const id of CHORES) {
      for (let seed = 1; seed < 60; seed++) {
        const made = madeUpResult(id, dice(seed));
        expect(made.id).toBe(id);
        expect(choreLine(made)).not.toMatch(/NaN|undefined|-\d/);
        if (made.id === 'koyun') expect(Math.abs(made.sheep - made.counted)).toBeLessThanOrEqual(2);
        if (made.id === 'fal') expect(made.words.length).toBeGreaterThan(0);
      }
    }
  });

  it('writes the morning line in plain Turkish', () => {
    expect(choreLine({ id: 'koyun', sheep: 12, counted: 11 })).toBe('Çitten 12 koyun atladı, sen 11 saydın.');
    expect(choreLine({ id: 'cezve', brewed: 3, foamy: 0 })).toBe('3 kahve pişirdin, hiçbiri köpüklü olmadı.');
    expect(choreLine({ id: 'cezve', brewed: 1, foamy: 1 })).toBe('1 kahve pişirdin, köpüğü yerindeydi.');
    expect(seconds(87)).toBe('8,7');
  });

  it('sends one black sheep, in order', () => {
    for (let seed = 1; seed < 40; seed++) {
      const herd = flock(dice(seed));
      expect(herd.filter((s) => s.black)).toHaveLength(1);
      expect(herd.map((s) => s.at)).toEqual(herd.map((s) => s.at).toSorted((a, b) => a - b));
    }
  });

  it('shuffles without losing anything and draws a valid cup', () => {
    expect(shuffled([1, 2, 3, 4], dice(3)).toSorted()).toEqual([1, 2, 3, 4]);
    expect(grounds(dice(5))).toMatch(/^M[\d.]+ [\d.]+a/);
    expect(grounds(dice(5))).not.toContain('NaN');
  });
});

describe('the morning card', () => {
  beforeEach(() => vi.stubGlobal('sessionStorage', createMemoryStore()));

  it('repeats what was played, until the next night', () => {
    rememberChore({ id: 'ikram', at: 100 }, { id: 'ikram', moves: 9 });
    expect(recallChore({ id: 'ikram', at: 100 })).toEqual({ id: 'ikram', moves: 9 });
    expect(recallChore({ id: 'cezve', at: 200 })).toMatchObject({ id: 'cezve', brewed: CUPS });
  });

  it('tells the same made-up story every time it is asked', () => {
    const night = { id: 'fal', at: 5 } as const;
    expect(recallChore(night)).toEqual(recallChore(night));
  });

  it('does not trust what it finds in storage', () => {
    sessionStorage.setItem('kiraathane:vk-ugras', JSON.stringify({ at: 5, result: { id: 'fal', words: [7, ''] } }));
    expect(recallChore({ id: 'fal', at: 5 })).toMatchObject({ id: 'fal' });
    sessionStorage.setItem('kiraathane:vk-ugras', '{bozuk');
    expect(recallChore({ id: 'koyun', at: 5 }).id).toBe('koyun');
  });
});
