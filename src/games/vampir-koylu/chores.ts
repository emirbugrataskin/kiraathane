/**
 * Gece uğraşları: what the village does while the night's choices are made.
 *
 * Every phone gets the same chore on the same night, and it opens for everyone once their pick is
 * locked, so a villager's screen is as busy as a vampire's. Nothing about it is ever sent: the
 * result stays on the phone and comes back in the morning as "Dün gece ne yapıyordun?". Results
 * differ from phone to phone, so nobody can be caught out by comparing them, and whoever had no
 * time to play (a vampire, most nights) gets one made up that looks exactly like a real one.
 */

export const CHORES = ['koyun', 'cezve', 'istaka', 'fal', 'ikram'] as const;
export type ChoreId = (typeof CHORES)[number];

/** What a finished (or interrupted) round of each chore leaves behind. */
export type ChoreResult =
  | { id: 'koyun'; sheep: number; counted: number }
  | { id: 'cezve'; brewed: number; foamy: number }
  | { id: 'istaka'; tenths: number }
  | { id: 'fal'; words: string[] }
  | { id: 'ikram'; moves: number };

export const CHORE_TEXT: Record<ChoreId, { title: string; rule: string; done: string }> = {
  koyun: { title: 'Uyku tutmadı, koyun say', rule: 'Her koyun atladığında bir kez dokun.', done: 'Koyun saydın' },
  cezve: { title: 'Cezve nöbeti', rule: 'Köpük çizgiye gelince çek, taşırma.', done: 'Cezve başında bekledin' },
  istaka: { title: 'Istakayı diz', rule: 'Taşlara 1’den 12’ye kadar sırayla dokun.', done: 'Istaka dizdin' },
  fal: { title: 'Kendi falına bak', rule: 'Fincanda ne görüyorsun? Kısaca yaz.', done: 'Kendi falına baktın' },
  ikram: { title: 'İkramları eşle', rule: 'İki kart aç, aynı ikramları bul.', done: 'İkramları eşledin' },
};

export const CUPS = 3;
export const TILES = 12;
export const PAIRS = 6;
export const WORD_MAX = 16;

/** 87 tenths of a second → "8,7". */
export const seconds = (tenths: number): string => `${Math.floor(tenths / 10)},${tenths % 10}`;

/** The morning card's sentence. */
export function choreLine(r: ChoreResult): string {
  switch (r.id) {
    case 'koyun':
      return `Çitten ${r.sheep} koyun atladı, sen ${r.counted} saydın.`;
    case 'cezve':
      return r.foamy === 0 ? `${r.brewed} kahve pişirdin, hiçbiri köpüklü olmadı.` : r.foamy === r.brewed ? `${r.brewed} kahve pişirdin, ${r.brewed === 1 ? 'köpüğü yerindeydi' : 'hepsi köpüklü oldu'}.` : `${r.brewed} kahve pişirdin, ${r.foamy} tanesi köpüklü oldu.`;
    case 'istaka':
      return `${TILES} taşı ${seconds(r.tenths)} saniyede sıraya dizdin.`;
    case 'fal':
      return `Fincanda şunu gördün: ${r.words.join(', ')}.`;
    case 'ikram':
      return `${PAIRS} çifti ${r.moves} hamlede buldun.`;
  }
}

type Random = () => number;
const between = (random: Random, min: number, max: number): number => min + Math.floor(random() * (max - min + 1));

export function shuffled<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = out[i] as T;
    out[i] = out[j] as T;
    out[j] = a;
  }
  return out;
}

const SEEN = ['kuş', 'yol', 'balık', 'deve', 'kalp', 'dağ', 'anahtar', 'yılan', 'kedi', 'gemi', 'ağaç', 'at', 'ay', 'köprü', 'kelebek', 'göz', 'tavşan', 'yüzük'];

/** A believable night for someone who did not play: average, never perfect, never absurd. */
export function madeUpResult(id: ChoreId, random: Random = Math.random): ChoreResult {
  switch (id) {
    case 'koyun': {
      const { length: sheep } = flock(random);
      return { id, sheep, counted: Math.max(1, sheep + between(random, -2, 1)) };
    }
    case 'cezve':
      return { id, brewed: CUPS, foamy: between(random, 1, 2) };
    case 'istaka':
      return { id, tenths: between(random, 95, 210) };
    case 'fal':
      return { id, words: shuffled(SEEN, random).slice(0, between(random, 1, CUPS)) };
    case 'ikram':
      return { id, moves: between(random, 10, 17) };
  }
}

/** When each sheep sets off (ms): mostly alone, now and then two on each other's heels. */
export function flock(random: Random): { at: number; black: boolean }[] {
  const count = between(random, 9, 14);
  const black = Math.floor(random() * count);
  let at = 400;
  return Array.from({ length: count }, (_, i) => {
    const sheep = { at, black: i === black };
    at += random() < 0.3 ? 420 : 800 + random() * 700;
    return sheep;
  });
}

/** Coffee grounds in the cup: blobs that wander down it, half of them mirrored, as one SVG path. */
export function grounds(random: Random): string {
  const n = (v: number) => v.toFixed(1);
  const blob = (x: number, y: number, a: number, b: number) => `M${n(x - a)} ${n(y)}a${n(a)} ${n(b)} 0 1 0 ${n(2 * a)} 0a${n(a)} ${n(b)} 0 1 0 ${n(-2 * a)} 0Z`;
  let x = 100;
  let y = 58 + random() * 14;
  let path = '';
  for (let i = 0; i < 9; i++) {
    const a = 7 + random() * 15;
    const b = 6 + random() * 13;
    path += blob(x, y, a, b);
    if (random() > 0.45) path += blob(200 - x, y, a, b);
    x = Math.max(56, Math.min(144, x + (random() - 0.5) * 52));
    y = Math.min(142, y + 4 + random() * 13);
  }
  return path;
}
