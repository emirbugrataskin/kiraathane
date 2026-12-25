import type { GameGuide, PlayTime } from '../types';
import type { TombalaSettings } from './logic';

export const tombalaGuide: GameGuide = {
  tagline: 'Kartını al, taşı dinle, kâğıdı koy. Önce çinko, sonra tombala!',
  steps: [
    'Desteden 1, 2 ya da 3 kart seç. Kartın tanesi 2 pul, bir kartı kim önce aldıysa onundur.',
    'Masayı kuran satışı kapatınca torba karışır ve taşlar kendiliğinden çekilir.',
    'Çekilen sayı kartında varsa üstüne dokun, kâğıdı koy. Koymazsan sayılmaz.',
    'Yalnızca son üç taş görünür. Kaçırdığın sayıyı sonradan da kapatabilirsin, emin değilsen masaya sor.',
    'Çıkmamış bir sayıya dokunursan elin üç saniye havada kalır.',
    'Bir kartta ilk satırı bitiren çinkoyu, iki satırı bitiren ikinci çinkoyu, bütün kartı bitiren tombalayı yapar. Ortadaki pul 20, 30 ve 50 pay olur; aynı taşta yapanlar paylaşır.',
    'Torbayı kart alan herkesin tarayıcısı birlikte karıştırır: taşların sırasını kimse seçemez, masayı kuran bile.',
  ],
  tags: ['Şans', 'Kalabalık'],
  bestPlayers: [4, 15],
  familiarity: { az: 3, orta: 3, cok: 3 },
  pitch: 'Bütün ekip aynı masada, yılbaşı gibi.',
};

/** From buying the cards to the tombala: around the 75th tile with a few players, sooner with many. */
export function tombalaMinutes(settings: TombalaSettings, players: number): PlayTime {
  const tiles = (count: number) => Math.round((count * settings.hiz) / 60);
  return { min: tiles(players > 8 ? 60 : 68) + 1, max: tiles(90) + 3 };
}
