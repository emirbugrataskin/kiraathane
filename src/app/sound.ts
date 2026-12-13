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
