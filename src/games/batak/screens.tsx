import { useEffect, useMemo, useRef, useState } from 'react';
import { playIkram, playTas, playYe } from '../../app/sound';
import { ChoiceField } from '../../ui/ChoiceField';
import { Countdown } from '../../ui/Countdown';
import { shuffler } from '../shared/kart/deste';
import { Kariliyor } from '../shared/kart/Kariliyor';
import { TUR_ADI, TURLER, turOf } from '../shared/kart/kartlar';
import { useDeste } from '../shared/kart/useDeste';
import type { Clock, PlayerScreenProps, StageScreenProps } from '../types';
import { BatakMasa, KozSec } from './board';
import { legalCards, sortHand } from './kural';
import { after, ELLER, MAX_BID, nextBid, seatOf, SEATS, SURELER, type BatakAction, type BatakPublic, type BatakSettings } from './logic';

/** A finished trick lies on the table this long before the next card may be led. */
const LOOK_MS = 1200;

export function BatakSettingsForm({ value, onChange }: { value: BatakSettings; onChange(v: BatakSettings): void }) {
  return (
    <>
      <ChoiceField
        label="Kaç el?"
        value={value.el}
        options={ELLER.map((e) => ({ value: e, label: `${e} el` }))}
        hint={`İhaleye herkes ${value.el / SEATS === 1 ? 'birer' : `${value.el / SEATS}`} kez ilk girer. Sonunda puanı çok olan kazanır.`}
        onChange={(el) => onChange({ ...value, el })}
      />
      <ChoiceField
        label="Hamle süresi"
        value={value.sure}
        options={SURELER.map((s) => ({ value: s, label: s === 0 ? 'Acele yok' : `${s} sn` }))}
        hint={value.sure === 0 ? 'Herkes istediği kadar düşünür.' : 'Süresi bitenin yerine tarayıcısı oynar.'}
        onChange={(sure) => onChange({ ...value, sure })}
      />
    </>
  );
}

export function BatakPlayerScreen({ pub, me, players, dispatch, clock }: PlayerScreenProps<BatakAction, BatakPublic, null>) {
  const seat = seatOf(pub, me);
  const viewer = seat ?? 0;
  const deste = useDeste(pub.deste, seat, pub.shown, pub.result === null, dispatch, clock);
  const nameOf = (s: number) => (s === seat ? 'Sen' : (players.find((p) => p.id === pub.players[s])?.name ?? 'Oyuncu'));
  const [sent, setSent] = useState('');
  const mine = pub.hands[viewer];
  const hand = useMemo(() => {
    const cards = (mine ?? []).map((p) => ({ p, card: deste.cards.get(p) ?? null }));
    const known = cards.filter((c): c is { p: number; card: number } => c.card !== null);
    return known.length === cards.length ? sortHand(known) : cards;
  }, [mine, deste.cards]);

  // The trick just finished stays in sight for a moment.
  const tricks = pub.tricks.length;
  const [seen, setSeen] = useState(tricks);
  useEffect(() => {
    const t = setTimeout(() => setSeen(tricks), tricks === 0 ? 0 : LOOK_MS);
    return () => clearTimeout(t);
  }, [tricks]);

  const fallen = tricks * SEATS + pub.trick.cards.length;
  const heard = useRef(fallen);
  const cut = pub.koz !== null && pub.trick.cards.length > 1 && turOf(pub.trick.cards.at(-1) ?? 0) === pub.koz && turOf(pub.trick.cards[0] ?? 0) !== pub.koz;
  useEffect(() => {
    if (fallen > heard.current) {
      if (fallen % SEATS === 0) playYe(2);
      else if (cut) playIkram();
      else playTas();
    }
    heard.current = fallen;
  }, [fallen, cut]);

  // One move a turn: a second tap while the host is answering does nothing.
  const turnKey = `${pub.deste.hand}.${pub.phase}.${fallen}.${pub.bids.filter((b) => b !== null).length}`;
  const myTurn = seat !== null && pub.turn === seat && pub.result === null && sent !== turnKey;
  const send = (action: BatakAction) => {
    setSent(turnKey);
    dispatch(action);
  };
  const no = pub.deste.hand;
  const known = hand.flatMap((h) => (h.card === null ? [] : [h.card]));
  const legal = myTurn && pub.phase === 'oyna' && pub.koz !== null && seen >= tricks ? legalCards(known, pub.trick.cards, pub.koz, pub.broken) : null;
  const play = (p: number) => {
    const k = deste.lockFor(p);
    if (k !== null) send({ t: 'oyna', hand: no, p, k });
  };

  // Time is up: the lowest card that may be played, or the longest suit as trump.
  const late = () => {
    if (!myTurn) return;
    if (pub.phase === 'koz') {
      const long = [...TURLER].sort((a, b) => known.filter((c) => turOf(c) === b).length - known.filter((c) => turOf(c) === a).length)[0];
      if (long) send({ t: 'koz', hand: no, tur: long });
    } else if (legal) {
      const p = [...hand].reverse().find((h) => h.card !== null && legal.includes(h.card))?.p;
      if (p !== undefined) play(p);
    }
  };
  const onLate = useRef(late);
  useEffect(() => {
    onLate.current = late;
  });
  const { deadline } = pub;
  useEffect(() => {
    if (deadline === null) return;
    const t = setInterval(() => {
      if (clock.now() >= deadline) onLate.current();
    }, 400);
    return () => clearInterval(t);
  }, [deadline, clock]);

  const who = shuffler(pub.deste);
  const lead = pub.trick.cards[0];
  const status = deste.lost
    ? 'Bu oyunun kilidi bu tarayıcıda yok; başladığın tarayıcıdan devam et.'
    : !deste.honest
      ? 'Kâğıtlar tutmuyor: açılan kâğıt, karılan destedeki değil.'
      : pub.result || pub.phase === 'sayim' || pub.phase === 'kar'
        ? ''
        : pub.phase === 'dagit'
          ? 'Kâğıtlar dağıtılıyor…'
          : pub.phase === 'ihale'
            ? pub.turn === seat
              ? 'İhale sende: kaç el alırsın?'
              : `${nameOf(pub.turn)} ihaleyi düşünüyor.`
            : pub.phase === 'koz'
              ? pub.turn === seat
                ? 'Kozu seç.'
                : `${nameOf(pub.turn)} ihaleyi aldı, koz seçiyor.`
              : pub.turn !== seat
                ? `${nameOf(pub.turn)} oynuyor.`
                : lead === undefined
                  ? pub.broken
                    ? 'Sıra sende, istediğinle çık.'
                    : 'Sıra sende. Koz çıkmadan kozla çıkılmaz.'
                  : `Sıra sende. Yerde ${TUR_ADI[turOf(lead)].toLocaleLowerCase('tr')} var.`;

  return (
    <div className="tavla-masa">
      <BatakMasa pub={pub} viewer={viewer} nameOf={nameOf} hand={hand} legal={legal} onPlay={play}>
        {pub.phase === 'kar' && who !== null ? <Kariliyor text={who === seat ? 'Desteyi karıyorsun…' : `${nameOf(who)} desteyi karıyor…`} /> : null}
        {pub.phase === 'ihale' && myTurn ? <Ihale from={nextBid(pub)} onBid={(n) => send({ t: 'ihale', hand: no, n })} /> : null}
        {pub.phase === 'koz' && myTurn ? <KozSec onPick={(tur) => send({ t: 'koz', hand: no, tur })} /> : null}
        {pub.phase === 'sayim' && pub.count ? <Sayim pub={pub} viewer={viewer} nameOf={nameOf} mine={seat} clock={clock} onNext={() => dispatch({ t: 'devam', hand: no })} /> : null}
      </BatakMasa>
      <p className={`tavla__durum ${deste.honest && !deste.lost ? '' : 'tavla__durum--kotu'}`} role="status">
        {status}
      </p>
    </div>
  );
}

function Ihale({ from, onBid }: { from: number; onBid(n: number): void }) {
  return (
    <div className="batak__panel">
      <p className="font-bold">Kaç el alırsın?</p>
      <div className="batak__sayilar">
        {Array.from({ length: MAX_BID - from + 1 }, (_, i) => from + i).map((n) => (
          <button key={n} type="button" onClick={() => onBid(n)}>
            {n}
          </button>
        ))}
        <button type="button" className="batak__pas" onClick={() => onBid(0)}>
          Pas
        </button>
      </div>
    </div>
  );
}

function Sayim({ pub, viewer, nameOf, mine, clock, onNext }: { pub: BatakPublic; viewer: number; nameOf(s: number): string; mine: number | null; clock: Clock; onNext(): void }) {
  const bidder = pub.bidder ?? 0;
  const won = (pub.count?.[bidder] ?? 0) > 0;
  const waiting = pub.ready.filter((r) => !r).length;
  return (
    <div className="sayim" role="status">
      <table>
        <caption>
          <span className={`batak__sonuc ${won ? '' : 'batak__sonuc--batti'}`}>{pub.cheat !== null ? 'Yanlış kâğıt!' : won ? 'Tuttu!' : 'Battı!'}</span>
          <small>
            {pub.cheat !== null
              ? `${nameOf(pub.cheat)}: oynaması gereken kâğıt saklanmış, ihaleyi o öder.`
              : `${nameOf(bidder)}: ihale ${pub.bid}, aldığı ${pub.took[bidder] ?? 0}.`}
          </small>
        </caption>
        <thead>
          <tr>
            <td />
            <th scope="col">El</th>
            <th scope="col">Puan</th>
            <th scope="col">Toplam</th>
          </tr>
        </thead>
        <tbody>
          {[0, 1, 2, 3]
            .map((n) => after(viewer, n))
            .map((s) => {
              const points = pub.count?.[s] ?? 0;
              return (
                <tr key={s}>
                  <th scope="row">{nameOf(s)}</th>
                  <td className="num">{pub.took[s]}</td>
                  <td className={`num ${points < 0 ? 'sayim__eksi' : ''}`}>{points > 0 ? `+${points}` : points}</td>
                  <td className="num font-bold">{pub.totals[s]}</td>
                </tr>
              );
            })}
        </tbody>
      </table>
      {!pub.result ? (
        <div className="btn-row justify-center">
          {mine !== null ? (
            <button type="button" className="btn btn--primary btn--sm" disabled={pub.ready[mine]} onClick={onNext}>
              {pub.ready[mine] ? `${waiting} kişi bekleniyor…` : 'Yeni el'}
            </button>
          ) : null}
          {pub.deadline !== null ? <Countdown deadline={pub.deadline} clock={clock} /> : null}
        </div>
      ) : null}
    </div>
  );
}

export function BatakStageScreen({ pub, players }: StageScreenProps<BatakPublic>) {
  const nameOf = (s: number) => players.find((p) => p.id === pub.players[s])?.name ?? 'Oyuncu';
  return <BatakMasa pub={pub} viewer={0} nameOf={nameOf} hand={(pub.hands[0] ?? []).map((p) => ({ p, card: null }))} legal={null} />;
}
