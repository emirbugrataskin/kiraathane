import { useEffect, useMemo, useRef, useState } from 'react';
import { playIkram, playTas, playYe } from '../../app/sound';
import { ChoiceField } from '../../ui/ChoiceField';
import { Countdown } from '../../ui/Countdown';
import { useWide } from '../../ui/useWide';
import { shuffler } from '../shared/kart/deste';
import { Kariliyor } from '../shared/kart/Kariliyor';
import { useDeste } from '../shared/kart/useDeste';
import type { Clock, PlayerScreenProps, StageScreenProps } from '../types';
import { IstakaView, OkeyMasa, Tas } from './board';
import { COLS, diz, esitle, oku, SLOTS, tasi, type Istaka, type RafPer } from './istaka';
import { ACILIS, after, CIFT_ACILIS, ELLER, islek, mayShow, PUANLAR, seatOf, SEATS, SURELER, twinOf, type OkeyAction, type OkeyPublic, type OkeySettings, type OkeyTur, type Ref } from './logic';
import { ciftler, degerOf, enIyi, islenir, isOkey, okeyOf, tasAdi } from './tas';

const TUR_ADI: Record<OkeyTur, string> = { duz: 'Düz okey', yuzbir: '101' };

export function OkeySettingsForm({ value, onChange }: { value: OkeySettings; onChange(v: OkeySettings): void }) {
  return (
    <>
      <ChoiceField
        label="Hangi okey?"
        value={value.tur}
        options={(['duz', 'yuzbir'] as const).map((t) => ({ value: t, label: TUR_ADI[t] }))}
        hint={value.tur === 'duz' ? '14 taşı ilk dizen eli alır, diğerleri puan kaybeder.' : '21 taş; 101 sayıyla ya da beş çiftle açılır. Cezası az olan kazanır.'}
        onChange={(tur) => onChange({ ...value, tur })}
      />
      {value.tur === 'duz' ? (
        <ChoiceField
          label="Kaçtan düşülür?"
          value={value.puan}
          options={PUANLAR.map((p) => ({ value: p, label: p === 0 ? 'Tek el' : `${p}` }))}
          hint={value.puan === 0 ? 'Eli ilk bitiren kazanır.' : 'Birinin puanı bitince oyun biter, puanı çok olan kazanır.'}
          onChange={(puan) => onChange({ ...value, puan })}
        />
      ) : (
        <ChoiceField label="Kaç el?" value={value.el} options={ELLER.map((e) => ({ value: e, label: `${e} el` }))} hint="Bir el on dakikayı bulabilir." onChange={(el) => onChange({ ...value, el })} />
      )}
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

const count = (perler: readonly RafPer[]) => perler.reduce((n, g) => n + g.yerler.length, 0);

export function OkeyPlayerScreen({ pub, me, players, dispatch, clock }: PlayerScreenProps<OkeyAction, OkeyPublic, null>) {
  const seat = seatOf(pub, me);
  const viewer = seat ?? 0;
  const deste = useDeste(pub.deste, seat, pub.shown, pub.result === null, dispatch, clock);
  const nameOf = (s: number) => (s === seat ? 'Sen' : (players.find((p) => p.id === pub.players[s])?.name ?? 'Oyuncu'));
  const yuzbir = pub.settings.tur === 'yuzbir';
  const { tur } = pub.settings;
  const cols = COLS[useWide() ? 'wide' : 'phone'][tur];
  const size = SLOTS[tur];
  const no = pub.deste.hand;
  const okey = useMemo(() => (pub.gosterge === null ? null : okeyOf(pub.gosterge)), [pub.gosterge]);

  const hand = pub.hands[viewer];
  const taslar = useMemo(() => new Map((hand ?? []).map((x) => [x.p, x.tas ?? deste.cards.get(x.p) ?? null])), [hand, deste.cards]);
  const places = useMemo(() => [...taslar.keys()], [taslar]);
  const tasAt = (p: number) => taslar.get(p) ?? null;
  const known = useMemo(() => places.flatMap((p) => (taslar.get(p) == null ? [] : [{ p, tas: taslar.get(p) ?? 0 }])), [places, taslar]);

  // ---- The rack: mine alone, nobody hears how I arrange it.
  const [raf, setRaf] = useState<{ hand: number; key: string; dizili: boolean; slots: Istaka }>({ hand: 0, key: '', dizili: false, slots: [] });
  const key = places.join();
  const arranged = (cift: boolean): Istaka | null => {
    if (!okey) return null;
    const all = known.map((x) => x.tas);
    const groups = cift ? ciftler(all, okey) : enIyi(all, okey, { donus: !yuzbir, points: yuzbir && pub.acan[viewer] === null });
    // Every tile in a group: one has to be thrown all the same.
    const long = pub.turn === seat && pub.step === 'at' && groups.flat().length === all.length ? groups.find((g) => g.length > 3) : undefined;
    long?.pop();
    const used = new Set(groups.flat());
    const placeOf = (t: number) => known.find((x) => x.tas === t)?.p ?? -1;
    const face = (t: number) => degerOf(t, okey);
    const rest = all
      .filter((t) => !used.has(t))
      .sort((a, b) => (face(a)?.renk ?? 9) - (face(b)?.renk ?? 9) || (face(a)?.sayi ?? 0) - (face(b)?.sayi ?? 0));
    return diz(groups.map((g) => g.map(placeOf)), rest.map(placeOf), cols, size);
  };
  // Arranged once when the hand is dealt (or the page reloaded); after that it stays as I leave it.
  const readable = seat !== null && okey !== null && known.length === places.length && places.length > 0;
  if (raf.hand !== no || raf.key !== key || (readable && !raf.dizili)) {
    const same = raf.hand === no;
    const first = readable && !(same && raf.dizili);
    setRaf({ hand: no, key, dizili: (same && raf.dizili) || first, slots: (first ? arranged(false) : null) ?? esitle(same ? raf.slots : [], places, size) });
  }
  const slots = raf.key === key ? raf.slots : esitle(raf.slots, places, size);
  const setSlots = (next: Istaka) => setRaf({ ...raf, slots: next });
  const [picked, setPicked] = useState<number | null>(null);
  const pick = picked !== null && taslar.has(picked) ? picked : null;

  // ---- What lies on it.
  const opened = pub.acan[viewer] ?? null;
  const read = (cift: boolean) => (okey ? oku(slots, cols, tasAt, okey, { cift, donus: !yuzbir, points: yuzbir }) : []);
  const seriler = read(false);
  const pairs = read(true);
  const ciftler7 = !yuzbir && count(pairs) === 14;
  const good = new Set((ciftler7 || opened === 'cift' || (yuzbir && !opened && pairs.length >= CIFT_ACILIS) ? pairs : seriler).flatMap((g) => g.yerler));
  const sayi = seriler.reduce((n, g) => n + g.per.deger, 0);

  // ---- My turn.
  const [sent, setSent] = useState('');
  const turnKey = `${no}.${pub.tur}.${pub.step}.${pub.olay?.n ?? 0}.${key}`;
  const myTurn = seat !== null && pub.phase === 'oyna' && pub.turn === seat && pub.result === null && sent !== turnKey;
  const atStep = myTurn && pub.step === 'at' && readable;
  const send = (action: OkeyAction) => {
    setSent(turnKey);
    setPicked(null);
    dispatch(action);
  };
  const refOf = (p: number): Ref => [p, hand?.find((x) => x.p === p)?.tas == null ? deste.lockFor(p) : null];
  const taken = pub.alinan !== null && taslar.has(pub.alinan) ? pub.alinan : null;
  const mustUse = yuzbir && atStep && taken !== null;

  const ceza = (p: number) => {
    const tas = tasAt(p);
    return yuzbir && okey !== null && tas !== null && places.length > 1 && (isOkey(tas, okey) || islek(pub.yer, tas, okey));
  };
  const rest = (groups: readonly RafPer[]) => places.filter((p) => !groups.some((g) => g.yerler.includes(p)));
  const bitis = !yuzbir && atStep ? [seriler, pairs].find((g) => count(g) === 14 && rest(g).length === 1) : undefined;
  const bitir = () => {
    const son = bitis && rest(bitis)[0];
    if (bitis && son !== undefined) send({ t: 'bit', hand: no, ref: refOf(son), perler: bitis.map((g) => g.yerler.map(refOf)) });
  };
  const layable = (groups: readonly RafPer[]) => atStep && groups.length > 0 && rest(groups).length > 0 && (opened !== null || taken === null || !rest(groups).includes(taken));
  const acPer = yuzbir && layable(seriler) && (opened === 'per' || (opened === null && sayi >= ACILIS));
  const acCift = yuzbir && layable(pairs) && (opened === 'cift' || (opened === null && pairs.length >= CIFT_ACILIS));
  const ac = (groups: readonly RafPer[]) => send({ t: 'ac', hand: no, perler: groups.map((g) => g.yerler.map(refOf)) });

  const fits = new Set(
    yuzbir && atStep && opened && okey && pick !== null && places.length > 1 ? pub.yer.flatMap((y, i) => (tasAt(pick) !== null && islenir(y.taslar, tasAt(pick) ?? 0, okey) ? [i] : [])) : [],
  );
  const drop = (p: number, target: string) => {
    const [kind, n] = target.split(':');
    const index = Number(n);
    if (kind === 'yuva') {
      setSlots(tasi(slots, cols, p, index));
      setPicked(null);
    } else if (kind === 'at' && atStep && !mustUse) send({ t: 'at', hand: no, ref: refOf(p) });
    else if (kind === 'per' && atStep && opened && okey) {
      const per = pub.yer[index];
      const tas = tasAt(p);
      if (per && tas !== null && places.length > 1 && islenir(per.taslar, tas, okey)) send({ t: 'isle', hand: no, ref: refOf(p), per: index });
    }
  };
  const gosterme = seat !== null && mayShow(pub, seat) && pub.gosterge !== null && sent !== turnKey ? known.find((x) => twinOf(pub.gosterge ?? 0, x.tas)) : undefined;

  // Time is up: draw, then throw the highest tile that costs nothing.
  const late = () => {
    if (!myTurn) return;
    if (pub.step === 'cek') send({ t: 'cek', hand: no, yan: false });
    else if (mustUse) send({ t: 'geri', hand: no });
    else if (atStep && okey) {
      const by = [...known].sort((a, b) => Number(isOkey(a.tas, okey)) - Number(isOkey(b.tas, okey)) || Number(ceza(a.p)) - Number(ceza(b.p)) || Number(good.has(a.p)) - Number(good.has(b.p)) || (degerOf(b.tas, okey)?.sayi ?? 0) - (degerOf(a.tas, okey)?.sayi ?? 0))[0];
      if (by) send({ t: 'at', hand: no, ref: refOf(by.p) });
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

  const { olay } = pub;
  const n = olay?.n ?? 0;
  const what = olay?.t;
  const heard = useRef(n);
  useEffect(() => {
    if (n > heard.current) {
      if (what === 'ac' || what === 'bit' || what === 'goster') playIkram();
      else if (what === 'cek' || what === 'yan') playYe(1);
      else playTas();
    }
    heard.current = n;
  }, [n, what]);

  const damga = !olay
    ? null
    : olay.ceza
      ? olay.tas !== undefined && okey && isOkey(olay.tas, okey)
        ? 'Okey attı! +101'
        : 'İşlek taş! +101'
      : olay.t === 'ac' && (olay.deger ?? 0) >= ACILIS
        ? `${olay.deger} ile açtı!`
        : olay.t === 'ac' && olay.deger === 0
          ? 'Çift açtı!'
          : olay.t === 'goster'
            ? 'Gösterge!'
            : olay.t === 'tukendi'
              ? 'Taş bitti!'
              : null;

  const who = shuffler(pub.deste);
  const canTake = myTurn && pub.step === 'cek' && !pub.yanYok && (() => {
    const top = pub.atilan[after(viewer, SEATS - 1)]?.at(-1)?.tas;
    return top != null && !(yuzbir && okey !== null && isOkey(top, okey));
  })();
  const status = deste.lost
    ? 'Bu oyunun kilidi bu tarayıcıda yok; başladığın tarayıcıdan devam et.'
    : !deste.honest
      ? 'Taşlar tutmuyor: açılan taş, karılan destedeki değil.'
      : pub.result || pub.phase === 'sayim' || pub.phase === 'kar'
        ? ''
        : pub.phase === 'dagit'
          ? 'Taşlar dağıtılıyor…'
          : pub.phase === 'ac'
            ? 'El bitti, kalan taşlar açılıyor…'
            : pub.turn !== seat
              ? `${nameOf(pub.turn)} ${pub.step === 'cek' ? 'taş çekiyor' : 'düşünüyor'}.`
              : pub.step === 'cek'
                ? canTake
                  ? 'Sıra sende: ortadan çek ya da yandakini al.'
                  : 'Sıra sende: ortadan taş çek.'
                : !readable
                  ? 'Taşın geliyor…'
                  : bitis
                    ? 'Elin tamam! Bitirebilirsin.'
                    : mustUse
                      ? opened
                        ? 'Yandan aldığın taşı hemen kullan ya da geri ver.'
                        : 'Yandan aldığın taşla elini aç ya da geri ver.'
                      : pick !== null
                        ? 'Taşı bırakacağın yere dokun.'
                        : 'Bir taş at: seç, sonra köşeye dokun ya da sürükle.';

  return (
    <div className="tavla-masa">
      <OkeyMasa pub={pub} viewer={viewer} nameOf={nameOf} canDraw={myTurn && pub.step === 'cek'} canTake={canTake} onDraw={(yan) => send({ t: 'cek', hand: no, yan })} zone={atStep && !mustUse ? { ceza: pick !== null && ceza(pick) } : null} fits={fits} onDrop={(target) => pick !== null && drop(pick, target)}>
        {pub.phase !== 'kar' ? (
          <IstakaView raf={slots} cols={cols} tasAt={tasAt} isWild={(t) => okey !== null && isOkey(t, okey)} good={good} picked={pick} fresh={pub.turn === seat && pub.step === 'at' ? (hand?.at(-1)?.p ?? null) : null} onPick={setPicked} onDrop={drop} />
        ) : who !== null ? (
          <Kariliyor text={who === seat ? 'Taşları karıyorsun…' : `${nameOf(who)} taşları karıyor…`} tas={<Tas tas={null} />} />
        ) : null}
        {seat !== null && pub.phase !== 'kar' && pub.phase !== 'sayim' ? (
          <div className="okm__dugmeler">
            <button type="button" className="btn btn--secondary btn--sm" disabled={!readable} onClick={() => setSlots(arranged(false) ?? slots)}>
              Seri diz
            </button>
            <button type="button" className="btn btn--secondary btn--sm" disabled={!readable} onClick={() => setSlots(arranged(true) ?? slots)}>
              Çift diz
            </button>
            {yuzbir && !opened ? (
              <span className={`okm__sayac ${sayi >= ACILIS || pairs.length >= CIFT_ACILIS ? 'okm__sayac--tamam' : ''}`}>
                <b className="num">{sayi}</b> / {ACILIS}
              </span>
            ) : null}
            {gosterme ? (
              <button type="button" className="btn btn--primary btn--sm" onClick={() => send({ t: 'goster', hand: no, ref: refOf(gosterme.p) })}>
                Göstergeyi göster
              </button>
            ) : null}
            {mustUse ? (
              <button type="button" className="btn btn--secondary btn--sm" onClick={() => send({ t: 'geri', hand: no })}>
                Geri ver
              </button>
            ) : null}
            {acPer ? (
              <button type="button" className="btn btn--primary btn--sm" onClick={() => ac(seriler)}>
                {opened ? 'Per indir' : 'Elini aç'}
              </button>
            ) : null}
            {acCift ? (
              <button type="button" className="btn btn--primary btn--sm" onClick={() => ac(pairs)}>
                {opened ? 'Çift indir' : `${pairs.length} çift aç`}
              </button>
            ) : null}
            {bitis ? (
              <button type="button" className="btn btn--primary btn--sm bitis__davet" onClick={bitir}>
                Bitir
              </button>
            ) : null}
          </div>
        ) : null}
        {damga ? (
          <span key={`d${n}`} className={`tavla__damga cm-stamp okm__damga ${olay?.ceza ? 'pisti__damga' : ''}`} aria-hidden="true">
            {damga}
          </span>
        ) : null}
        {pub.phase === 'sayim' && pub.sayim ? <Sayim pub={pub} viewer={viewer} nameOf={nameOf} mine={seat} clock={clock} onNext={() => dispatch({ t: 'devam', hand: no })} /> : null}
      </OkeyMasa>
      <p className={`tavla__durum ${deste.honest && !deste.lost ? '' : 'tavla__durum--kotu'}`} role="status">
        {status}
      </p>
    </div>
  );
}

function Sayim({ pub, viewer, nameOf, mine, clock, onNext }: { pub: OkeyPublic; viewer: number; nameOf(s: number): string; mine: number | null; clock: Clock; onNext(): void }) {
  const { sayim } = pub;
  if (!sayim) return null;
  const { biten } = sayim;
  const yuzbir = pub.settings.tur === 'yuzbir';
  const last = biten === null ? null : pub.atilan[biten]?.at(-1)?.tas;
  const how = [sayim.elden ? 'elden' : '', sayim.ciftten ? 'çiftten' : '', sayim.okeyle ? 'okey atarak' : ''].filter(Boolean).join(', ');
  const waiting = pub.ready.filter((r) => !r).length;
  return (
    <div className="sayim okm__sayim" role="status">
      <table>
        <caption>
          <span className={`batak__sonuc ${biten === null ? 'batak__sonuc--batti' : ''}`}>{biten === null ? 'Taş bitti!' : sayim.okeyle ? 'Okeyle bitti!' : 'Bitti!'}</span>
          <small>{biten === null ? 'Kimse bitiremedi.' : `Bitiren: ${nameOf(biten)}${how ? ` (${how})` : ''}${last != null ? `. Son taş: ${tasAdi(last)}` : ''}.`}</small>
        </caption>
        <thead>
          <tr>
            <td />
            <th scope="col">Bu el</th>
            <th scope="col">{yuzbir ? 'Toplam' : 'Kalan'}</th>
          </tr>
        </thead>
        <tbody>
          {[0, 1, 2, 3]
            .map((n) => after(viewer, n))
            .map((s) => {
              const points = sayim.puan[s] ?? 0;
              const bad = yuzbir ? points > 0 : points < 0;
              return (
                <tr key={s}>
                  <th scope="row">
                    {nameOf(s)}
                    {yuzbir && pub.acan[s] === null && s !== biten ? <small> açamadı</small> : null}
                  </th>
                  <td className={`num ${bad ? 'sayim__eksi' : ''}`}>{points > 0 ? `+${points}` : points}</td>
                  <td className="num font-bold">{pub.totals[s]}</td>
                </tr>
              );
            })}
        </tbody>
      </table>
      {sayim.perler.length > 0 ? (
        <div className="okm__yer okm__yer--sayim" aria-label="Biten el">
          {sayim.perler.map((g, i) => (
            <span key={i} className="okm__per">
              {g.map((t, j) => (
                <Tas key={j} tas={t} />
              ))}
            </span>
          ))}
        </div>
      ) : null}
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

const NONE: ReadonlySet<number> = new Set<number>();
export function OkeyStageScreen({ pub, players }: StageScreenProps<OkeyPublic>) {
  const nameOf = (s: number) => players.find((p) => p.id === pub.players[s])?.name ?? 'Oyuncu';
  return <OkeyMasa pub={pub} viewer={0} nameOf={nameOf} canDraw={false} canTake={false} zone={null} fits={NONE} />;
}
