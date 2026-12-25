/**
 * Everything that can be said at a masa. The app is open to anyone, so there is no free text: only
 * the id of a line travels, and a browser draws nothing it does not find in this list.
 */
export type LafMood = 'selam' | 'tebrikler' | 'hayaksi' | 'dusunuyor';

/** Ids are on the wire: change a text freely, never give an id a new meaning. */
const LAFLAR = {
  selam: ['Selam masaya!', 'selam'],
  hosgeldin: ['Hoş geldin, otur', 'selam'],
  'cay-koydum': ['Çayı koydum, bekliyorum', 'selam'],
  'kim-gelecek': ['Kim gelecek bakalım?', 'dusunuyor'],
  nerede: ['Nerede kaldınız?', 'hayaksi'],
  demli: ['Demli mi olsun, açık mı?', 'dusunuyor'],
  hazirim: ['Hazırım, başlayalım', 'tebrikler'],

  'goz-gore': ['Göz göre göre!', 'hayaksi'],
  'cayin-sogudu': ['Çayın soğudu', 'dusunuyor'],
  acele: ['Acele etme, demli düşün', 'dusunuyor'],
  'bu-neydi': ['Bu neydi şimdi?', 'hayaksi'],
  sans: ['Şansa bak şansa!', 'hayaksi'],
  'hadi-hadi': ['Hadi hadi, çay bitti', 'dusunuyor'],
  gordum: ['Ben bunu görmüştüm', 'tebrikler'],
  'caylar-senden': ['Çaylar senden galiba', 'tebrikler'],
  fal: ['Falında mı gördün?', 'dusunuyor'],

  'eline-saglik': ['Eline sağlık', 'tebrikler'],
  helal: ['Helal olsun', 'tebrikler'],
  'guzel-oynadin': ['Güzel oynadın', 'tebrikler'],
  ustasin: ['Ustasın', 'tebrikler'],
  kusura: ['Kusura bakma, şans', 'selam'],
  'canin-sag': ['Canın sağ olsun', 'selam'],
  'caylar-benden': ['Çaylar benden', 'selam'],

  'bir-el-daha': ['Bir el daha?', 'selam'],
  rovans: ['Rövanş isterim!', 'dusunuyor'],
  'sansim-yoktu': ['Bugün şansım yoktu', 'hayaksi'],
  sayilmaz: ['Bu el sayılmaz!', 'hayaksi'],
  ogrenirsin: ['Öğrenirsin, öğrenirsin', 'tebrikler'],
  'guzel-masa': ['Güzel masaydı', 'selam'],

  'tavla-sesbes': ['Şeş beş isterim!', 'tebrikler'],
  'tavla-zar': ['Zar mı tutuyorsun sen?', 'dusunuyor'],
  'tavla-kapi': ['Kapılar kapandı', 'tebrikler'],
  'tavla-kirdim': ['Kırdım, kusura bakma', 'selam'],
  'tavla-gelmez': ['Bu zar bana gelmez', 'hayaksi'],
  'tavla-mars': ['Mars kokusu var', 'tebrikler'],

  'satranc-sah': ['Şahına sahip çık', 'dusunuyor'],
  'satranc-vezir': ['Vezir gitti gidiyor', 'tebrikler'],
  'satranc-calistin': ['Buna evde mi çalıştın?', 'dusunuyor'],
  'satranc-at': ['Atı hesaba katmadın', 'tebrikler'],
  'satranc-piyon': ['Piyon deyip geçme', 'selam'],
  'satranc-gormedim': ['Onu görmemiştim', 'hayaksi'],

  'dama-mecbur': ['Yemek mecburi, buyur', 'selam'],
  'dama-cikiyor': ['Dama çıkıyorum', 'tebrikler'],
  'dama-azaldi': ['Taşların azaldı', 'dusunuyor'],
  'dama-elinle': ['Kendi elinle verdin', 'tebrikler'],
  'dama-sikistim': ['Köşeye sıkıştım', 'hayaksi'],

  'pisti-koku': ['Pişti kokusu alıyorum', 'tebrikler'],
  'pisti-vale': ['Valeyi mi saklıyorsun?', 'dusunuyor'],
  'pisti-yer': ['Yerdekiler benim', 'tebrikler'],
  'pisti-boyle': ['Pişti dediğin böyle olur', 'tebrikler'],
  'pisti-kagit': ['Kâğıt gelmiyor ki', 'hayaksi'],

  'batak-batarsin': ['Batarsın bak!', 'dusunuyor'],
  'batak-fazla': ['Bu ihale sana fazla', 'dusunuyor'],
  'batak-alan': ['İhaleyi alan düşünsün', 'selam'],
  'batak-ayakta': ['Batmadım, ayaktayım', 'tebrikler'],
  'batak-kagit': ['Bu kâğıtla ne yapayım?', 'hayaksi'],

  'okey-saklayan': ['Okeyi kim saklıyor?', 'dusunuyor'],
  'okey-tas': ['Bir taş, bir taşçık!', 'hayaksi'],
  'okey-istaka': ['Istaka doldu taştı', 'hayaksi'],
  'okey-atma': ['Attığın taşa bak', 'tebrikler'],
  'okey-bitiyor': ['Bitiyorum, haberiniz olsun', 'tebrikler'],

  'tombala-cekildi': ['# çekildi mi?', 'dusunuyor'],
  'tombala-kapat': ['# çekildi, kapat!', 'hayaksi'],
  'tombala-gelmedi': ['# daha gelmedi', 'selam'],
  'tombala-tek': ['Tek sayı kaldı!', 'tebrikler'],
  'tombala-torba': ['Torbayı iyi karıştır', 'dusunuyor'],
  'tombala-koku': ['Çinko kokusu alıyorum', 'tebrikler'],
  'tombala-kagit': ['Kâğıdım bitti!', 'hayaksi'],

  'vay-be': ['Vay be', 'tebrikler'],
  'orasi-olmaz': ['Orası olmaz!', 'hayaksi'],
  'geldim-izle': ['Çayımı aldım geldim', 'selam'],
  kolay: ['Kolay gelsin', 'selam'],
  nefes: ['Nefesimi tuttum', 'dusunuyor'],
  kizisti: ['Bu masa kızıştı', 'tebrikler'],
  'kazanan-cay': ['Kazanan bana çay ısmarlasın', 'selam'],
} as const satisfies Record<string, readonly [string, LafMood]>;

export type LafId = keyof typeof LAFLAR;

export interface LafGrubu {
  id: string;
  name: string;
  laflar: readonly LafId[];
}

const HOSBES: LafGrubu = { id: 'hosbes', name: 'Hoş beş', laflar: ['selam', 'hosgeldin', 'cay-koydum', 'kim-gelecek', 'nerede', 'demli', 'hazirim'] };
const LAF_AT: LafGrubu = { id: 'laf', name: 'Laf at', laflar: ['goz-gore', 'cayin-sogudu', 'acele', 'bu-neydi', 'sans', 'hadi-hadi', 'gordum', 'caylar-senden', 'fal'] };
const GONUL_AL: LafGrubu = { id: 'gonul', name: 'Gönül al', laflar: ['eline-saglik', 'helal', 'guzel-oynadin', 'ustasin', 'kusura', 'canin-sag', 'caylar-benden'] };
const EL_BITTI: LafGrubu = { id: 'bitti', name: 'El bitti', laflar: ['bir-el-daha', 'rovans', 'eline-saglik', 'sansim-yoktu', 'sayilmaz', 'ogrenirsin', 'guzel-masa'] };
const IZLEYEN: LafGrubu = { id: 'izleyen', name: 'Yan masadan', laflar: ['vay-be', 'geldim-izle', 'helal', 'ustasin', 'orasi-olmaz', 'nefes', 'kizisti', 'kolay', 'kazanan-cay'] };

/** Lines of one game, by its id. They never tell what is in a hand. */
const OYUNUN: Record<string, readonly LafId[]> = {
  tavla: ['tavla-sesbes', 'tavla-zar', 'tavla-kapi', 'tavla-kirdim', 'tavla-gelmez', 'tavla-mars'],
  satranc: ['satranc-sah', 'satranc-vezir', 'satranc-calistin', 'satranc-at', 'satranc-piyon', 'satranc-gormedim'],
  dama: ['dama-mecbur', 'dama-cikiyor', 'dama-azaldi', 'dama-elinle', 'dama-sikistim'],
  pisti: ['pisti-koku', 'pisti-vale', 'pisti-yer', 'pisti-boyle', 'pisti-kagit'],
  batak: ['batak-batarsin', 'batak-fazla', 'batak-alan', 'batak-ayakta', 'batak-kagit'],
  tombala: ['tombala-cekildi', 'tombala-kapat', 'tombala-gelmedi', 'tombala-tek', 'tombala-torba', 'tombala-koku', 'tombala-kagit'],
  okey: ['okey-saklayan', 'okey-tas', 'okey-istaka', 'okey-atma', 'okey-bitiyor'],
};

export type MasaPhase = 'bekle' | 'oyun' | 'bitti';

/** What someone can say right now, the most fitting group first. */
export function lafGroups(seated: boolean, phase: MasaPhase, game: { id: string; title: string }): readonly LafGrubu[] {
  if (!seated) return [IZLEYEN];
  if (phase === 'bekle') return [HOSBES, LAF_AT];
  if (phase === 'bitti') return [EL_BITTI, LAF_AT, GONUL_AL];
  const own = OYUNUN[game.id];
  return [...(own ? [{ id: 'oyun', name: game.title, laflar: own }] : []), LAF_AT, GONUL_AL];
}

export const isLafId = (v: unknown): v is LafId => typeof v === 'string' && Object.hasOwn(LAFLAR, v);
/** A few lines are about a number; "#" in the text is where it goes. */
export const takesNumber = (id: LafId): boolean => LAFLAR[id][0].startsWith('#');
export const isSayi = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 90;
export function lafText(id: LafId, sayi?: number): string {
  const text = LAFLAR[id][0];
  if (!takesNumber(id)) return text;
  if (sayi !== undefined) return text.replace('#', String(sayi));
  // Without a number: "Çekildi, kapat!", and the question keeps a gap to fill in.
  return id === 'tombala-cekildi' ? `… ${text.slice(2)}` : text.charAt(2).toLocaleUpperCase('tr') + text.slice(3);
}
export const lafMood = (id: LafId): LafMood => LAFLAR[id][1];

const WATCHER_IDS: ReadonlySet<LafId> = new Set(IZLEYEN.laflar);
const PLAYER_IDS: ReadonlySet<LafId> = new Set([HOSBES, LAF_AT, GONUL_AL, EL_BITTI].flatMap((g) => g.laflar).concat(Object.values(OYUNUN).flat()));

/** Watchers have lines of their own, so nobody coaches from the next table. */
export const maySay = (id: LafId, seated: boolean): boolean => (seated ? PLAYER_IDS : WATCHER_IDS).has(id);
