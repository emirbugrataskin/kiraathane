import { defineGame } from '../types';
import { TavlaMini } from './board';
import { tavlaGuide, tavlaMinutes } from './guide';
import {
  boardText,
  parseTavlaAction,
  parseTavlaSettings,
  playerOf,
  sideOfPlayer,
  TAVLA_DEFAULTS,
  tavlaInit,
  tavlaLose,
  tavlaReduce,
  tavlaScores,
  tavlaTick,
  waitingFor,
  type TavlaAction,
  type TavlaEnd,
  type TavlaPublic,
  type TavlaSettings,
  type TavlaState,
} from './logic';
import { TavlaPlayerScreen, TavlaSettingsForm, TavlaStageScreen } from './screens';

const ENDINGS: Record<TavlaEnd, { stamp: string; text: string }> = {
  topladi: { stamp: 'TOPLADI!', text: 'Bütün pullar toplandı.' },
  pes: { stamp: 'PES!', text: 'Rakip oyunu bıraktı.' },
  sure: { stamp: 'SÜRE BİTTİ!', text: 'Rakibin süresi doldu.' },
  kalkti: { stamp: 'MASA SENİN!', text: 'Rakip masadan kalktı.' },
  uzadi: { stamp: 'YENİŞEMEDİ!', text: 'Zarlar bitti, oyun bitmedi.' },
};

export const tavlaGame = defineGame<TavlaState, TavlaAction, TavlaSettings, TavlaPublic, null>({
  id: 'tavla',
  title: 'Tavla',
  description: 'Şeş beş, düşeş, mars: çay pullarıyla tavla.',
  minPlayers: 2,
  maxPlayers: 2,
  defaultSettings: TAVLA_DEFAULTS,
  SettingsForm: TavlaSettingsForm,
  init: tavlaInit,
  reduce: tavlaReduce,
  tick: tavlaTick,
  publicView: (state) => state,
  privateView: () => null,
  isFinished: (state) => state.result !== null,
  finalScores: tavlaScores,
  leave: (state, id) => tavlaLose(state, id, 'kalkti'),
  parseAction: parseTavlaAction,
  parseSettings: parseTavlaSettings,
  status: (pub) => ({ deadline: pub.deadline, label: `${Math.max(1, pub.n - 1)}. zar` }),
  resultTitle: (pub) => (pub.result?.winner === null ? 'berabere' : null),
  masa: {
    seats: 2,
    settingsLabel: (raw) => {
      const { sure } = parseTavlaSettings(raw);
      return sure === 0 ? 'Süresiz' : `Hamle ${sure} sn`;
    },
    board: (pub) => boardText(pub.pos),
    Mini: TavlaMini,
    turn: (pub) => {
      const side = waitingFor(pub);
      return side ? playerOf(pub, side) : null;
    },
    line: (pub, id, me) => {
      const side = sideOfPlayer(pub, id);
      if (!side) return '';
      // No pip count here: knowing who is ahead takes the fun out of the race.
      if (pub.result || waitingFor(pub) !== side) return side === 'm' ? 'Açık pullar' : 'Koyu pullar';
      if (id !== me) return pub.phase === 'oyna' ? 'Düşünüyor' : 'Zar atıyor';
      return pub.phase === 'oyna' && pub.roll ? `Sıra sende: ${pub.roll.zar.join(' ve ')}` : 'Zar sende';
    },
    ending: (pub) => {
      if (!pub.result) return null;
      const { stamp, text } = ENDINGS[pub.result.why];
      return pub.result.mars ? { stamp: 'MARS!', text: `${text} Rakip hiç pul toplayamadı: iki sayı.` } : { stamp, text };
    },
  },
  guide: tavlaGuide,
  estimateMinutes: tavlaMinutes,
  PlayerScreen: TavlaPlayerScreen,
  StageScreen: TavlaStageScreen,
});
