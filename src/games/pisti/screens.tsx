import { useEffect, useMemo, useRef, useState } from 'react';
import { playIkram, playTas, playYe } from '../../app/sound';
import { ChoiceField } from '../../ui/ChoiceField';
import { Countdown } from '../../ui/Countdown';
import { shuffler } from '../shared/kart/deste';
import { Kariliyor } from '../shared/kart/Kariliyor';
import { useDeste } from '../shared/kart/useDeste';
import { PesDugmesi } from '../shared/PesBeraberlik';
import type { Clock, PlayerScreenProps, StageScreenProps } from '../types';
import { PistiMasa } from './board';
import { HEDEFLER, other, pistiPoints, seatOf, SURELER, type PistiAction, type PistiPublic, type PistiSettings, type Seat } from './logic';

export function PistiSettingsForm({ value, onChange }: { value: PistiSettings; onChange(v: PistiSettings): void }) {
  return (
    <>
      <ChoiceField
        label="Kaça kadar?"
        value={value.hedef}
        options={HEDEFLER.map((h) => ({ value: h, label: h === 0 ? 'Tek el' : `${h}` }))}
        hint={value.hedef === 0 ? 'Bir deste oynanır, çok puan alan kazanır.' : `${value.hedef} puanı ilk geçen kazanır.`}
        onChange={(hedef) => onChange({ ...value, hedef })}
      />
      <ChoiceField
        label="Hamle süresi"
        value={value.sure}
        options={SURELER.map((s) => ({ value: s, label: s === 0 ? 'Acele yok' : `${s} sn` }))}
        hint={value.sure === 0 ? 'Herkes istediği kadar düşünür.' : 'Süresi biten oyunu kaybeder.'}
        onChange={(sure) => onChange({ ...value, sure })}
      />
    </>
  );
}

export function PistiPlayerScreen({ pub, me, players, dispatch, clock }: PlayerScreenProps<PistiAction, PistiPublic, null>) {
  const seat = seatOf(pub, me);
  const viewer = seat ?? 0;
  const deste = useDeste(pub.deste, seat, pub.shown, pub.result === null, dispatch, clock);
  const nameOf = (s: Seat) => (s === seat ? 'Sen' : (players.find((p) => p.id === pub.players[s])?.name ?? 'Rakibin'));
  const [sent, setSent] = useState('');
  const hand = useMemo(() => pub.hands[viewer].map((p) => ({ p, card: deste.cards.get(p) ?? null })), [pub.hands, viewer, deste.cards]);

  const { last } = pub;
  const n = last?.n ?? 0;
  const sound = !last ? '' : last.pisti > 0 ? 'pisti' : last.took > 0 ? 'al' : 'at';
  const heard = useRef(n);
  useEffect(() => {
    if (n > heard.current) {
      if (sound === 'pisti') playIkram();
      else if (sound === 'al') playYe(3);
      else playTas();
    }
    heard.current = n;
  }, [n, sound]);

  // One card a turn: a second tap while the host is answering does nothing.
  const turnKey = `${pub.deste.hand}.${n}`;
  const playable = seat !== null && pub.phase === 'oyna' && pub.turn === seat && pub.result === null && sent !== turnKey;
  const play = (p: number) => {
    const k = deste.lockFor(p);
    if (!playable || k === null) return;
    setSent(turnKey);
    dispatch({ t: 'oyna', hand: pub.deste.hand, p, k });
  };

  const who = shuffler(pub.deste) as Seat | null;
  const status = deste.lost
    ? 'Bu oyunun kilidi bu tarayıcıda yok; başladığın tarayıcıdan devam et.'
    : !deste.honest
      ? 'Kâğıtlar tutmuyor: açılan kâğıt, karılan destedeki değil.'
      : pub.result || pub.phase === 'sayim' || pub.phase === 'kar'
        ? ''
        : pub.phase === 'dagit'
          ? 'Kâğıtlar dağıtılıyor…'
          : pub.turn === seat
            ? pub.pile.length === 0
              ? 'Sıra sende. Yer boş.'
              : 'Sıra sende. Kâğıdına dokun.'
            : `${nameOf(pub.turn)} düşünüyor.`;

  return (
    <div className="tavla-masa">
      <PistiMasa pub={pub} viewer={viewer} hand={hand} playable={playable} onPlay={play}>
        {pub.phase === 'kar' && who !== null ? <Kariliyor text={who === seat ? 'Desteyi karıyorsun…' : `${nameOf(who)} desteyi karıyor…`} /> : null}
        {pub.phase === 'sayim' && pub.count ? <Sayim pub={pub} viewer={viewer} nameOf={nameOf} mine={seat} clock={clock} onNext={() => dispatch({ t: 'devam', hand: pub.deste.hand })} /> : null}
      </PistiMasa>
      <p className={`tavla__durum ${deste.honest && !deste.lost ? '' : 'tavla__durum--kotu'}`} role="status">
        {status}
      </p>
      {seat !== null && !pub.result ? <PesDugmesi onPes={() => dispatch({ t: 'pes' })} /> : null}
    </div>
  );
}

/** The count at the end of a deal. */
function Sayim({ pub, viewer, nameOf, mine, clock, onNext }: { pub: PistiPublic; viewer: Seat; nameOf(s: Seat): string; mine: Seat | null; clock: Clock; onNext(): void }) {
  const sides = [viewer, other(viewer)] as const;
  const most = pub.won[0].kart === pub.won[1].kart ? null : pub.won[0].kart > pub.won[1].kart ? 0 : 1;
  const rows: { label: string; of(s: Seat): number }[] = [
    { label: 'As, vale, güzel onlu, ikili', of: (s) => pub.won[s].puan },
    { label: 'Pişti', of: (s) => pistiPoints(pub.won[s]) },
    { label: 'Kâğıt çokluğu', of: (s) => (most === s ? 3 : 0) },
    { label: 'Bu el', of: (s) => pub.count?.[s] ?? 0 },
  ];
  return (
    <div className="sayim" role="status">
      <table>
        <caption>Sayım</caption>
        <thead>
          <tr>
            <td />
            {sides.map((s) => (
              <th key={s} scope="col">
                {nameOf(s)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row">{r.label}</th>
              {sides.map((s) => (
                <td key={s} className="num">
                  {r.of(s)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Toplam</th>
            {sides.map((s) => (
              <td key={s} className="num">
                {pub.totals[s]}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
      {!pub.result ? (
        <div className="btn-row justify-center">
          {mine !== null ? (
            <button type="button" className="btn btn--primary btn--sm" disabled={pub.ready[mine]} onClick={onNext}>
              {pub.ready[mine] ? 'Rakip bekleniyor…' : 'Yeni el'}
            </button>
          ) : null}
          {pub.deadline !== null ? <Countdown deadline={pub.deadline} clock={clock} /> : null}
        </div>
      ) : null}
    </div>
  );
}

export function PistiStageScreen({ pub }: StageScreenProps<PistiPublic>) {
  return <PistiMasa pub={pub} viewer={0} hand={pub.hands[0].map((p) => ({ p, card: null }))} playable={false} />;
}
