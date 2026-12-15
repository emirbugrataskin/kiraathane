import { playTime } from '../shared/logic';
import type { GameGuide, PlayTime } from '../types';
import { REVEAL_MS, type TahminSettings } from './logic';

export const TAHMIN_GUIDE: GameGuide = {
  tagline: 'Sayıyı tahmin et, kendine ne kadar güvendiğini fişle göster.',
  steps: [
    'Cevabı bir sayı olan bir soru gelir: "İstanbul’da kaç köprü var?" gibi.',
    'Tahminini yaz ve yanına 1x, 2x ya da 3x güven fişi koy.',
    'En yakın tahmin fişi kadar kazanır; en uzak tahmin yüksek fiş bastıysa kaybeder.',
    'Herkesin tahmini sırayla açılır, gerçek sayı en sonda gelir.',
  ],
  tags: ['Tahmin', 'Blöf', 'Sayılar'],
  bestPlayers: [3, 16],
  familiarity: { az: 3, orta: 3, cok: 2 },
  pitch: 'Bilgi kadar cesaret de ister; yeni tanışan ekiplerde bile hemen ısınır.',
};

export function tahminEstimate(settings: TahminSettings): PlayTime {
  const reveal = REVEAL_MS / 1000;
  return playTime(settings.questions * (settings.secondsPerQuestion * 0.5 + reveal), settings.questions * (settings.secondsPerQuestion + reveal));
}
