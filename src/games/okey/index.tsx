import { defineGame } from '../types';
import { OkeyMini } from './board';
import { okeyGuide, okeyMinutes } from './guide';
import {
  OKEY_DEFAULTS,
  okeyInit,
  okeyLose,
  okeyReduce,
  okeyScores,
  okeyTick,
  parseOkeyAction,
  parseOkeySettings,
  seatOf,
  waitingFor,
  type OkeyAction,
  type OkeyEnd,
  type OkeyPublic,
  type OkeySettings,
  type OkeyState,
} from './logic';
import { OkeyPlayerScreen, OkeySettingsForm, OkeyStageScreen } from './screens';

const ENDINGS: Record<OkeyEnd, { stamp: string; text: string }> = {
  puan: { stamp: 'OKEY!', text: '' },
  berabere: { stamp: 'YENİŞEMEDİ!', text: '' },
  sure: { stamp: 'SÜRE BİTTİ!', text: 'Bir oyuncu oynamadı, oyun o anki puanla bitti.' },
  kalkti: { stamp: 'MASA DAĞILDI!', text: 'Bir oyuncu masadan kalktı, oyun o anki puanla bitti.' },
};

export const okeyGame = defineGame<OkeyState, OkeyAction, OkeySettings, OkeyPublic, null>({
  id: 'okey',
  title: 'Okey',
  description: 'Düz ya da 101. Istakanı diz, okeyi kaçırma.',
  minPlayers: 4,
  maxPlayers: 4,
  defaultSettings: OKEY_DEFAULTS,
  SettingsForm: OkeySettingsForm,
  init: okeyInit,
  reduce: okeyReduce,
  tick: okeyTick,
  // Closed tiles are locked, not hidden: there is nothing here that needs a private view.
  publicView: (state) => state,
  privateView: () => null,
  isFinished: (state) => state.result !== null,
  finalScores: okeyScores,
  leave: (state, id) => okeyLose(state, id, 'kalkti'),
  parseAction: parseOkeyAction,
  parseSettings: parseOkeySettings,
  status: (pub) => ({ deadline: pub.phase === 'sayim' ? null : pub.deadline, label: pub.settings.tur === 'yuzbir' ? `101, ${pub.deste.hand}. el / ${pub.settings.el}` : `${pub.deste.hand}. el` }),
  resultTitle: (pub) => (pub.result && pub.result.winners.length > 1 ? 'berabere' : null),
  masa: {
    seats: 4,
    settingsLabel: (raw) => {
      const { tur, puan, el, sure } = parseOkeySettings(raw);
      const kind = tur === 'yuzbir' ? `101, ${el} el` : puan === 0 ? 'Düz, tek el' : `Düz, ${puan} puandan`;
      return `${kind}${sure === 0 ? '' : `, hamle ${sure} sn`}`;
    },
    board: (pub) => {
      const top = pub.olay?.tas ?? null;
      return [pub.gosterge, top].filter((x) => x !== null).join('.');
    },
    Mini: OkeyMini,
    turn: (pub) => {
      // A lock that is still on its way does not make it somebody else's turn.
      const seat = pub.phase === 'oyna' && !pub.result ? pub.turn : waitingFor(pub);
      return seat === null ? null : (pub.players[seat] ?? null);
    },
    line: (pub, id) => {
      const seat = seatOf(pub, id);
      if (seat === null) return '';
      const how = pub.phase === 'oyna' ? pub.acan[seat] : null;
      return `${pub.totals[seat] ?? 0} puan${how === 'cift' ? ', çift açtı' : how ? ', açtı' : ''}`;
    },
    ending: (pub) => {
      if (!pub.result) return null;
      const { stamp, text } = ENDINGS[pub.result.why];
      const totals = [...pub.totals].sort((a, b) => (pub.settings.tur === 'yuzbir' ? a - b : b - a)).join(', ');
      return { stamp, text: `${text} Puanlar: ${totals}.`.trim() };
    },
  },
  guide: okeyGuide,
  estimateMinutes: okeyMinutes,
  PlayerScreen: OkeyPlayerScreen,
  StageScreen: OkeyStageScreen,
});
