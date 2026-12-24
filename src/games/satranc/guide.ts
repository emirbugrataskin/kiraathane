import type { GameGuide, PlayTime } from '../types';
import type { SatrancSettings } from './logic';

export const satrancGuide: GameGuide = {
  tagline: 'Bildiğimiz satranç: çayını al, hamleni düşün.',
  steps: [
    'Beyaz başlar; rövanşta renkler değişir. Taşına dokun, gidebileceği kareler görünür.',
    'Şah çekilince şahını kurtarmak zorundasın. Kurtaramazsan mat olursun, oyun biter.',
    'Rok için şahını iki kare yana oyna; kale kendiliğinden gelir. Geçerken alma da vardır.',
    'Son sıraya varan piyon vezir, kale, fil ya da at olur; sen seçersin.',
    'Pat, aynı konumun üçüncü kez gelmesi, taş alınmadan ve piyon oynanmadan geçen elli hamle ya da mat edecek taş kalmaması berabere biter.',
  ],
  tags: ['Saf akıl', 'Karşılıklı'],
  bestPlayers: [2, 2],
  familiarity: { az: 3, orta: 3, cok: 3 },
  pitch: 'Sessiz masa, derin hamle.',
};

export function satrancMinutes(settings: SatrancSettings): PlayTime {
  if (settings.sure === 5) return { min: 4, max: 10 };
  return settings.sure === 10 ? { min: 8, max: 20 } : { min: 10, max: 30 };
}
