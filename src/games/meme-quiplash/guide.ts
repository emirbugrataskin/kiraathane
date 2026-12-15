import { playTime } from '../shared/logic';
import type { GameGuide, PlayTime } from '../types';
import { COLLECT_MS, REVEAL_MS, type MemeSettings } from './logic';

export const MEME_GUIDE: GameGuide = {
  tagline: 'Görsele en iyi altyazıyı yaz, favorine oy ver.',
  steps: [
    'Her tur bir görsel gelir; isterseniz ekipten kendi fotoğraflarınızı da yükleyebilirsiniz.',
    'Görselin üstüne ve altına en komik yazını yaz.',
    'Bütün memeler isimsiz gösterilir, en iyisine oy ver. Kendine oy veremezsin.',
    'En çok oyu alan kazanır; birinciler oyun sonunda PNG olarak indirilir.',
  ],
  tags: ['Yaratıcı', 'Mizah', 'Oylama'],
  bestPlayers: [4, 12],
  familiarity: { az: 1, orta: 3, cok: 3 },
  pitch: 'Ekibin iç şakaları burada parlar; en çok gülünen oyun genelde budur.',
};

export function memeEstimate(settings: MemeSettings): PlayTime {
  const collect = settings.uploads ? COLLECT_MS / 1000 : 0;
  const reveal = REVEAL_MS / 1000;
  return playTime(
    collect * 0.6 + settings.rounds * ((settings.secondsToWrite + settings.secondsToVote) * 0.6 + reveal),
    collect + settings.rounds * (settings.secondsToWrite + settings.secondsToVote + reveal),
  );
}

export const SPRINT_CAPS_GUIDE: GameGuide = {
  tagline: 'Sprintten bir anıyı görsele altyazı yaz, kazanan retronun açıklaması olsun.',
  steps: [
    'Herkes aynı komik görseli görür.',
    'Altına sprintte yaşadığın bir olayı tek satır altyazı olarak yaz.',
    'Altyazılar isimsiz gösterilir, en yaratıcısına oy ver. Kendine oy veremezsin.',
    'Kazanan altyazıya "Retroya!" damgası basılır; kopyalayıp retro panosunun açıklamasına yapıştır.',
  ],
  tags: ['Retro', 'Yaratıcı', 'Mizah'],
  bestPlayers: [4, 12],
  familiarity: { az: 1, orta: 3, cok: 3 },
  pitch: 'Retroya kısa ve komik bir giriş; sprintin hikâyesi tek bir altyazıya sığar.',
};
