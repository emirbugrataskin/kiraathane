import { playTime } from '../shared/logic';
import type { GameGuide, PlayTime } from '../types';
import { DRAW_MS, REVEAL_STEP_MS, REVEAL_TOTAL_MS, type IsimSettings } from './logic';

export const ISIM_GUIDE: GameGuide = {
  tagline: 'Çocukluğun kâğıt oyunu: harf çıkar, beş sütunu ilk dolduran "DUR!" der.',
  steps: [
    'Torbadan bir harf çıkar; herkes İsim, Şehir, Hayvan, Bitki ve Ünlü sütunlarını o harfle doldurur.',
    'Beşini de dolduran "DUR!" diyebilir: diğerlerine son 10 saniye kalır.',
    'Listede olan kelimeleri sistem kabul eder; olmayanları masa "Geçer" ya da "Geçmez" diye oylar.',
    'Sütunda tek doğru cevap 20, kendine özgü cevap 10, başkasıyla aynı cevap 5 puan.',
  ],
  tags: ['Kelime', 'Hız', 'Nostalji'],
  bestPlayers: [3, 12],
  familiarity: { az: 3, orta: 3, cok: 3 },
  pitch: 'Kuralını herkes bilir, anlatmaya gerek yok; itiraz oylaması da kahkahayı garantiler.',
};

/** A brisk table stops at about half time and votes quickly; a slow one runs every clock out. */
export function isimEstimate(settings: IsimSettings): PlayTime {
  const fixed = (DRAW_MS + 5 * REVEAL_STEP_MS + REVEAL_TOTAL_MS) / 1000;
  return playTime(settings.rounds * (fixed + settings.secondsPerRound * 0.5 + 8), settings.rounds * (fixed + settings.secondsPerRound + 30));
}
