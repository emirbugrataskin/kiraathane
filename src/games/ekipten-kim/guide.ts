import { playTime } from '../shared/logic';
import type { GameGuide, PlayTime } from '../types';
import { MAX_FACTS, OWNER_MS, PICKS_MS, type EkipSettings } from './logic';

export const EKIP_GUIDE: GameGuide = {
  tagline: 'Az bilinen bilgi kime ait: ekibini ne kadar tanıyorsun?',
  steps: [
    'Herkes kendisi hakkında kimsenin bilmediği birkaç şey yazar.',
    'Bilgiler tek tek ve isimsiz olarak ekrana gelir.',
    'Bilginin kime ait olduğunu tahmin et; doğru bilen puan alır.',
    'Seni bilemeyen herkes sana puan kazandırır, sırrını iyi seç.',
  ],
  tags: ['Tanışma', 'Sosyal', 'Tahmin'],
  bestPlayers: [4, 12],
  familiarity: { az: 1, orta: 3, cok: 3 },
  pitch: 'Ekibi birbirine biraz daha yaklaştırır; az bilinen hikâyeler masaya düşer.',
};

export function ekipEstimate(settings: EkipSettings, players: number): PlayTime {
  const facts = Math.min(MAX_FACTS, Math.max(players, 3) * settings.factsPerPlayer);
  const reveal = (PICKS_MS + OWNER_MS) / 1000;
  return playTime(
    settings.secondsToWrite * 0.6 + facts * (settings.secondsToGuess * 0.5 + reveal),
    settings.secondsToWrite + facts * (settings.secondsToGuess + reveal),
  );
}

export const KIM_SOYLEDI_GUIDE: GameGuide = {
  tagline: 'Sprintin en çok tekrarlanan cümlesi kimin ağzından çıktı?',
  steps: [
    'Herkes sprint boyunca en çok söylediği cümleyi yazar.',
    'Cümleler tek tek, isimsiz ve konuşma balonunda ekrana gelir.',
    'Cümleyi kimin söylediğini tahmin et; doğru bilen puan alır.',
    'Seni bilemeyen herkes sana puan kazandırır: seni ele vermeyen bir cümle seç.',
  ],
  tags: ['Retro', 'Sosyal', 'Tahmin'],
  bestPlayers: [4, 12],
  familiarity: { az: 0, orta: 2, cok: 3 },
  pitch: 'Retroya gülerek girmek için: sprintin klasik lafları ve sahipleri ortaya çıkar.',
};
