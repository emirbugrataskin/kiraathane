import type { GameGuide, PlayTime } from '../types';
import type { OkeySettings } from './logic';

export const okeyGuide: GameGuide = {
  tagline: 'Istakanı diz, çek, at, bitir. Düz ya da 101, masa senin.',
  steps: [
    'Göstergenin bir üstü okeydir, her taşın yerine geçer. Sahte okey yalnızca okey olan taşın yerini tutar.',
    'Sıran gelince ortadan ya da yanındakinin attığından bir taş alır, bir taş atarsın. Per: aynı renkten sıralı ya da farklı renkten aynı sayılı en az üç taş.',
    'Düz okey: 14 taşı perlere ya da yedi çifte dizip son taşı atan biter. Diğerleri 2 puan kaybeder; okey atarak ya da çiftten bitince 4. Göstergenin eşi elindeyse ilk sıranda göster, herkes 1 kaybeder.',
    '101: 21 taş dağıtılır. Perlerin 101 ederse ya da beş çiftin varsa elini açarsın. Açan masadaki perlere taş işler. Yandan alınan taş hemen kullanılır.',
    '101’de bitiren 101 siler, açamayan 202 yer, açan elinde kalanı yazar. Okey atmak ve işlek taş atmak 101 ceza. Okeyle, çiftten ya da elden bitince hepsi ikiye katlanır. Cezası az olan kazanır.',
    'Taşları dört tarayıcı birlikte karıp kilitler: ıstakanı senden başka kimse göremez, masayı kuran bile.',
  ],
  tags: ['Taş', 'Dört kişi'],
  bestPlayers: [4, 4],
  familiarity: { az: 2, orta: 3, cok: 3 },
  pitch: 'Okeye dördüncü aranıyor!',
};

export function okeyMinutes(settings: OkeySettings): PlayTime {
  if (settings.tur === 'yuzbir') return { min: settings.el * 5, max: settings.el * 10 };
  return settings.puan === 0 ? { min: 4, max: 8 } : { min: settings.puan * 1.5, max: settings.puan * 3 };
}
