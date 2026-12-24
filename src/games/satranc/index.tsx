import { defineGame } from '../types';
import { SatrancMini } from './board';
import { satrancGuide, satrancMinutes } from './guide';
import {
  lead,
  parseSatrancAction,
  parseSatrancSettings,
  playerOf,
  SATRANC_DEFAULTS,
  satrancInit,
  satrancLose,
  satrancPublic,
  satrancReduce,
  satrancScores,
  satrancTick,
  sideOfPlayer,
  type SatrancAction,
  type SatrancEnd,
  type SatrancPublic,
  type SatrancSettings,
  type SatrancState,
} from './logic';
import { SatrancPlayerScreen, SatrancSettingsForm, SatrancStageScreen } from './screens';

const ENDINGS: Record<SatrancEnd, { stamp: string; text: string }> = {
  mat: { stamp: 'ŞAH MAT!', text: 'Kaybedenin şahı kaçacak kare bulamadı.' },
  pes: { stamp: 'PES!', text: 'Rakip oyunu bıraktı.' },
  sure: { stamp: 'SÜRE BİTTİ!', text: 'Rakibin saati doldu.' },
  kalkti: { stamp: 'MASA SENİN!', text: 'Rakip masadan kalktı.' },
  pat: { stamp: 'PAT!', text: 'Şah çekilmedi ama oynayacak hamle de yok.' },
  yetersiz: { stamp: 'YENİŞEMEDİ!', text: 'Tahtada mat edecek taş kalmadı.' },
  tekrar: { stamp: 'YENİŞEMEDİ!', text: 'Aynı konum üçüncü kez geldi.' },
  elli: { stamp: 'YENİŞEMEDİ!', text: 'Elli hamledir ne taş alındı ne piyon oynandı.' },
  anlasma: { stamp: 'DOSTÇA!', text: 'İki taraf beraberliğe razı oldu.' },
};

export const satrancGame = defineGame<SatrancState, SatrancAction, SatrancSettings, SatrancPublic, null>({
  id: 'satranc',
  title: 'Satranç',
  description: 'Çayını al, hamleni düşün: bildiğimiz satranç.',
  minPlayers: 2,
  maxPlayers: 2,
  defaultSettings: SATRANC_DEFAULTS,
  SettingsForm: SatrancSettingsForm,
  init: satrancInit,
  reduce: satrancReduce,
  tick: satrancTick,
  publicView: satrancPublic,
  privateView: () => null,
  isFinished: (state) => state.result !== null,
  finalScores: satrancScores,
  leave: (state, id) => satrancLose(state, id, 'kalkti'),
  parseAction: parseSatrancAction,
  parseSettings: parseSatrancSettings,
  status: (pub) => ({ deadline: pub.deadline, label: `${Math.floor(pub.moves / 2) + 1}. hamle` }),
  resultTitle: (pub) => (pub.result?.winner === null ? 'berabere' : null),
  masa: {
    seats: 2,
    settingsLabel: (raw) => {
      const { sure } = parseSatrancSettings(raw);
      return sure === 0 ? 'Saatsiz' : `Kişi başı ${sure} dk`;
    },
    board: (pub) => pub.fen.split(' ')[0] ?? '',
    Mini: SatrancMini,
    turn: (pub) => (pub.result ? null : playerOf(pub, pub.turn)),
    left: (pub, id) => {
      const side = sideOfPlayer(pub, id);
      return pub.left && side ? pub.left[side === 'w' ? 0 : 1] : null;
    },
    line: (pub, id, me) => {
      const side = sideOfPlayer(pub, id);
      if (!side) return '';
      const up = lead(pub.fen, side);
      const who = `${side === 'w' ? 'Beyaz' : 'Siyah'}${up > 0 ? `, ${up} puan önde` : ''}`;
      if (pub.result || pub.turn !== side) return who;
      if (id !== me) return `${who}, düşünüyor`;
      return pub.check ? `${who}, şah çekildi!` : `${who}, sıra sende`;
    },
    ending: (pub) => (pub.result ? ENDINGS[pub.result.why] : null),
  },
  guide: satrancGuide,
  estimateMinutes: satrancMinutes,
  PlayerScreen: SatrancPlayerScreen,
  StageScreen: SatrancStageScreen,
});
