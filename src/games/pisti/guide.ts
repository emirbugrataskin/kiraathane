import type { GameGuide, PlayTime } from '../types';
import type { PistiSettings } from './logic';

export const pistiGuide: GameGuide = {
  tagline: 'Üsttekiyle aynısını at, yeri topla. Tek kâğıdı yakalarsan pişti!',
  steps: [
    'Yere dört kâğıt açılır, üçü kapalı. Herkese dörder kâğıt dağıtılır, bitince yeniden dörder.',
    'Yerdeki en üst kâğıtla aynı sayıyı ya da resmi atan yeri alır. Vale her şeyi alır.',
    'Yerde tek kâğıt varken aynısını atarsan pişti olur: 10 puan. Valeyi valeyle yakalarsan 20.',
    'Sayımda aslar ve valeler birer, karo onlu 3, sinek ikili 2 puan; kâğıdı çok olan 3 puan daha alır.',
    'Alttaki kapalı üç kâğıt alınınca iki tarafa da gösterilir. Sona kalan kâğıtlar son alanındır.',
    'Desteyi iki tarafın tarayıcısı birlikte karıp kilitler: elini senden başka kimse göremez, masayı kuran bile.',
  ],
  tags: ['Kâğıt', 'Karşılıklı'],
  bestPlayers: [2, 2],
  familiarity: { az: 3, orta: 3, cok: 3 },
  pitch: 'Çay soğumadan bir el.',
};

export function pistiMinutes(settings: PistiSettings): PlayTime {
  if (settings.hedef === 0) return { min: 3, max: 6 };
  return settings.hedef === 51 ? { min: 6, max: 15 } : { min: 12, max: 30 };
}
