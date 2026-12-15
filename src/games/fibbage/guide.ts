import { playTime } from '../shared/logic';
import type { GameGuide, PlayTime } from '../types';
import { FINAL_STEP_MS, STEP_MS, type FibbageSettings } from './logic';

export const FIBBAGE_GUIDE: GameGuide = {
  tagline: 'İnandırıcı bir yalan yaz, gerçeği yalanların arasından seç.',
  steps: [
    'Boşluklu, az bilinen ama gerçek bir bilgi gelir.',
    'Boşluğa öyle bir yalan yaz ki diğerleri onu gerçek sansın.',
    'Bütün yalanlar ve gerçek karışık listelenir; gerçeği bul.',
    'Gerçeği bulmak da, yalanınla birini kandırmak da puan getirir.',
  ],
  tags: ['Blöf', 'Yaratıcı', 'Bilgi'],
  bestPlayers: [4, 10],
  familiarity: { az: 2, orta: 3, cok: 3 },
  pitch: 'Birbirinin yalan söyleme tarzını bilen ekiplerde kahkaha garantili.',
};

/** Each answer on the board is turned over one at a time, so more players means a longer reveal. */
export function fibbageEstimate(settings: FibbageSettings, players: number): PlayTime {
  const reveal = (Math.min(Math.max(players, 2), 10) * STEP_MS + FINAL_STEP_MS) / 1000;
  return playTime(
    settings.rounds * ((settings.secondsToWrite + settings.secondsToVote) * 0.5 + reveal),
    settings.rounds * (settings.secondsToWrite + settings.secondsToVote + reveal),
  );
}
