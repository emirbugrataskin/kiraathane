import { create } from 'zustand';
import { isRecord, readJson, writeJson } from '../lib/storage';

const KEY = 'kiraathane:prefs';

export type Theme = 'light' | 'dark';

/** The four accents of the Soft Neşe palette. Each has a light and a dark version. */
export const PALETTES = [
  { id: 'seftali', name: 'Şeftali Mercan', note: 'Enerji', accent: '#ff8c78', light: '#fff8ef', dark: '#211a2a' },
  { id: 'limon', name: 'Limon Şerbeti', note: 'Sürpriz', accent: '#ffc94d', light: '#fff9e6', dark: '#211c27' },
  { id: 'nane', name: 'Nane Likörü', note: 'Akış', accent: '#5ccfa8', light: '#effaf5', dark: '#18202a' },
  { id: 'lavanta', name: 'Lavanta Erik', note: 'Gizem', accent: '#9f86f5', light: '#f6f2fe', dark: '#1d1830' },
] as const;
export type PaletteId = (typeof PALETTES)[number]['id'];
const isPalette = (v: unknown): v is PaletteId => PALETTES.some((p) => p.id === v);

interface Prefs {
  /** Sound effects. Off unless the player turns them on. */
  sound: boolean;
  /** Açık or koyu tema. Follows the device until the player picks one. */
  theme: Theme;
  /** Which accent of the palette runs the app. */
  palette: PaletteId;
  toggleSound(): void;
  toggleTheme(): void;
  setTheme(theme: Theme): void;
  setPalette(palette: PaletteId): void;
}

function deviceTheme(): Theme {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

interface Stored {
  sound: boolean;
  theme: Theme;
  palette: PaletteId;
}

function load(): Stored {
  if (typeof localStorage === 'undefined') return { sound: false, theme: 'light', palette: 'seftali' };
  const raw = readJson(localStorage, KEY);
  const theme = isRecord(raw) && (raw.theme === 'light' || raw.theme === 'dark') ? raw.theme : deviceTheme();
  const palette = isRecord(raw) && isPalette(raw.palette) ? raw.palette : 'seftali';
  return { sound: isRecord(raw) && raw.sound === true, theme, palette };
}

/** Puts the theme and palette on <html>, where the CSS tokens switch on `data-theme` and `data-palette`. */
export function applyTheme(theme: Theme, palette: PaletteId) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.palette = palette;
  const p = PALETTES.find((x) => x.id === palette) ?? PALETTES[0];
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? p.dark : p.light);
}

export const usePrefs = create<Prefs>((set, get) => {
  const save = (next: Partial<Stored>) => {
    const { sound, theme, palette } = { ...get(), ...next };
    writeJson(localStorage, KEY, { sound, theme, palette });
    applyTheme(theme, palette);
    set(next);
  };
  return {
    ...load(),
    toggleSound: () => save({ sound: !get().sound }),
    toggleTheme: () => save({ theme: get().theme === 'dark' ? 'light' : 'dark' }),
    setTheme: (theme) => save({ theme }),
    setPalette: (palette) => save({ palette }),
  };
});

applyTheme(usePrefs.getState().theme, usePrefs.getState().palette);
