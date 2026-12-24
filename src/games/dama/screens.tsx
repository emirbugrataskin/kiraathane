import { useEffect, useRef } from 'react';
import { playTas, playYe } from '../../app/sound';
import { ChoiceField } from '../../ui/ChoiceField';
import { PesBeraberlik } from '../shared/PesBeraberlik';
import type { PlayerScreenProps, StageScreenProps } from '../types';
import { DamaBoard } from './board';
import { sideOfPlayer, SURELER, type DamaAction, type DamaPublic, type DamaSettings } from './logic';

export function DamaSettingsForm({ value, onChange }: { value: DamaSettings; onChange(v: DamaSettings): void }) {
  return (
    <ChoiceField
      label="Hamle süresi"
      value={value.sure}
      options={SURELER.map((s) => ({ value: s, label: s === 0 ? 'Acele yok' : `${s} sn` }))}
      hint={value.sure === 0 ? 'Herkes istediği kadar düşünür.' : 'Süresi biten oyunu kaybeder.'}
      onChange={(sure) => onChange({ sure })}
    />
  );
}

export function DamaPlayerScreen({ pub, me, players, dispatch }: PlayerScreenProps<DamaAction, DamaPublic, null>) {
  const side = sideOfPlayer(pub, me);
  const rival = players.find((p) => p.id !== me && pub.players.includes(p.id))?.name ?? 'Rakibin';
  const heard = useRef(pub.moves);
  const taken = pub.last?.caps.length ?? 0;
  useEffect(() => {
    if (pub.moves > heard.current) {
      if (taken > 0) playYe(taken);
      else playTas();
    }
    heard.current = pub.moves;
  }, [pub.moves, taken]);
  return (
    <div className="flex flex-col gap-3">
      <DamaBoard pub={pub} mySide={side} onMove={(path) => dispatch({ t: 'oyna', path })} />
      {side && !pub.result ? (
        <PesBeraberlik offer={pub.offer} me={me} rival={rival} onPes={() => dispatch({ t: 'pes' })} onDraw={(kabul) => dispatch({ t: 'beraberlik', kabul })} />
      ) : null}
    </div>
  );
}

export function DamaStageScreen({ pub }: StageScreenProps<DamaPublic>) {
  return <DamaBoard pub={pub} mySide={null} large />;
}
