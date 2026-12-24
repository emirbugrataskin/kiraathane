import { useEffect, useRef, useState } from 'react';
import { playTas, playYe } from '../../app/sound';
import { ChoiceField } from '../../ui/ChoiceField';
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
  const [asking, setAsking] = useState(false);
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
  const theirOffer = pub.offer !== null && pub.offer !== me;
  return (
    <div className="flex flex-col gap-3">
      <DamaBoard pub={pub} mySide={side} onMove={(path) => dispatch({ t: 'oyna', path })} />
      {side && !pub.result ? (
        theirOffer ? (
          <div className="btn-row justify-center" role="status">
            <span className="font-medium">{rival} beraberlik teklif etti.</span>
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => dispatch({ t: 'beraberlik', kabul: true })}>
              Kabul et
            </button>
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => dispatch({ t: 'beraberlik', kabul: false })}>
              Oynayalım
            </button>
          </div>
        ) : asking ? (
          <div className="btn-row justify-center">
            <span className="font-medium">Oyunu bırakıyor musun?</span>
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => dispatch({ t: 'pes' })}>
              Evet, pes
            </button>
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => setAsking(false)}>
              Vazgeç
            </button>
          </div>
        ) : (
          <div className="btn-row justify-center">
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => setAsking(true)}>
              Pes et
            </button>
            <button type="button" className="btn btn--secondary btn--sm" disabled={pub.offer === me} onClick={() => dispatch({ t: 'beraberlik', kabul: true })}>
              {pub.offer === me ? 'Beraberlik teklif edildi' : 'Beraberlik teklif et'}
            </button>
          </div>
        )
      ) : null}
    </div>
  );
}

export function DamaStageScreen({ pub }: StageScreenProps<DamaPublic>) {
  return <DamaBoard pub={pub} mySide={null} large />;
}
