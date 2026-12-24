import type { GameGuide, PlayTime } from '../types';
import type { TavlaSettings } from './logic';

export const tavlaGuide: GameGuide = {
  tagline: 'Zar senin, kapı senin: önce toplayan kazanır, mars iki sayı.',
  steps: [
    'Büyük atan başlar ve iki zarı yeniden atar. Her zar bir pulu o kadar hane yürütür; çift gelirse dört kez oynanır.',
    'Rakibin iki ya da daha çok pulunun durduğu hane kapıdır, oraya inilmez. Tek pulu kırabilirsin; kırılan pul baştan girmeden rakip başka pul oynayamaz.',
    'Oynanabilen her zar oynanır. Yalnız biri oynanabiliyorsa büyüğü oynanır, hiçbiri olmuyorsa gele.',
    'Kendi evinde kırdığın pulla aynı hamlede kaçamazsın.',
    'Bütün pulların evine girince toplamaya başlarsın. Rakip hiç toplayamadan bitirirsen mars olur, iki sayı yazar.',
    'Zarı iki tarafın tarayıcısı birlikte belirler: kimse zar tutamaz.',
  ],
  tags: ['Zar ve akıl', 'Karşılıklı'],
  bestPlayers: [2, 2],
  familiarity: { az: 3, orta: 3, cok: 3 },
  pitch: 'Şans zarda, laf masada.',
};

export function tavlaMinutes(settings: TavlaSettings): PlayTime {
  return settings.sure === 45 ? { min: 7, max: 15 } : { min: 8, max: 20 };
}
