import { useEffect, useRef } from 'react';
import { playKnell, playSah, playTas, playYe } from '../../app/sound';
import { ChoiceField } from '../../ui/ChoiceField';
import { PesBeraberlik } from '../shared/PesBeraberlik';
import type { PlayerScreenProps, StageScreenProps } from '../types';
import { SatrancBoard } from './board';
import { sideOfPlayer, SURELER, type SatrancAction, type SatrancPublic, type SatrancSettings } from './logic';

export function SatrancSettingsForm({ value, onChange }: { value: SatrancSettings; onChange(v: SatrancSettings): void }) {
  return (
    <ChoiceField
      label="Satranç saati"
      value={value.sure}
      options={SURELER.map((s) => ({ value: s, label: s === 0 ? 'Saatsiz' : `${s} dk` }))}
      hint={value.sure === 0 ? 'Herkes istediği kadar düşünür.' : `Oyun boyunca kişi başı ${value.sure} dakika; süresi biten kaybeder.`}
      onChange={(sure) => onChange({ sure })}
    />
  );
}

export function SatrancPlayerScreen({ pub, me, players, dispatch }: PlayerScreenProps<SatrancAction, SatrancPublic, null>) {
  const side = sideOfPlayer(pub, me);
  const rival = players.find((p) => p.id !== me && pub.players.includes(p.id))?.name ?? 'Rakibin';
  const heard = useRef(pub.moves);
  const sound = pub.result?.why === 'mat' ? 'mat' : pub.check ? 'sah' : pub.last?.took ? 'ye' : 'tas';
  useEffect(() => {
    if (pub.moves > heard.current) {
      if (sound === 'mat') playKnell();
      else if (sound === 'sah') playSah();
      else if (sound === 'ye') playYe(1);
      else playTas();
    }
    heard.current = pub.moves;
  }, [pub.moves, sound]);
  return (
    <div className="flex flex-col gap-3">
      <SatrancBoard pub={pub} mySide={side} onMove={(from, to, terfi) => dispatch({ t: 'oyna', from, to, ...(terfi ? { terfi } : {}) })} />
      {side && !pub.result ? (
        <PesBeraberlik offer={pub.offer} me={me} rival={rival} onPes={() => dispatch({ t: 'pes' })} onDraw={(kabul) => dispatch({ t: 'beraberlik', kabul })} />
      ) : null}
    </div>
  );
}

export function SatrancStageScreen({ pub }: StageScreenProps<SatrancPublic>) {
  return <SatrancBoard pub={pub} mySide={null} />;
}
