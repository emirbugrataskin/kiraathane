import type { EkipKind } from './logic';

/** Everything Ekipten Kim? and Kim Söyledi? say differently. The rules are the same. */
export interface EkipWords {
  /** "Bilgi 3/8", "Söz 3/8". */
  unit: string;
  /** Lower case, after an ordinal: "İkinci bilgi". */
  unitLower: string;
  collectLabel: string;
  /** The heading while writing, for one or for n texts. */
  writeTitle(n: number): string;
  stageTitle(n: number): string;
  stageSub: string;
  singleLabel: string;
  examples: readonly string[];
  hint(ownerPoints: number): string;
  submit(n: number): string;
  sent: string;
  duplicate: string;
  whose: string;
  mine(ownerPoints: number): string;
  nobodyGuessed: string;
  everyoneKnew: string;
  noGuess: string;
  next: string;
  countLabel: string;
  countOption(n: number): string;
}

export const WORDS: Record<EkipKind, EkipWords> = {
  facts: {
    unit: 'Bilgi',
    unitLower: 'bilgi',
    collectLabel: 'Bilgi toplama',
    writeTitle: (n) => `Kendin hakkında ekibin bilmediği ${n === 1 ? 'bir şey' : `${n} şey`} yaz`,
    stageTitle: (n) => `Herkes kendisi hakkında az bilinen ${n === 1 ? 'bir şey' : `${n} şey`} yazıyor`,
    stageSub: 'Birazdan bilgiler tek tek gelecek: kime ait olduğunu tahmin edeceksiniz.',
    singleLabel: 'Hakkında az bilinen bir şey',
    examples: ['Lisede rock grubum vardı', 'Üç yıl satranç turnuvalarına katıldım', 'Paraşütle atladım'],
    hint: (p) => `Gerçek olsun ama herkesin bildiği bir şey olmasın: seni bilemeyen her kişi sana ${p} puan kazandırır. Adını yazma.`,
    submit: (n) => (n === 1 ? 'Bilgiyi gönder' : 'Bilgileri gönder'),
    sent: 'Bilgilerin alındı. Diğerleri yazıyor; kimin ne yazdığı birazdan tahmin edilecek.',
    duplicate: 'İki bilgi aynı olamaz.',
    whose: 'Bu bilgi kimin?',
    mine: (p) => `Bu senin bilgin. Belli etme: seni bilemeyen her kişi sana ${p} puan kazandırır.`,
    nobodyGuessed: 'Bu bilgini kimse tahmin etmedi.',
    everyoneKnew: 'Herkes seni tanıyor: bu bilgiden puan yok.',
    noGuess: 'Bu bilgide tahmin yapmadın.',
    next: 'Sıradaki bilgi',
    countLabel: 'Bilgi sayısı',
    countOption: (n) => `Kişi başı ${n} bilgi`,
  },
  quotes: {
    unit: 'Söz',
    unitLower: 'söz',
    collectLabel: 'Söz toplama',
    writeTitle: (n) => `Bu sprint en çok söylediğin ${n === 1 ? 'cümleyi' : `${n} cümleyi`} yaz`,
    stageTitle: (n) => `Herkes bu sprint en çok söylediği ${n === 1 ? 'cümleyi' : `${n} cümleyi`} yazıyor`,
    stageSub: 'Birazdan cümleler tek tek gelecek: kimin ağzından çıktığını tahmin edeceksiniz.',
    singleLabel: 'Sprintte en çok söylediğin cümle',
    examples: ['Bende çalışıyordu ama', 'Bunu bir sonraki sprinte alalım', 'Beş dakikalık bir iş'],
    hint: (p) => `Gerçekten senin ağzından çıkmış olsun, ama hemen ele vermesin: seni bilemeyen her kişi sana ${p} puan kazandırır. Adını yazma.`,
    submit: (n) => (n === 1 ? 'Cümleyi gönder' : 'Cümleleri gönder'),
    sent: 'Cümlen alındı. Diğerleri yazıyor; kimin ne dediği birazdan tahmin edilecek.',
    duplicate: 'İki cümle aynı olamaz.',
    whose: 'Bunu kim söyledi?',
    mine: (p) => `Bu senin cümlen. Belli etme: seni bilemeyen her kişi sana ${p} puan kazandırır.`,
    nobodyGuessed: 'Bu cümleni kimse tahmin etmedi.',
    everyoneKnew: 'Herkes bu lafı senden duymuş: bu cümleden puan yok.',
    noGuess: 'Bu cümlede tahmin yapmadın.',
    next: 'Sıradaki söz',
    countLabel: 'Cümle sayısı',
    countOption: (n) => `Kişi başı ${n} cümle`,
  },
};
