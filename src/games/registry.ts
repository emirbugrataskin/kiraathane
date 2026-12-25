import { damaGame } from './dama';
import { ekiptenKimGame, kimSoylediGame } from './ekipten-kim';
import { fibbageGame } from './fibbage';
import { isimSehirGame } from './isim-sehir';
import { memeQuiplashGame, sprintCapsGame } from './meme-quiplash';
import { pasaparolaGame } from './pasaparola';
import { pingGame } from './ping';
import { tahminPokeriGame } from './tahmin-pokeri';
import { batakGame } from './batak';
import { okeyGame } from './okey';
import { pistiGame } from './pisti';
import { satrancGame } from './satranc';
import { tavlaGame } from './tavla';
import { tombalaGame } from './tombala';
import type { RegisteredGame } from './types';
import { vampirKoyluGame } from './vampir-koylu';

/**
 * Every game module the app knows, in the order the lobby shows them.
 * Adding a game = a folder under `src/games/` + one line here.
 */
export const GAMES: readonly RegisteredGame[] = [pasaparolaGame, tahminPokeriGame, fibbageGame, ekiptenKimGame, kimSoylediGame, memeQuiplashGame, sprintCapsGame, isimSehirGame, vampirKoyluGame, tombalaGame, pingGame];

/** Sit-down games, played on a masa in the Salon (see `src/room/masa.ts`), in the order they are offered. */
export const MASA_GAMES: readonly RegisteredGame[] = [tavlaGame, satrancGame, damaGame, pistiGame, batakGame, okeyGame];

export type GameLookup = (id: string) => RegisteredGame | undefined;

export const findGame: GameLookup = (id) => GAMES.find((g) => g.id === id) ?? MASA_GAMES.find((g) => g.id === id);

/** What the lobby offers: debug modules only in development, or while nothing else exists. */
export function lobbyGames(dev: boolean): readonly RegisteredGame[] {
  const real = GAMES.filter((g) => g.debug !== true);
  return dev || real.length === 0 ? GAMES : real;
}

export const DEFAULT_GAME_ID = (GAMES.find((g) => g.debug !== true) ?? GAMES[0])?.id ?? '';

/** The games of PLAN.md plus the sprint retro games, for the home page. `id` matches the module's id once it exists. */
export const PLANNED_GAMES: readonly { id: string; title: string; summary: string }[] = [
  { id: 'pasaparola', title: 'Pasaparola', summary: 'Harfi verilen kelimeyi en hızlı kim bulacak?' },
  { id: 'tahmin-pokeri', title: 'Tahmin Pokeri', summary: 'Sayıyı tahmin et, kendine ne kadar güvendiğini fişle göster.' },
  { id: 'fibbage', title: 'Yalancı', summary: 'İnandırıcı bir yalan yaz, gerçeği diğerlerinin yalanları arasından seç.' },
  { id: 'ekipten-kim', title: 'Ekipten Kim?', summary: 'Az bilinen bilgi kime ait: ekibini ne kadar tanıyorsun?' },
  { id: 'kim-soyledi', title: 'Kim Söyledi?', summary: 'Retro ısınması: sprintin en çok tekrarlanan cümlesi kimin ağzından çıktı?' },
  { id: 'meme-quiplash', title: 'Meme Quiplash', summary: 'Görsele en iyi altyazıyı yaz, favorine oy ver.' },
  { id: 'sprint-caps', title: "Sprint Caps'i", summary: 'Retro ısınması: sprintten bir anıyı görsele altyazı yaz, kazanan retronun açıklaması olsun.' },
  { id: 'isim-sehir', title: 'İsim Şehir', summary: 'Harf çıkar, beş sütunu ilk dolduran "DUR!" der; listede olmayanı masa oylar.' },
  { id: 'vampir-koylu', title: 'Vampir Köylü', summary: 'Gizli roller, gece ve gündüz: köy vampirleri bulabilecek mi?' },
  { id: 'tombala', title: 'Tombala', summary: 'Kartını al, çekilen sayıyı kendin kapat: çinko, ikinci çinko, tombala!' },
  { id: 'telefon', title: 'Telefon', summary: 'Yaz, çiz, tarif et: cümle zincirin sonunda neye dönüşecek?' },
  { id: 'ciz-bil', title: 'Çiz & Bil', summary: 'Biri çizer, diğerleri canlı izleyip tahmin eder.' },
];
