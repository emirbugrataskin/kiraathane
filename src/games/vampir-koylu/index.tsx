import { defineGame } from '../types';
import { vkEstimate, VK_GUIDE } from './guide';
import {
  VK_DEFAULTS,
  parseVkAction,
  parseVkSettings,
  vkFinalScores,
  vkPrivate,
  vkPublic,
  vkReduce,
  vkSetOnline,
  vkSkip,
  vkStart,
  vkStop,
  vkTick,
  type VkAction,
  type VkPrivate,
  type VkPublic,
  type VkSettings,
  type VkState,
} from './logic';
import { MAX_PLAYERS, MIN_PLAYERS } from './roles';
import { VkPlayerScreen, VkSettingsForm, VkStageScreen, VkSummary } from './screens';

const STATUS_LABEL: Record<VkPublic['phase'], (round: number) => string> = {
  roles: () => 'Roller dağıtılıyor',
  night: (round) => `${round}. gece`,
  dawn: (round) => `${round}. sabah`,
  day: (round) => `${round}. gün · tartışma`,
  vote: (round) => `${round}. gün · oylama`,
  verdict: (round) => `${round}. gün · karar`,
  hunter: () => 'Avcının son kurşunu',
  done: () => 'Oyun bitti',
};

export const vampirKoyluGame = defineGame<VkState, VkAction, VkSettings, VkPublic, VkPrivate>({
  id: 'vampir-koylu',
  title: 'Vampir Köylü',
  description:
    'Gizli roller, gece ve gündüz. Gece vampirler bir kurban seçer; gündüz köy tartışır ve birini asar. Masa büyüdükçe Avcı, Sarımsakçı, Soytarı gibi yeni roller katılır. Tartışma sesli yapılır.',
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,
  defaultSettings: VK_DEFAULTS,
  guide: VK_GUIDE,
  estimateMinutes: vkEstimate,
  SettingsForm: VkSettingsForm,
  init: (ctx) =>
    vkStart(
      ctx.players.map((p) => p.id),
      ctx.settings,
      ctx,
    ),
  reduce: vkReduce,
  tick: (state, now, rng) => vkTick(state, { now, rng }),
  publicView: vkPublic,
  privateView: vkPrivate,
  isFinished: (state) => state.phase === 'done',
  finalScores: vkFinalScores,
  parseAction: parseVkAction,
  parseSettings: parseVkSettings,
  setOnline: vkSetOnline,
  skip: vkSkip,
  stop: vkStop,
  status: (pub) => ({
    deadline: pub.phase === 'roles' || pub.phase === 'night' || pub.phase === 'day' || pub.phase === 'vote' || (pub.phase === 'hunter' && !pub.hunter?.fired) ? pub.deadline : null,
    label: STATUS_LABEL[pub.phase](pub.round),
  }),
  resultTitle: (pub) => (pub.over?.winner === 'koy' ? 'köy kazandı' : pub.over?.winner === 'vampir' ? 'vampirler kazandı' : pub.over ? 'yarıda kesildi' : null),
  PlayerScreen: VkPlayerScreen,
  StageScreen: VkStageScreen,
  Summary: VkSummary,
});
