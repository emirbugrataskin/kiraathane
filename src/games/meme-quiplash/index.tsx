import { defineGame } from '../types';
import type { GameGuide } from '../types';
import { memeEstimate, MEME_GUIDE, SPRINT_CAPS_GUIDE } from './guide';
import {
  MEME_DEFAULTS,
  SPRINT_DEFAULTS,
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
  type MemeStyle,
  type MemeState,
} from './logic';
import { MemePlayerScreen, MemeSettingsForm, MemeStageScreen, MemeSummary } from './screens';

const PHASE_LABEL: Record<MemePublic['phase'], string> = { collect: 'görsel toplama', write: 'yazı yaz', vote: 'oylama', reveal: 'sonuç', done: 'bitti' };

/** Meme Quiplash and Sprint Caps'i share the rules; the sprint style has one caption line and a retro ending. */
function memeGame(id: string, title: string, description: string, style: MemeStyle, guide: GameGuide) {
  return defineGame<MemeState, MemeAction, MemeSettings, MemePublic, MemePrivate>({
    id,
    title,
    description,
    minPlayers: 3,
    maxPlayers: 16,
    defaultSettings: style === 'sprint' ? SPRINT_DEFAULTS : MEME_DEFAULTS,
    guide,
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
    parseSettings: (raw) => parseMemeSettings(raw, style),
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
}

export const memeQuiplashGame = memeGame(
  'meme-quiplash',
  'Meme Quiplash',
  'Her tur bir görsel: herkes üstüne ve altına yazı yazar, sonra en iyi meme oylanır. Kimse kendine oy veremez; birinciler sonunda PNG olarak indirilebilir.',
  'meme',
  MEME_GUIDE,
);

export const sprintCapsGame = memeGame(
  'sprint-caps',
  "Sprint Caps'i",
  'Retro ısınması: herkes aynı komik görsele sprintte yaşadığı bir olayı altyazı olarak yazar. En yaratıcı altyazı oylanır ve retro panosunun açıklaması olur.',
  'sprint',
  SPRINT_CAPS_GUIDE,
);
