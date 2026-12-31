/**
 * Vampir Köylü: the roles and who gets which.
 *
 * A small table plays the classic game (vampire, doctor, seer, villagers). As the table grows,
 * one new role joins at a time, so a crowded game has more going on without anyone having to
 * learn nine roles at a table of five.
 */

export type Role = 'koylu' | 'vampir' | 'doktor' | 'gozcu' | 'avci' | 'sarimsakci' | 'soytari' | 'usak' | 'muhtar';

/** `koy` and `vampir` win as teams; `tek` (the jester) wins alone. */
export type Team = 'koy' | 'vampir' | 'tek';

export type CastMode = 'auto' | 'classic';

export interface RoleInfo {
  name: string;
  team: Team;
  /** One line under the name on the role card. */
  motto: string;
  /** What the role does, in the second person. */
  about: string;
  /** The question on this role's screen at night. Everyone has one, so every screen looks alike. */
  nightTitle: string;
  nightHint: string;
  /** Button label for locking the night's choice. */
  nightVerb: string;
}

export const ROLES: Record<Role, RoleInfo> = {
  koylu: {
    name: 'Köylü',
    team: 'koy',
    motto: 'Özel gücün yok, ama aklın var.',
    about: 'Gündüz tartış, oyunla vampirleri köyden at. Gece içine doğanı not et: sezgin tutarsa puan alırsın.',
    nightTitle: 'Bu gece kimden şüpheleniyorsun?',
    nightHint: 'Sadece sen görürsün. Şüphelendiğin kişi vampirse sezgi puanı alırsın.',
    nightVerb: 'Şüphemi kilitle',
  },
  vampir: {
    name: 'Vampir',
    team: 'vampir',
    motto: 'Geceleri acıkırsın.',
    about:
      'Her gece diğer vampirlerle birlikte bir kurban seçersin. Gündüz masum bir köylü gibi davran: sayınız köylülere yetişirse köy sizindir. Köyün tek vampiriysen Gözcü sana baktığı sabah ensende bir bakış hissedersin.',
    nightTitle: 'Bu gece kimi ısırıyorsunuz?',
    nightHint: 'Diğer vampirlerin seçimi anında görünür. Anlaşamazsanız kurbanı kura belirler.',
    nightVerb: 'Kurbanı kilitle',
  },
  doktor: {
    name: 'Doktor',
    team: 'koy',
    motto: 'Çantan hep hazır.',
    about: 'Her gece bir kişiyi korursun; vampirler ona gelirse ölmez. Kendini de koruyabilirsin, ama aynı kişiyi iki gece üst üste koruyamazsın.',
    nightTitle: 'Bu gece kimin başında bekliyorsun?',
    nightHint: 'Vampirler ona gelirse kurtulur. Dün koruduğun kişiyi bu gece seçemezsin.',
    nightVerb: 'Nöbeti kilitle',
  },
  gozcu: {
    name: 'Gözcü',
    team: 'koy',
    motto: 'Karanlıkta herkesten iyi görürsün.',
    about:
      'Her gece bir kişiyi gözetlersin; sabah onun vampir olup olmadığını öğrenirsin. Bildiğini köye inandırmak sana kalmış. Köyde tek vampir varsa ilk gece uyursun, gözetlediğin vampir de bunu hisseder.',
    nightTitle: 'Bu gece kimi gözetliyorsun?',
    nightHint: 'Sabah olunca onun vampir olup olmadığını sadece sen öğrenirsin.',
    nightVerb: 'Gözetlemeyi kilitle',
  },
  avci: {
    name: 'Avcı',
    team: 'koy',
    motto: 'Giderken yalnız gitmezsin.',
    about: 'Ölürsen, ister gece ısırıl ister gündüz asıl, son kurşununla birini yanında götürürsün. İyi nişan al.',
    nightTitle: 'Bu gece kimden şüpheleniyorsun?',
    nightHint: 'Sadece sen görürsün. Şüphelendiğin kişi vampirse sezgi puanı alırsın.',
    nightVerb: 'Şüphemi kilitle',
  },
  sarimsakci: {
    name: 'Sarımsakçı',
    team: 'koy',
    motto: 'Boynunda bir baş sarımsak asılı.',
    about: 'Vampirlerin ilk ısırığı sana işlemez: sarımsağın seni bir kez kurtarır. İkincisinde şansın yok.',
    nightTitle: 'Bu gece kimden şüpheleniyorsun?',
    nightHint: 'Sadece sen görürsün. Şüphelendiğin kişi vampirse sezgi puanı alırsın.',
    nightVerb: 'Şüphemi kilitle',
  },
  soytari: {
    name: 'Soytarı',
    team: 'tek',
    motto: 'Tek derdin asılmak.',
    about: 'Ne köyden yanasın ne vampirlerden. Köy seni asarsa sen kazanırsın. Şüphe çek, ama fazla belli etme.',
    nightTitle: 'Bu gece kimin aklını karıştıracaksın?',
    nightHint: 'Gece yapacak bir işin yok; yarın kimin üstüne oynayacağını düşün. Seçimin kimseyi etkilemez.',
    nightVerb: 'Planımı kilitle',
  },
  usak: {
    name: 'Uşak',
    team: 'vampir',
    motto: 'İnsansın, ama efendilerin vampir.',
    about: 'Vampirleri tanırsın, onlar seni tanımaz. Gözcü sana bakarsa köylü görür. Vampirler kazanırsa sen de kazanırsın: gündüz onları koru.',
    nightTitle: 'Bu gece efendilerin kime gitsin isterdin?',
    nightHint: 'Dileğin onlara ulaşmaz; gündüz oyunla yardım edebilirsin.',
    nightVerb: 'Dileğimi kilitle',
  },
  muhtar: {
    name: 'Muhtar',
    team: 'koy',
    motto: 'Mührün ağırdır.',
    about: 'Oylamada oyun iki sayılır. Muhtar olduğunu kimse bilmez; açık edersen vampirlerin ilk durağı olursun.',
    nightTitle: 'Bu gece kimden şüpheleniyorsun?',
    nightHint: 'Sadece sen görürsün. Şüphelendiğin kişi vampirse sezgi puanı alırsın.',
    nightVerb: 'Şüphemi kilitle',
  },
};

export const TEAM_LABEL: Record<Team, string> = { koy: 'Köy tarafı', vampir: 'Vampir tarafı', tek: 'Tek başına' };

/** The order roles are listed in: by team, then by how much they do. */
export const ROLE_ORDER: readonly Role[] = ['vampir', 'usak', 'gozcu', 'doktor', 'avci', 'sarimsakci', 'muhtar', 'soytari', 'koylu'];

/** Village roles with no night power: their night pick is a hunch, and a right hunch pays. */
export const HUNCH_ROLES: readonly Role[] = ['koylu', 'avci', 'sarimsakci', 'muhtar'];

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 20;

/** PLAN.md: one vampire up to 7 players, two up to 11, three from 12. A fourth joins at 17. */
export function autoVampires(players: number): number {
  return players < 8 ? 1 : players < 12 ? 2 : players < 17 ? 3 : 4;
}

/** At most a third of the table: the most a host may choose by hand (6 players can bear 2). */
export function maxVampires(players: number): number {
  return Math.max(1, Math.floor(players / 3));
}

/** The smallest table that really gets `vampires` when the host asks for that many. */
export function playersForVampires(vampires: number): number {
  return Math.max(MIN_PLAYERS, vampires * 3);
}

/** The extra roles and the table size each one joins at. */
export const EXTRA_ROLES: readonly { from: number; role: Role }[] = [
  { from: 7, role: 'avci' },
  { from: 9, role: 'sarimsakci' },
  { from: 10, role: 'soytari' },
  { from: 11, role: 'usak' },
  { from: 13, role: 'muhtar' },
];

/**
 * The roles for a table of `players`, in `ROLE_ORDER`. `vampires` 0 means "by table size".
 * `classic` keeps to vampires, doctor and seer whatever the size.
 */
export function castFor(players: number, mode: CastMode, vampires = 0): Role[] {
  const n = Math.max(MIN_PLAYERS, Math.round(players));
  const fangs = Math.min(maxVampires(n), vampires > 0 ? Math.round(vampires) : autoVampires(n));
  const cast: Role[] = [...Array.from({ length: fangs }, (): Role => 'vampir'), 'doktor', 'gozcu'];
  if (mode === 'auto') {
    for (const extra of EXTRA_ROLES) if (n >= extra.from && cast.length < n - 2) cast.push(extra.role);
  }
  while (cast.length < n) cast.push('koylu');
  return sortRoles(cast);
}

export function sortRoles(roles: readonly Role[]): Role[] {
  return [...roles].sort((a, b) => ROLE_ORDER.indexOf(a) - ROLE_ORDER.indexOf(b));
}

/** "2 Vampir, 1 Doktor, 3 Köylü": the cast as a sentence. */
export function castLine(cast: readonly Role[]): string {
  const counts = new Map<Role, number>();
  for (const role of cast) counts.set(role, (counts.get(role) ?? 0) + 1);
  return ROLE_ORDER.filter((role) => counts.has(role))
    .map((role) => `${counts.get(role)} ${ROLES[role].name}`)
    .join(', ');
}

export const isRole = (v: unknown): v is Role => typeof v === 'string' && v in ROLES;
