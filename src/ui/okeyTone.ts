/** The four colours of an okey set, handed out in turn so neighbouring tiles differ. */
export const OKEY_TONES = ['orange', 'red', 'blue', 'black'] as const;
export type OkeyTone = (typeof OKEY_TONES)[number];
export const okeyTone = (i: number): OkeyTone => OKEY_TONES[((i % 4) + 4) % 4] ?? 'orange';
