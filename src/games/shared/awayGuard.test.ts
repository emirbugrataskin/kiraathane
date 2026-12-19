import { describe, expect, it } from 'vitest';
import { watchAway, type AwayEnv } from './awayGuard';

function fakeEnv() {
  let away = false;
  let t = 0;
  let listener: (() => void) | null = null;
  const timers = new Map<number, { at: number; fn: () => void }>();
  let nextId = 1;
  const env: AwayEnv = {
    isAway: () => away,
    listen: (fn) => {
      listener = fn;
      return () => {
        listener = null;
      };
    },
    now: () => t,
    setTimeout: (fn, ms) => {
      const id = nextId++;
      timers.set(id, { at: t + ms, fn });
      return id;
    },
    clearTimeout: (id) => {
      timers.delete(id as number);
    },
  };
  return {
    env,
    set(value: boolean) {
      away = value;
      listener?.();
    },
    /** Move time on; `frozen` = a phone that runs no timers while hidden. */
    advance(ms: number, frozen = false) {
      t += ms;
      if (frozen) return;
      for (const [id, timer] of [...timers]) {
        if (timer.at <= t) {
          timers.delete(id);
          timer.fn();
        }
      }
    },
  };
}

describe('watchAway', () => {
  it('ignores a short blip', () => {
    const f = fakeEnv();
    let n = 0;
    watchAway(f.env, () => n++, 1500);
    f.set(true);
    f.advance(800);
    f.set(false);
    f.advance(5000);
    expect(n).toBe(0);
  });

  it('fires once the grace is over, and only once for the same absence', () => {
    const f = fakeEnv();
    let n = 0;
    watchAway(f.env, () => n++, 1500);
    f.set(true);
    f.advance(1600);
    expect(n).toBe(1);
    f.advance(4000);
    f.set(false);
    expect(n).toBe(1);
  });

  it('fires on return when the hidden page ran no timers', () => {
    const f = fakeEnv();
    let n = 0;
    watchAway(f.env, () => n++, 1500);
    f.set(true);
    f.advance(6000, true);
    expect(n).toBe(0);
    f.set(false);
    expect(n).toBe(1);
  });

  it('counts a second absence again', () => {
    const f = fakeEnv();
    let n = 0;
    watchAway(f.env, () => n++, 1500);
    f.set(true);
    f.advance(2000);
    f.set(false);
    f.set(true);
    f.advance(2000);
    expect(n).toBe(2);
  });

  it('stops listening when stopped', () => {
    const f = fakeEnv();
    let n = 0;
    const stop = watchAway(f.env, () => n++, 1500);
    f.set(true);
    stop();
    f.advance(3000);
    f.set(false);
    expect(n).toBe(0);
  });
});
