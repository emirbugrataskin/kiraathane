import type { GameGuide, PlayTime } from '../types';
import type { BatakSettings } from './logic';

export const batakGuide: GameGuide = {
  tagline: 'İhaleyi al, kozunu söyle, dediğin kadar el topla. Yoksa battın!',
  steps: [
    'Dört kişi, herkes kendine. On üçer kâğıt dağıtılır, sırayla kaç el alacağını söylersin: en az 5, öncekinden büyük ya da pas.',
    'En yükseği söyleyen kozu seçer ve ilk kâğıdı atar. Herkes pas derse ilk konuşan 4 el için oynar.',
    'Yerdeki türden atılır, varsa büyüğüyle. O tür sende yoksa koz çakarsın, o da yoksa istediğini atarsın.',
    'Kozla çakılmadan kimse kozla çıkamaz. Eli en büyük kâğıt, koz varsa en büyük koz alır.',
    'İhaleyi tutan söylediği kadar puan alır, tutamayan o kadar kaybeder. Diğerleri el başına 1 puan alır; hiç el alamayan ihale kadar batar.',
    'Desteyi dört tarayıcı birlikte karıp kilitler, elini kimse göremez. El bitince oyun bütün kâğıtları denetler: tür saklayan ihaleyi öder.',
  ],
  tags: ['Kâğıt', 'Dört kişi'],
  bestPlayers: [4, 4],
  familiarity: { az: 2, orta: 3, cok: 3 },
  pitch: 'Dördüncü aranıyor!',
};

export const batakMinutes = (settings: BatakSettings): PlayTime => ({ min: settings.el * 3, max: settings.el * 5 });
