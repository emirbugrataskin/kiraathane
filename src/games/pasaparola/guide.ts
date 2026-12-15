import { playTime } from '../shared/logic';
import type { GameGuide, PlayTime } from '../types';
import { REVEAL_MS, type PasaSettings } from './logic';

export const PASA_GUIDE: GameGuide = {
  tagline: 'Harfi verilen kelimeyi en hızlı kim bulacak?',
  steps: [
    'Ekranda bir tanım ve kelimenin baş harfi belirir; herkes aynı soruyu aynı anda görür.',
    'Cevabını yazıp gönder. Ne kadar erken bilirsen o kadar çok puan alırsın.',
    'Yanlış cevap puan götürür, emin değilsen beklemek de bir taktiktir.',
    'Süre bitince doğru cevap açılır, alfabe sonuna kadar böyle devam eder.',
  ],
  tags: ['Bilgi', 'Hız', 'Kelime'],
  bestPlayers: [2, 20],
  familiarity: { az: 3, orta: 3, cok: 2 },
  pitch: 'Kimseyi tanımak gerekmez: herkes aynı anda oynar, buzları hızla kırar.',
};

/** Fast tables answer well before the clock; the reveal always takes its time. */
export function pasaEstimate(settings: PasaSettings): PlayTime {
  const reveal = REVEAL_MS / 1000;
  return playTime(settings.questions * (settings.secondsPerQuestion * 0.45 + reveal), settings.questions * (settings.secondsPerQuestion + reveal));
}
