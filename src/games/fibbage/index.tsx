import { defineGame } from '../types';
import { fibbageEstimate, FIBBAGE_GUIDE } from './guide';
import {
  FIBBAGE_DEFAULTS,
  fibbageAddPlayer,
  fibbageInit,
  fibbagePrivate,
  fibbagePublic,
  fibbageReduce,
  fibbageSetOnline,
  fibbageSkip,
  fibbageTick,
  parseFibbageAction,
  parseFibbageSettings,
  type FibbageAction,
  type FibbagePrivate,
  type FibbagePublic,
  type FibbageSettings,
  type FibbageState,
} from './logic';
import { FibbagePlayerScreen, FibbageSettingsForm, FibbageStageScreen } from './screens';

const PHASE_LABEL: Record<FibbagePublic['phase'], string> = { write: 'yalan yaz', vote: 'gerçeği seç', reveal: 'açılış', done: 'bitti' };

export const fibbageGame = defineGame<FibbageState, FibbageAction, FibbageSettings, FibbagePublic, FibbagePrivate>({
  id: 'fibbage',
  title: 'Yalancı',
  description: 'Boşluklu bir ilginç bilgi: herkes boşluğa inandırıcı bir yalan yazar, sonra gerçeği yalanların arasından seçer. Gerçeği bulmak da, birini kandırmak da puan getirir.',
  minPlayers: 2,
  maxPlayers: 16,
  defaultSettings: FIBBAGE_DEFAULTS,
  guide: FIBBAGE_GUIDE,
  estimateMinutes: fibbageEstimate,
  SettingsForm: FibbageSettingsForm,
  init: fibbageInit,
  reduce: fibbageReduce,
  tick: (state, now, rng) => fibbageTick(state, { now, rng }),
  publicView: fibbagePublic,
  privateView: fibbagePrivate,
  isFinished: (state) => state.phase === 'done',
  finalScores: (state) => state.scores,
  parseAction: parseFibbageAction,
  parseSettings: parseFibbageSettings,
  setOnline: fibbageSetOnline,
  addPlayer: (state, player) => fibbageAddPlayer(state, player),
  skip: fibbageSkip,
  status: (pub) => ({
    deadline: pub.phase === 'write' || pub.phase === 'vote' ? pub.deadline : null,
    scores: pub.scores,
    label: `Tur ${pub.round + 1}/${pub.rounds} · ${PHASE_LABEL[pub.phase]}`,
  }),
  PlayerScreen: FibbagePlayerScreen,
  StageScreen: FibbageStageScreen,
});
