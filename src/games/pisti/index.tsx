import { defineGame } from '../types';
import { PistiMini } from './board';
import { pistiGuide, pistiMinutes } from './guide';
import {
  parsePistiAction,
  parsePistiSettings,
  PISTI_DEFAULTS,
  pistiInit,
  pistiLose,
  pistiReduce,
  pistiScores,
  pistiTick,
  seatOf,
  waitingFor,
  type PistiAction,
  type PistiEnd,
  type PistiPublic,
  type PistiSettings,
  type PistiState,
} from './logic';
import { PistiPlayerScreen, PistiSettingsForm, PistiStageScreen } from './screens';

const ENDINGS: Record<PistiEnd, { stamp: string; text: string }> = {
  puan: { stamp: 'ELİ TOPLADI!', text: '' },
  berabere: { stamp: 'YENİŞEMEDİ!', text: '' },
  pes: { stamp: 'PES!', text: 'Rakip oyunu bıraktı.' },
  sure: { stamp: 'SÜRE BİTTİ!', text: 'Rakibin süresi doldu.' },
  kalkti: { stamp: 'MASA SENİN!', text: 'Rakip masadan kalktı.' },
};

export const pistiGame = defineGame<PistiState, PistiAction, PistiSettings, PistiPublic, null>({
  id: 'pisti',
  title: 'Pişti',
  description: 'Yeri topla, tek kâğıdı yakala: pişti!',
  minPlayers: 2,
  maxPlayers: 2,
  defaultSettings: PISTI_DEFAULTS,
  SettingsForm: PistiSettingsForm,
  init: pistiInit,
  reduce: pistiReduce,
  tick: pistiTick,
  // Closed cards are locked, not hidden: there is nothing here that needs a private view.
  publicView: (state) => state,
  privateView: () => null,
  isFinished: (state) => state.result !== null,
  finalScores: pistiScores,
  leave: (state, id) => pistiLose(state, id, 'kalkti'),
  parseAction: parsePistiAction,
  parseSettings: parsePistiSettings,
  status: (pub) => ({ deadline: pub.phase === 'sayim' ? null : pub.deadline, label: `${pub.deste.hand}. el` }),
  resultTitle: (pub) => (pub.result?.winner === null ? 'berabere' : null),
  masa: {
    seats: 2,
    settingsLabel: (raw) => {
      const { hedef, sure } = parsePistiSettings(raw);
      return `${hedef === 0 ? 'Tek el' : `${hedef} sayıya`}${sure === 0 ? '' : `, hamle ${sure} sn`}`;
    },
    board: (pub) => String(pub.pile.at(-1) ?? ''),
    Mini: PistiMini,
    turn: (pub) => {
      const seat = waitingFor(pub);
      return seat === null ? null : pub.players[seat];
    },
    line: (pub, id, me) => {
      const seat = seatOf(pub, id);
      if (seat === null) return '';
      const points = `${pub.totals[seat]} puan`;
      if (pub.result || pub.phase !== 'oyna' || pub.turn !== seat) return points;
      return `${points}, ${id === me ? 'sıra sende' : 'düşünüyor'}`;
    },
    ending: (pub) => {
      if (!pub.result) return null;
      const { stamp, text } = ENDINGS[pub.result.why];
      if (text !== '') return { stamp, text };
      return { stamp, text: `Sayım: ${Math.max(...pub.totals)}–${Math.min(...pub.totals)}.` };
    },
  },
  guide: pistiGuide,
  estimateMinutes: pistiMinutes,
  PlayerScreen: PistiPlayerScreen,
  StageScreen: PistiStageScreen,
});
