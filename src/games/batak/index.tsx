import { defineGame } from '../types';
import { BatakMini } from './board';
import { batakGuide, batakMinutes } from './guide';
import {
  BATAK_DEFAULTS,
  batakInit,
  batakLose,
  batakReduce,
  batakScores,
  batakTick,
  parseBatakAction,
  parseBatakSettings,
  seatOf,
  waitingFor,
  type BatakAction,
  type BatakEnd,
  type BatakPublic,
  type BatakSettings,
  type BatakState,
} from './logic';
import { BatakPlayerScreen, BatakSettingsForm, BatakStageScreen } from './screens';

const ENDINGS: Record<BatakEnd, { stamp: string; text: string }> = {
  puan: { stamp: 'İHALE KRALI!', text: '' },
  berabere: { stamp: 'YENİŞEMEDİ!', text: '' },
  sure: { stamp: 'SÜRE BİTTİ!', text: 'Bir oyuncu oynamadı, oyun o anki puanla bitti.' },
  kalkti: { stamp: 'MASA DAĞILDI!', text: 'Bir oyuncu masadan kalktı, oyun o anki puanla bitti.' },
};

export const batakGame = defineGame<BatakState, BatakAction, BatakSettings, BatakPublic, null>({
  id: 'batak',
  title: 'Batak',
  description: 'İhaleli batak: dört kişi, koz senin, laf senin.',
  minPlayers: 4,
  maxPlayers: 4,
  defaultSettings: BATAK_DEFAULTS,
  SettingsForm: BatakSettingsForm,
  init: batakInit,
  reduce: batakReduce,
  tick: batakTick,
  // Closed cards are locked, not hidden: there is nothing here that needs a private view.
  publicView: (state) => state,
  privateView: () => null,
  isFinished: (state) => state.result !== null,
  finalScores: batakScores,
  leave: (state, id) => batakLose(state, id, 'kalkti'),
  parseAction: parseBatakAction,
  parseSettings: parseBatakSettings,
  status: (pub) => ({ deadline: pub.phase === 'sayim' ? null : pub.deadline, label: `${pub.deste.hand}. el / ${pub.settings.el}` }),
  resultTitle: (pub) => (pub.result && pub.result.winners.length > 1 ? 'berabere' : null),
  masa: {
    seats: 4,
    settingsLabel: (raw) => {
      const { el, sure } = parseBatakSettings(raw);
      return `${el} el${sure === 0 ? '' : `, hamle ${sure} sn`}`;
    },
    board: (pub) => (pub.trick.cards.length > 0 ? pub.trick.cards : (pub.tricks.at(-1)?.cards ?? [])).join('.'),
    Mini: BatakMini,
    turn: (pub) => {
      const seat = waitingFor(pub);
      return seat === null ? null : (pub.players[seat] ?? null);
    },
    line: (pub, id) => {
      const seat = seatOf(pub, id);
      return seat === null ? '' : `${pub.totals[seat] ?? 0} puan`;
    },
    ending: (pub) => {
      if (!pub.result) return null;
      const { stamp, text } = ENDINGS[pub.result.why];
      const totals = [...pub.totals].sort((a, b) => b - a).join(', ');
      return { stamp, text: `${text} Puanlar: ${totals}.`.trim() };
    },
  },
  guide: batakGuide,
  estimateMinutes: batakMinutes,
  PlayerScreen: BatakPlayerScreen,
  StageScreen: BatakStageScreen,
});
