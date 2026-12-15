import { defineGame } from '../types';
import { isimEstimate, ISIM_GUIDE } from './guide';
import {
  ISIM_DEFAULTS,
  isimAddPlayer,
  isimInit,
  isimPrivate,
  isimPublic,
  isimReduce,
  isimSetOnline,
  isimSkip,
  isimTick,
  parseIsimAction,
  parseIsimSettings,
  type IsimAction,
  type IsimPrivate,
  type IsimPublic,
  type IsimSettings,
  type IsimState,
} from './logic';
import { IsimPlayerScreen, IsimSettingsForm, IsimStageScreen, IsimSummary } from './screens';

const PHASE_LABEL: Record<IsimPublic['phase'], string> = {
  draw: 'harf çekiliyor',
  write: 'yazıyoruz',
  judge: 'masa oyluyor',
  reveal: 'cevaplar',
  done: 'bitti',
};

export const isimSehirGame = defineGame<IsimState, IsimAction, IsimSettings, IsimPublic, IsimPrivate>({
  id: 'isim-sehir',
  title: 'İsim Şehir',
  description: 'Harf çıkar, herkes İsim, Şehir, Hayvan, Bitki ve Ünlü yazar. İlk bitiren "DUR!" der; listede olmayan cevapları masa oylar.',
  minPlayers: 1,
  maxPlayers: 20,
  defaultSettings: ISIM_DEFAULTS,
  guide: ISIM_GUIDE,
  estimateMinutes: (s) => isimEstimate(s),
  SettingsForm: IsimSettingsForm,
  init: isimInit,
  reduce: isimReduce,
  tick: (state, now) => isimTick(state, now),
  publicView: isimPublic,
  privateView: isimPrivate,
  isFinished: (state) => state.phase === 'done',
  finalScores: (state) => state.scores,
  parseAction: parseIsimAction,
  parseSettings: parseIsimSettings,
  setOnline: isimSetOnline,
  addPlayer: (state, player) => isimAddPlayer(state, player),
  skip: isimSkip,
  status: (pub) => ({
    deadline: pub.phase === 'write' || pub.phase === 'judge' ? pub.deadline : null,
    scores: pub.scores,
    // The letter stays a surprise until the tile has landed.
    label: pub.phase === 'draw' ? `Tur ${pub.round + 1}/${pub.rounds} · ${PHASE_LABEL.draw}` : `Tur ${pub.round + 1}/${pub.rounds} · ${pub.letter} · ${PHASE_LABEL[pub.phase]}`,
  }),
  PlayerScreen: IsimPlayerScreen,
  StageScreen: IsimStageScreen,
  Summary: IsimSummary,
});
