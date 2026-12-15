import { defineGame } from '../types';
import { ekipEstimate, EKIP_GUIDE } from './guide';
import {
  EKIP_DEFAULTS,
  ekipAddPlayer,
  ekipPrivate,
  ekipPublic,
  ekipReduce,
  ekipSetOnline,
  ekipSkip,
  ekipStart,
  ekipTick,
  parseEkipAction,
  parseEkipSettings,
  type EkipAction,
  type EkipPrivate,
  type EkipPublic,
  type EkipSettings,
  type EkipState,
} from './logic';
import { EkipPlayerScreen, EkipSettingsForm, EkipStageScreen } from './screens';

export const ekiptenKimGame = defineGame<EkipState, EkipAction, EkipSettings, EkipPublic, EkipPrivate>({
  id: 'ekipten-kim',
  title: 'Ekipten Kim?',
  description: 'Herkes kendisi hakkında az bilinen bilgiler yazar. Bilgiler tek tek gelir, kime ait olduğunu tahmin edersin. Seni bilemeyen herkes sana puan kazandırır.',
  minPlayers: 3,
  maxPlayers: 20,
  defaultSettings: EKIP_DEFAULTS,
  guide: EKIP_GUIDE,
  estimateMinutes: ekipEstimate,
  SettingsForm: EkipSettingsForm,
  init: (ctx) =>
    ekipStart(
      ctx.players.map((p) => p.id),
      ctx.settings,
      ctx,
    ),
  reduce: ekipReduce,
  tick: (state, now, rng) => ekipTick(state, { now, rng }),
  publicView: ekipPublic,
  privateView: ekipPrivate,
  isFinished: (state) => state.phase === 'done',
  finalScores: (state) => state.scores,
  parseAction: parseEkipAction,
  parseSettings: parseEkipSettings,
  setOnline: ekipSetOnline,
  addPlayer: (state, player) => ekipAddPlayer(state, player),
  skip: ekipSkip,
  status: (pub) => ({
    deadline: pub.phase === 'collect' || pub.phase === 'guess' ? pub.deadline : null,
    scores: pub.scores,
    label: pub.phase === 'collect' ? 'Bilgi toplama' : `Bilgi ${pub.index + 1}/${pub.total}`,
  }),
  PlayerScreen: EkipPlayerScreen,
  StageScreen: EkipStageScreen,
});
