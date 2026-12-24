import type { GameGuide, PlayTime } from '../types';
import type { DamaSettings } from './logic';

export const damaGuide: GameGuide = {
  tagline: 'Kesme şekerler lokumlara karşı: düz git, yan git, yemeden geçme.',
  steps: [
    'Taşlar bir kare ileri ya da yana gider; geri gitmek ve çapraz yok.',
    'Önündeki ya da yanındaki rakip taşın arkası boşsa üstünden atlayıp yersin; yemek zorunludur.',
    'Birden çok yol varsa en çok taş yiyen yol oynanır; yenen taş hemen kalkar, aynı hamlede devam edebilirsin.',
    'Son sıraya varan taş dama olur, taç takar ve dört yöne istediği kadar gider.',
    'Rakibin taşını bitiren ya da onu hamlesiz bırakan kazanır.',
  ],
  tags: ['Saf akıl', 'Karşılıklı'],
  bestPlayers: [2, 2],
  familiarity: { az: 3, orta: 3, cok: 3 },
  pitch: 'Öğrenmesi iki dakika, rövanşı bitmez.',
};

export function damaMinutes(settings: DamaSettings): PlayTime {
  // Around 35 moves a side; nobody uses a whole move clock every time.
  return settings.sure === 30 ? { min: 5, max: 12 } : { min: 6, max: 15 };
}
