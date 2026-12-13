/**
 * Interval timer that keeps firing while the tab is in the background.
 *
 * Browsers throttle `setInterval` in hidden tabs (to 1/s, and to 1/min after a few minutes).
 * The host's tab drives every deadline in the game, and during local multi-tab testing the host
 * tab is almost always hidden, so the tick comes from a tiny Web Worker, whose timers are not
 * throttled. Falls back to `setInterval` where workers are unavailable (tests, old browsers).
 */
export type StopTicker = () => void;
export type StartTicker = (callback: () => void, intervalMs: number) => StopTicker;

const WORKER_SOURCE = `
  let timer = null;
  self.onmessage = (e) => {
    if (timer !== null) clearInterval(timer);
    timer = null;
    if (e.data > 0) timer = setInterval(() => self.postMessage(0), e.data);
  };
`;

export const startTicker: StartTicker = (callback, intervalMs) => {
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return startIntervalTicker(callback, intervalMs);
  }
  try {
    const url = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: 'text/javascript' }));
    const worker = new Worker(url);
    worker.onmessage = () => callback();
    worker.postMessage(intervalMs);
    return () => {
      worker.terminate();
      URL.revokeObjectURL(url);
    };
  } catch {
    return startIntervalTicker(callback, intervalMs);
  }
};

export const startIntervalTicker: StartTicker = (callback, intervalMs) => {
  const handle = setInterval(callback, intervalMs);
  return () => clearInterval(handle);
};
