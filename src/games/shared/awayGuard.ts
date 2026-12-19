import { useEffect, useRef } from 'react';

/**
 * Leaving the game to look the answer up: switching tab or app, or clicking into another window,
 * while a question is open. Short blips (a notification shade, a stray click) do not count.
 */
export const AWAY_GRACE_MS = 1500;

/** What the guard needs from the page; the browser's own by default, a fake one in tests. */
export interface AwayEnv {
  isAway(): boolean;
  listen(onChange: () => void): () => void;
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export function browserAwayEnv(): AwayEnv {
  return {
    isAway: () => document.visibilityState === 'hidden' || !document.hasFocus(),
    listen: (onChange) => {
      document.addEventListener('visibilitychange', onChange);
      window.addEventListener('blur', onChange);
      window.addEventListener('focus', onChange);
      return () => {
        document.removeEventListener('visibilitychange', onChange);
        window.removeEventListener('blur', onChange);
        window.removeEventListener('focus', onChange);
      };
    },
    now: () => Date.now(),
    setTimeout: (fn, ms) => window.setTimeout(fn, ms),
    clearTimeout: (handle) => window.clearTimeout(handle as number),
  };
}

/**
 * Watch for the player leaving while `active`. `onAway` fires once per absence that lasts at least
 * `graceMs`: as soon as the grace is over if the page can still run timers, or else the moment the
 * player comes back (phones freeze hidden tabs). Returns a stop function.
 */
export function watchAway(env: AwayEnv, onAway: () => void, graceMs = AWAY_GRACE_MS): () => void {
  let since: number | null = null;
  let fired = false;
  let timer: unknown = null;

  const fire = () => {
    if (fired) return;
    fired = true;
    onAway();
  };
  const check = () => {
    if (env.isAway()) {
      if (since !== null) return;
      since = env.now();
      fired = false;
      timer = env.setTimeout(fire, graceMs);
      return;
    }
    if (since === null) return;
    const gone = env.now() - since;
    since = null;
    env.clearTimeout(timer);
    timer = null;
    if (gone >= graceMs) fire();
  };

  const stop = env.listen(check);
  return () => {
    stop();
    env.clearTimeout(timer);
  };
}

/** React binding of `watchAway`: on while `active`, calling the latest `onAway`. */
export function useAwayGuard(active: boolean, onAway: () => void): void {
  const latest = useRef(onAway);
  useEffect(() => {
    latest.current = onAway;
  });
  useEffect(() => {
    if (!active || typeof document === 'undefined') return;
    return watchAway(browserAwayEnv(), () => latest.current());
  }, [active]);
}
