/**
 * What people say over tombala. Only the id travels, so nobody can write a sentence of their own;
 * "#" is where a number goes ("52 çekildi mi?").
 */
const LAFLAR = {
  cekildi: ['# çekildi mi?', 'dusunuyor'],
  kapat: ['# çekildi, kapat!', 'hayaksi'],
  gelmedi: ['# daha gelmedi', 'selam'],
  tek: ['Tek sayı kaldı!', 'tebrikler'],
  torba: ['Torbayı iyi karıştır', 'dusunuyor'],
  koku: ['Çinko kokusu alıyorum', 'tebrikler'],
  kagit: ['Kâğıdım bitti!', 'hayaksi'],
} as const satisfies Record<string, readonly [string, 'dusunuyor' | 'hayaksi' | 'selam' | 'tebrikler']>;

export type TombalaLaf = keyof typeof LAFLAR;
export const LAF_IDLERI = Object.keys(LAFLAR) as TombalaLaf[];
export const isLafId = (v: unknown): v is TombalaLaf => typeof v === 'string' && Object.hasOwn(LAFLAR, v);
export const lafSayili = (id: TombalaLaf): boolean => LAFLAR[id][0].startsWith('#');
export const lafHali = (id: TombalaLaf) => LAFLAR[id][1];

export function lafMetni(id: TombalaLaf, sayi?: number): string {
  const text = LAFLAR[id][0];
  if (!lafSayili(id)) return text;
  if (sayi !== undefined) return text.replace('#', String(sayi));
  // Without a number: "Çekildi, kapat!", and the question keeps a gap to fill in.
  if (id === 'cekildi') return text.replace('#', '…');
  const rest = text.slice(2);
  return rest.charAt(0).toLocaleUpperCase('tr') + rest.slice(1);
}
