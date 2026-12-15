import { defineGame } from '../types';
import type { GameGuide } from '../types';
import { ekipEstimate, EKIP_GUIDE, KIM_SOYLEDI_GUIDE } from './guide';
import {
  EKIP_DEFAULTS,
  QUOTE_DEFAULTS,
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
  type EkipKind,
  type EkipPrivate,
  type EkipPublic,
  type EkipSettings,
  type EkipState,
} from './logic';
import { EkipPlayerScreen, EkipSettingsForm, EkipStageScreen } from './screens';
import { WORDS } from './words';

/** Ekipten Kim? and Kim Söyledi? are one game with two kinds of text: only the words differ. */
function ekipGame(id: string, title: string, description: string, kind: EkipKind, guide: GameGuide) {
  return defineGame<EkipState, EkipAction, EkipSettings, EkipPublic, EkipPrivate>({
    id,
    title,
    description,
    minPlayers: 3,
    maxPlayers: 20,
    defaultSettings: kind === 'quotes' ? QUOTE_DEFAULTS : EKIP_DEFAULTS,
    guide,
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
    parseSettings: (raw) => parseEkipSettings(raw, kind),
    setOnline: ekipSetOnline,
    addPlayer: (state, player) => ekipAddPlayer(state, player),
    skip: ekipSkip,
    status: (pub) => ({
      deadline: pub.phase === 'collect' || pub.phase === 'guess' ? pub.deadline : null,
      scores: pub.scores,
      label: pub.phase === 'collect' ? WORDS[pub.kind].collectLabel : `${WORDS[pub.kind].unit} ${pub.index + 1}/${pub.total}`,
    }),
    PlayerScreen: EkipPlayerScreen,
    StageScreen: EkipStageScreen,
  });
}

export const ekiptenKimGame = ekipGame(
  'ekipten-kim',
  'Ekipten Kim?',
  'Herkes kendisi hakkında az bilinen bilgiler yazar. Bilgiler tek tek gelir, kime ait olduğunu tahmin edersin. Seni bilemeyen herkes sana puan kazandırır.',
  'facts',
  EKIP_GUIDE,
);

export const kimSoylediGame = ekipGame(
  'kim-soyledi',
  'Kim Söyledi?',
  'Retro ısınması: herkes sprint boyunca en çok söylediği cümleyi yazar. Cümleler tek tek gelir, kimin ağzından çıktığını tahmin edersin. Seni bilemeyen herkes sana puan kazandırır.',
  'quotes',
  KIM_SOYLEDI_GUIDE,
);
