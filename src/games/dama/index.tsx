import { defineGame } from '../types';
import { DamaMini } from './board';
import { damaGuide, damaMinutes } from './guide';
import {
  countOf,
  DAMA_DEFAULTS,
  damaInit,
  damaLose,
  damaPublic,
  damaReduce,
  damaScores,
  damaTick,
  legalMoves,
  parseDamaAction,
  parseDamaSettings,
  playerOf,
  sideOfPlayer,
  type DamaAction,
  type DamaEnd,
  type DamaPublic,
  type DamaSettings,
  type DamaState,
} from './logic';
import { DamaPlayerScreen, DamaSettingsForm, DamaStageScreen } from './screens';

const ENDINGS: Record<DamaEnd, { stamp: string; text: string }> = {
  tas: { stamp: 'SİLDİ SÜPÜRDÜ!', text: 'Tahtada rakip taş kalmadı.' },
  kilit: { stamp: 'KİLİT!', text: 'Rakibin oynayacak hamlesi kalmadı.' },
  pes: { stamp: 'PES!', text: 'Rakip oyunu bıraktı.' },
  sure: { stamp: 'SÜRE BİTTİ!', text: 'Rakibin hamle süresi doldu.' },
  kalkti: { stamp: 'MASA SENİN!', text: 'Rakip masadan kalktı.' },
  anlasma: { stamp: 'DOSTÇA!', text: 'İki taraf beraberliğe razı oldu.' },
  tekrar: { stamp: 'YENİŞEMEDİ!', text: 'Oyun aynı yerde dönüp durdu.' },
  yalniz: { stamp: 'YENİŞEMEDİ!', text: 'Tahtada birer dama kaldı.' },
};

const settingsLabel = (raw: unknown) => {
  const { sure } = parseDamaSettings(raw);
  return sure === 0 ? 'Süresiz' : `Hamle ${sure} sn`;
};

export const damaGame = defineGame<DamaState, DamaAction, DamaSettings, DamaPublic, null>({
  id: 'dama',
  title: 'Dama',
  description: 'Türk daması: kesme şekerler lokumlara karşı.',
  minPlayers: 2,
  maxPlayers: 2,
  defaultSettings: DAMA_DEFAULTS,
  SettingsForm: DamaSettingsForm,
  init: damaInit,
  reduce: damaReduce,
  tick: damaTick,
  publicView: damaPublic,
  privateView: () => null,
  isFinished: (state) => state.result !== null,
  finalScores: damaScores,
  leave: (state, id) => damaLose(state, id, 'kalkti'),
  parseAction: parseDamaAction,
  parseSettings: parseDamaSettings,
  status: (pub) => ({ deadline: pub.deadline, label: `${Math.floor(pub.moves / 2) + 1}. hamle` }),
  resultTitle: (pub) => (pub.result?.winner === null ? 'berabere' : null),
  masa: {
    seats: 2,
    settingsLabel,
    board: (pub) => pub.board,
    Mini: DamaMini,
    turn: (pub) => (pub.result ? null : playerOf(pub, pub.turn)),
    line: (pub, id, me) => {
      const side = sideOfPlayer(pub, id);
      if (!side) return '';
      const n = countOf(pub.board, side);
      const left = `${n} ${side === 'm' ? 'şeker' : 'lokum'}`;
      if (pub.result || pub.turn !== side) return left;
      if (id !== me) return `${left}, düşünüyor`;
      return (legalMoves(pub.board, side)[0]?.caps.length ?? 0) > 0 ? `${left}, sıra sende: yemek zorunlu` : `${left}, sıra sende`;
    },
    ending: (pub) => (pub.result ? ENDINGS[pub.result.why] : null),
  },
  guide: damaGuide,
  estimateMinutes: damaMinutes,
  PlayerScreen: DamaPlayerScreen,
  StageScreen: DamaStageScreen,
});
