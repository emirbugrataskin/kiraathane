import { defineGame } from '../types';
import { TombalaMini } from './board';
import { tombalaGuide, tombalaMinutes } from './guide';
import { kartOf } from './deste';
import {
  asamaOf,
  EN_COK_KISI,
  kalan,
  oynar,
  oyuncuOf,
  parseTombalaAction,
  parseTombalaSettings,
  TOMBALA_DEFAULTS,
  tombalaAddPlayer,
  tombalaInit,
  tombalaLeave,
  tombalaPrivate,
  tombalaPublic,
  tombalaReduce,
  tombalaScores,
  tombalaStop,
  tombalaTick,
  type TombalaAction,
  type TombalaPrivate,
  type TombalaPublic,
  type TombalaSettings,
  type TombalaState,
} from './logic';
import { TombalaPlayerScreen, TombalaSettingsForm, TombalaStageScreen } from './screens';

const ASAMA = ['çinkoya', 'ikinci çinkoya', 'tombalaya'];

/** Closest to the next prize first, then those who sit this one out. */
function yakin(pub: TombalaPublic): string[] {
  const asama = asamaOf(pub);
  const uzak = (id: string) => {
    const o = oyuncuOf(pub, id);
    return !o || o.kartlar.length === 0 ? 100 : pub.phase === 'sec' || o.isaretler.length === 0 ? 50 : kalan(o, asama);
  };
  return pub.oyuncular.map((o) => o.id).sort((a, b) => uzak(a) - uzak(b));
}

export const tombalaGame = defineGame<TombalaState, TombalaAction, TombalaSettings, TombalaPublic, TombalaPrivate>({
  id: 'tombala',
  title: 'Tombala',
  description: 'Kartını al, taşı dinle, kâğıdı koy: çinko, ikinci çinko, tombala!',
  minPlayers: 2,
  maxPlayers: EN_COK_KISI,
  defaultSettings: TOMBALA_DEFAULTS,
  SettingsForm: TombalaSettingsForm,
  init: tombalaInit,
  reduce: tombalaReduce,
  tick: tombalaTick,
  publicView: tombalaPublic,
  privateView: tombalaPrivate,
  isFinished: (state) => state.phase === 'bitti',
  finalScores: tombalaScores,
  addPlayer: tombalaAddPlayer,
  leave: tombalaLeave,
  stop: tombalaStop,
  keepsSeat: oynar,
  hareketler: (state) => state.hareketler,
  parseAction: parseTombalaAction,
  parseSettings: parseTombalaSettings,
  status: (pub) => (pub.cekilen > 0 ? { label: `${pub.cekilen}. taş` } : {}),
  masa: {
    seats: EN_COK_KISI,
    acik: true,
    settingsLabel: (raw) => `${parseTombalaSettings(raw).hiz} sn'de bir taş`,
    board: (pub) => String(pub.taslar[0] ?? ''),
    Mini: TombalaMini,
    turn: () => null,
    yakin,
    kapida: (pub) => pub.phase === 'sec',
    oynuyor: oynar,
    sicak: (pub, id) => {
      const o = oyuncuOf(pub, id);
      return pub.phase === 'cek' && asamaOf(pub) < 3 && !!o && o.kartlar.length > 0 && kalan(o, asamaOf(pub)) === 1;
    },
    sorulacak: (pub, id) =>
      pub.phase !== 'cek'
        ? []
        : [...new Set((oyuncuOf(pub, id)?.kartlar ?? []).flatMap((no, i) => kartOf(no)?.sayilar.filter((_, bit) => ((oyuncuOf(pub, id)?.isaretler[i] ?? 0) & (1 << bit)) === 0) ?? []))].sort((a, b) => a - b),
    line: (pub, id, me) => {
      const o = oyuncuOf(pub, id);
      if (!o) return '';
      const kart = o.kartlar.length;
      if (pub.phase === 'sec') return o.muhur !== null ? `${kart} kart` : 'seçiyor';
      if (kart === 0) return 'sonraki elde';
      const asama = Math.min(asamaOf(pub), 2);
      if (pub.phase !== 'cek') return `${kart} kart`;
      return id === me ? `${kart} kart, ${ASAMA[asama] ?? ''} ${kalan(o, asama)} kaldı` : `${kalan(o, asama)} kaldı`;
    },
    ending: () => null,
  },
  guide: tombalaGuide,
  estimateMinutes: tombalaMinutes,
  PlayerScreen: TombalaPlayerScreen,
  StageScreen: TombalaStageScreen,
});
