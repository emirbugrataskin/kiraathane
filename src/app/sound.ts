import { usePrefs } from './prefs';

let context: AudioContext | null = null;

function tone(freq: number, startIn: number, length: number, gainPeak: number): void {
  if (!usePrefs.getState().sound) return;
  try {
    context ??= new AudioContext();
    const t0 = context.currentTime + startIn;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    osc.connect(gain).connect(context.destination);
    osc.start(t0);
    osc.stop(t0 + length + 0.02);
  } catch {
    // Audio is a nicety: never let it break the game.
  }
}

/** A teaspoon against a glass. */
export function playCay(): void {
  tone(2093, 0, 0.35, 0.12);
  tone(2637, 0.09, 0.4, 0.1);
  tone(2093, 0.2, 0.5, 0.08);
}

export function playCorrect(): void {
  tone(659, 0, 0.14, 0.12);
  tone(988, 0.1, 0.22, 0.12);
}

export function playWrong(): void {
  tone(196, 0, 0.22, 0.12);
}

/** Night falls: three notes going down. */
export function playNightfall(): void {
  tone(392, 0, 0.5, 0.08);
  tone(311, 0.22, 0.6, 0.08);
  tone(233, 0.46, 0.9, 0.08);
}

/** The village wakes: three notes going up. */
export function playDawn(): void {
  tone(392, 0, 0.3, 0.08);
  tone(494, 0.16, 0.3, 0.08);
  tone(587, 0.32, 0.6, 0.09);
}

/** Someone is gone: one low, long note. */
export function playKnell(): void {
  tone(147, 0, 1.1, 0.14);
  tone(110, 0.05, 1.3, 0.1);
}

/** A vote turned over. */
export function playTick(): void {
  tone(880, 0, 0.07, 0.06);
}
