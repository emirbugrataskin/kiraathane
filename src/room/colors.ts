/**
 * Player colours: identity marks, distinct from each other and readable on the dark green ground
 * with dark text on top. No violet or lavender (hue 270-330), per the design system.
 */
export const PLAYER_COLORS = [
  '#ff8a70', // mercan
  '#6db7ff', // gök
  '#f2b84b', // bal
  '#ff9ec0', // gül
  '#5fd3b0', // nane
  '#f0d9a8', // kum
  '#3f8fe0', // deniz
  '#ffab5e', // kayısı
  '#6cc26a', // çimen
  '#4fd0e0', // turkuaz
  '#d9705a', // kiremit
  '#e6e06a', // limon
] as const;

/**
 * The colour a client asks for in its hello. There is no colour picker yet, so nobody has a
 * preference and the host hands colours out in palette order (ordered so that the first
 * few players at a table get clearly different hues).
 */
export const NO_COLOR_PREFERENCE = '';

/** The preferred colour if it is valid and free, otherwise the first free one in palette order. */
export function assignColor(preferred: string, taken: readonly string[]): string {
  const palette: readonly string[] = PLAYER_COLORS;
  if (palette.includes(preferred) && !taken.includes(preferred)) return preferred;
  const free = palette.find((c) => !taken.includes(c));
  if (free !== undefined) return free;
  return palette[taken.length % palette.length] ?? PLAYER_COLORS[0];
}
