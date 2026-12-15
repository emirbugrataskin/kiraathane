import { defineGame } from '../types';
import { memeEstimate, MEME_GUIDE } from './guide';
import {
  MEME_DEFAULTS,
  memeAddPlayer,
  memeInit,
  memePrivate,
  memePublic,
  memeReduce,
  memeSetOnline,
  memeSkip,
  memeTick,
  parseMemeAction,
  parseMemeSettings,
  type MemeAction,
  type MemePrivate,
  type MemePublic,
  type MemeSettings,
  type MemeState,
} from './logic';
import { MemePlayerScreen, MemeSettingsForm, MemeStageScreen, MemeSummary } from './screens';

const PHASE_LABEL: Record<MemePublic['phase'], string> = { collect: 'görsel toplama', write: 'yazı yaz', vote: 'oylama', reveal: 'sonuç', done: 'bitti' };

export const memeQuiplashGame = defineGame<MemeState, MemeAction, MemeSettings, MemePublic, MemePrivate>({
  id: 'meme-quiplash',
  title: 'Meme Quiplash',
  description: 'Her tur bir görsel: herkes üstüne ve altına yazı yazar, sonra en iyi meme oylanır. Kimse kendine oy veremez; birinciler sonunda PNG olarak indirilebilir.',
  minPlayers: 3,
  maxPlayers: 16,
  defaultSettings: MEME_DEFAULTS,
  guide: MEME_GUIDE,
  estimateMinutes: (s) => memeEstimate(s),
  SettingsForm: MemeSettingsForm,
  init: memeInit,
  reduce: memeReduce,
  tick: (state, now, rng) => memeTick(state, { now, rng }),
  publicView: memePublic,
  privateView: memePrivate,
  isFinished: (state) => state.phase === 'done',
  finalScores: (state) => state.scores,
  parseAction: parseMemeAction,
  parseSettings: parseMemeSettings,
  setOnline: memeSetOnline,
  addPlayer: memeAddPlayer,
  skip: memeSkip,
  status: (pub) => ({
    deadline: pub.phase === 'reveal' || pub.phase === 'done' ? null : pub.deadline,
    scores: pub.scores,
    label: pub.phase === 'collect' ? 'Görsel toplama' : `Tur ${pub.round + 1}/${pub.rounds} · ${PHASE_LABEL[pub.phase]}`,
  }),
  PlayerScreen: MemePlayerScreen,
  StageScreen: MemeStageScreen,
  Summary: MemeSummary,
});
