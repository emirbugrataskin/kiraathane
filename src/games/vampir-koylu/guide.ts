import { playTime } from '../shared/logic';
import type { GameGuide, PlayTime } from '../types';
import { DAWN_MS, ROLES_MS, VERDICT_MS, type VkSettings } from './logic';

export const VK_GUIDE: GameGuide = {
  tagline: 'Gizli roller, gece ve gündüz: köy vampirleri bulabilecek mi?',
  steps: [
    'Herkes gizli bir rol alır: köylü, vampir ya da özel güçleri olan biri.',
    'Gece vampirler sessizce bir kurban seçer, doktor birini korur, köy de küçük uğraşlarla oyalanır.',
    'Gündüz köy sesli tartışır ve şüphelendiği birini oylayıp asar.',
    'Vampirler bitince köy, köylülerle eşitlenince vampirler kazanır.',
  ],
  tags: ['Gizli rol', 'Sosyal', 'Blöf'],
  bestPlayers: [7, 14],
  familiarity: { az: 1, orta: 2, cok: 3 },
  pitch: 'Birbirinin yüzünü okuyabilen ekiplerde en gergin ve en eğlenceli oyun.',
};

/** A night and a day take one or two players off the table, so bigger villages last more rounds. */
export function vkEstimate(settings: VkSettings, players: number): PlayTime {
  const cycle = settings.secondsNight + DAWN_MS / 1000 + settings.secondsToTalk + settings.secondsToVote + VERDICT_MS / 1000;
  const roles = ROLES_MS / 1000;
  const brisk = Math.max(2, Math.floor(players / 4));
  const slow = Math.max(3, Math.ceil(players / 2));
  return playTime(roles + brisk * cycle * 0.7, roles + slow * cycle);
}
