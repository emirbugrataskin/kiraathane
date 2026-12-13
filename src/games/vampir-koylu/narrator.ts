/**
 * The narrator's lines. The host picks a random `variant` number in the game logic; the screens
 * turn it into a line here, so every seat and the TV read the same sentence.
 *
 * Names are always used bare (no suffix after them), so Turkish vowel harmony never goes wrong.
 */

const pickLine = (lines: readonly string[], variant: number): string => lines[Math.abs(Math.trunc(variant)) % lines.length] ?? lines[0] ?? '';
const fill = (line: string, values: Record<string, string>): string => line.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '');

const NIGHTFALL = [
  'Gece çöktü. Köy uykuya daldı; bazıları hariç.',
  'Lambalar söndü, kapılar sürgülendi. Dışarıda bir şey kanat çırpıyor.',
  'Ay bulutun arkasına girdi. Bu hiç iyiye işaret değil.',
  'Köy uyuyor. Birinin karnı ise fena halde aç.',
  'Kahve kapandı, sokaklar boşaldı. Çatılarda bir gölge dolaşıyor.',
];

const DAWN_DEATH = [
  'Horoz öttü, köy uyandı. {name} ise uyanmadı: boynunda iki küçük iz var.',
  'Sabah çayı demlendi ama bir bardak boşta kaldı. {name} bu geceyi çıkaramadı.',
  '{name} kapıyı açmadı. Pencere açık, yatak boş, perdede bir yarasa tüyü.',
  'Kahvede bir sandalye boş: {name} dün gece son çayını içmiş.',
  'Fırıncı ekmeği kapıya bıraktı, alan olmadı. {name} artık aramızda değil.',
  'Köpekler gece boyu havladı. Sabah anlaşıldı: {name} bir daha uyanmayacak.',
];

const DAWN_QUIET = [
  'Horoz öttü, köy uyandı ve sayım tam. Vampirler bu gece aç kaldı.',
  'Sabah oldu, herkes yerinde. Birinin dişleri boşa gıcırdadı.',
  'Köy uyandı. Eksik yok, fazla yok. Biri bu gece çok şanslıydı.',
  'Bu gece kimse ölmedi! Kahvede sabah çayları müesseseden.',
  'Gece sessiz geçti. Fazla sessiz. Yine de herkes kahvaltıda.',
];

const HANGED = [
  'Köy kararını verdi. {name} için ip hazırlandı.',
  'Oylar sayıldı, itiraz dinlenmedi: {name} köy meydanında asıldı.',
  'Kalabalık homurdandı, defter kapandı. {name} asıldı.',
  'Meydandaki çınarın altı bugün kalabalık. {name} son sözünü söyleyemeden asıldı.',
];

const HANGED_JESTER = [
  '{name} asılırken kahkaha atıyordu. Soytarı tam da bunu istiyordu!',
  'İp gerildi, {name} selam verdi. Köy az önce Soytarıya oyunu kazandırdı.',
];

const TIE = [
  'Oylar eşit çıktı. İp bu akşam boş kaldı.',
  'Köy ikiye bölündü, kimse asılmadı. Vampirler bıyık altından gülüyor.',
  'Karar çıkmadı. Herkes evine dağıldı, kapılar iki kez kilitlendi.',
];

const NOBODY = [
  'Köy kimseyi asmamaya karar verdi. Umarız doğru karardır.',
  'Bugün ip kullanılmadı. Gece yine uzun olacak.',
  'Meydan boş kaldı. Vampirler bu karara çok sevindi.',
];

const HUNTER_AIMS = [
  '{name} Avcıymış! Yere düşmeden önce tüfeğine uzanıyor…',
  'Bir dakika: {name} Avcıymış. Son kurşunu hâlâ namluda.',
];

const HUNTER_SHOT = [
  'Tüfek patladı. {name} son kurşununu {target} için kullandı.',
  '{name} giderayak nişan aldı: {target} yere yığıldı.',
];

const HUNTER_HELD = ['{name} tetiği çekemedi. Kurşun namluda kaldı.', '{name} nişan aldı, sonra vazgeçti. Tüfek sustu.'];

const VILLAGE_WINS = ['Son vampir de gitti. Köy bu gece kapıları kilitlemeden uyuyacak.', 'Köy kazandı! Sarımsaklar kilere, kazıklar odunluğa kaldırıldı.'];
const VAMPIRES_WIN = ['Vampirler köylülere yetişti. Bu köyde artık lambalar yanmayacak.', 'Vampirler kazandı! Kahvenin yeni müdavimleri gündüz pek uğramıyor.'];

export const nightfallLine = (variant: number): string => pickLine(NIGHTFALL, variant);

export const dawnLine = (victim: string | null, variant: number): string =>
  victim === null ? pickLine(DAWN_QUIET, variant) : fill(pickLine(DAWN_DEATH, variant), { name: victim });

export function verdictLine(result: { hanged: string | null; tie: boolean; jester: boolean }, variant: number): string {
  if (result.hanged !== null) return fill(pickLine(result.jester ? HANGED_JESTER : HANGED, variant), { name: result.hanged });
  return pickLine(result.tie ? TIE : NOBODY, variant);
}

export const hunterAimsLine = (hunter: string, variant: number): string => fill(pickLine(HUNTER_AIMS, variant), { name: hunter });

export const hunterShotLine = (hunter: string, target: string | null, variant: number): string =>
  target === null ? fill(pickLine(HUNTER_HELD, variant), { name: hunter }) : fill(pickLine(HUNTER_SHOT, variant), { name: hunter, target });

export const winLine = (winner: 'koy' | 'vampir', variant: number): string => pickLine(winner === 'koy' ? VILLAGE_WINS : VAMPIRES_WIN, variant);

/** Every line there is, for the tests. */
export const ALL_LINES: readonly string[] = [
  ...NIGHTFALL,
  ...DAWN_DEATH,
  ...DAWN_QUIET,
  ...HANGED,
  ...HANGED_JESTER,
  ...TIE,
  ...NOBODY,
  ...HUNTER_AIMS,
  ...HUNTER_SHOT,
  ...HUNTER_HELD,
  ...VILLAGE_WINS,
  ...VAMPIRES_WIN,
];
