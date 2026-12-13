import { create } from 'zustand';
import { isRecord, readJson, writeJson } from '../lib/storage';

const KEY = 'kiraathane:prefs';

interface Prefs {
  /** Sound effects. Off unless the player turns them on. */
  sound: boolean;
  toggleSound(): void;
}

function load(): { sound: boolean } {
  if (typeof localStorage === 'undefined') return { sound: false };
  const raw = readJson(localStorage, KEY);
  return { sound: isRecord(raw) && raw.sound === true };
}

export const usePrefs = create<Prefs>((set, get) => ({
  ...load(),
  toggleSound: () => {
    const sound = !get().sound;
    writeJson(localStorage, KEY, { sound });
    set({ sound });
  },
}));
