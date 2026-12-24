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

/** A treat arrives: a light double knock and a sparkle. */
export function playIkram(): void {
  tone(784, 0, 0.12, 0.08);
  tone(1175, 0.1, 0.18, 0.08);
  tone(1568, 0.22, 0.3, 0.06);
}

/** Pul into the kese: a few coins. */
export function playPul(): void {
  for (let i = 0; i < 4; i++) tone(1760 + i * 220, i * 0.07, 0.12, 0.05);
}

/** The tournament fanfare. */
export function playFanfare(): void {
  tone(523, 0, 0.25, 0.1);
  tone(659, 0.18, 0.25, 0.1);
  tone(784, 0.36, 0.25, 0.1);
  tone(1047, 0.54, 0.9, 0.12);
}

/** One beat of the start countdown: a spoon tapping the glass. */
export function playBeat(): void {
  tone(1319, 0, 0.12, 0.1);
}

/** The countdown ends: a quick rising call. */
export function playGo(): void {
  tone(784, 0, 0.12, 0.12);
  tone(1047, 0.09, 0.16, 0.12);
  tone(1568, 0.2, 0.35, 0.1);
}

/** A piece set down on a wooden board. */
export function playTas(): void {
  tone(330, 0, 0.07, 0.14);
  tone(220, 0.02, 0.09, 0.1);
}

/** Pieces taken: one click for each. */
export function playYe(count: number): void {
  for (let i = 0; i < Math.min(count, 6); i++) {
    tone(440 + i * 90, i * 0.23 + 0.12, 0.09, 0.14);
    tone(294, i * 0.23 + 0.14, 0.1, 0.1);
  }
}

/** Somebody at the table said something. */
export function playLaf(): void {
  tone(880, 0, 0.08, 0.06);
  tone(1175, 0.07, 0.12, 0.05);
}

/** Two dice rattling to a stop on the wood. */
export function playZar(): void {
  for (const [at, freq] of [[0, 620], [0.06, 540], [0.13, 660], [0.22, 500], [0.33, 430]] as const) tone(freq, at, 0.05, 0.12);
}

/** Check: two short warnings on the wood. */
export function playSah(): void {
  tone(494, 0, 0.12, 0.13);
  tone(740, 0.12, 0.2, 0.13);
}
