import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { create } from 'zustand';
import { playFanfare, playIkram, playTas, playTick, playWrong } from '../../app/sound';
import { createRng, randomSeed } from '../../lib/rng';
import { usePara } from '../../rewards/para';
import { ParaIcon } from '../../rewards/paraUi';
import { useKese } from '../../rewards/useKese';
import { Avatar } from '../../ui/Avatar';
import { ChoiceField } from '../../ui/ChoiceField';
import { findSecret, nameOf, newSecret, saveSecret } from '../shared/kart/karma';
import type { Clock, PlayerInfo, PlayerScreenProps, StageScreenProps } from '../types';
import { Cizim, Cizimler, Tas, TombalaKarti } from './board';
import { DESTE, kartOf, RENKLER, type Renk } from './deste';
import { LAF_IDLERI, lafHali, lafMetni, lafSayili, type TombalaLaf } from './laflar';
import { adlar, asamaOf, EN_COK_KART, HIZLAR, kalan, KART_PULU, kazanc, LAF_MS, oyuncuOf, sahibi, type Oyuncu, type TombalaAction, type TombalaPrivate, type TombalaPublic, type TombalaSettings } from './logic';
import { torbaTutuyor } from './torba';

const ADLAR = ['Çinko', 'İkinci çinko', 'Tombala'] as const;
const DAMGALAR = ['ÇİNKO!', 'İKİNCİ ÇİNKO!', 'TOMBALA!'] as const;
const RENK_ADI: Record<Renk, string> = { sari: 'Sarı', pembe: 'Pembe', yesil: 'Yeşil', turuncu: 'Turuncu', mavi: 'Mavi', mor: 'Mor' };
const HIZ_ADI: Record<number, string> = { 8: 'Ağır ağır', 6: 'Kararında', 4: 'Hızlı' };

export function TombalaSettingsForm({ value, onChange }: { value: TombalaSettings; onChange(v: TombalaSettings): void }) {
  return (
    <ChoiceField
      label="Taşlar ne hızla çekilsin?"
      value={value.hiz}
      options={HIZLAR.map((h) => ({ value: h, label: HIZ_ADI[h] ?? `${h} sn` }))}
      hint={`${value.hiz} saniyede bir taş çekilir.`}
      onChange={(hiz) => onChange({ hiz })}
    />
  );
}

type Props = PlayerScreenProps<TombalaAction, TombalaPublic, TombalaPrivate>;

export function TombalaPlayerScreen({ pub, priv, me, players, dispatch, clock }: Props) {
  useSir(pub, me, dispatch);
  useMuhurler(pub);
  return (
    <div className="tombala-masa">
      <Yakinlar pub={pub} me={me} players={players} />
      <Ortu>{pub.phase === 'sec' ? <KartSec pub={pub} me={me} dispatch={dispatch} /> : <Oyun pub={pub} priv={priv} me={me} dispatch={dispatch} clock={clock} />}</Ortu>
      {oyuncuOf(pub, me) ? <LafCubugu pub={pub} me={me} dispatch={dispatch} /> : null}
    </div>
  );
}

/** The gingham cloth everything lies on. */
function Ortu({ children }: { children: ReactNode }) {
  return (
    <div className="ortu tombala__ortu">
      <div className="tombala">
        <Cizimler />
        {children}
      </div>
    </div>
  );
}

/** Opens my secret once the cards are sold; repeated until the tiles come, in case it got lost. */
function useSir(pub: TombalaPublic, me: string, dispatch: (a: TombalaAction) => void) {
  const muhur = pub.phase === 'karma' ? (oyuncuOf(pub, me)?.muhur ?? null) : null;
  const send = useRef(dispatch);
  useEffect(() => {
    send.current = dispatch;
  });
  useEffect(() => {
    const sir = muhur === null ? null : findSecret(localStorage, muhur);
    if (sir === null) return;
    send.current({ t: 'sir', sir });
    const again = setInterval(() => send.current({ t: 'sir', sir }), 2500);
    return () => clearInterval(again);
  }, [muhur]);
}

/**
 * The seals as this browser saw them when the bag was shaken, kept until the end of the game is
 * held to them. The final screen is another one, so they live outside of both.
 */
const useGorulen = create<{ muhurler: Record<string, string> | null }>(() => ({ muhurler: null }));

function useMuhurler(pub: TombalaPublic) {
  useEffect(() => {
    if (pub.phase === 'sec') useGorulen.setState({ muhurler: null });
    else if (useGorulen.getState().muhurler === null) {
      useGorulen.setState({ muhurler: Object.fromEntries(pub.oyuncular.flatMap((o) => (o.muhur === null ? [] : [[o.id, o.muhur]]))) });
    }
  }, [pub]);
}

/** Did the tiles come in the order everybody's secrets make? Null when this browser cannot tell. */
function useTorbaDenetimi(pub: TombalaPublic): boolean | null {
  const muhurler = useGorulen((s) => s.muhurler);
  if (!pub.acik || muhurler === null || pub.cekilen === 0) return null;
  return torbaTutuyor(muhurler, pub.acik.sirlar, pub.acik.sira);
}

/* ---- The others, and what they say ---- */

/** How many of the others are in sight before "+N kişi". */
const YAKIN = 4;

/** Closest to the next prize first, then those who sit this one out. */
function yakinlik(pub: TombalaPublic, o: Oyuncu): number {
  if (o.kartlar.length === 0) return 100;
  return pub.phase === 'cek' ? kalan(o, asamaOf(pub)) : 50;
}

function durumu(pub: TombalaPublic, o: Oyuncu): string {
  if (pub.phase === 'sec') return o.muhur !== null ? `${o.kartlar.length} kart` : 'seçiyor';
  if (o.kartlar.length === 0) return 'sonraki elde';
  return pub.phase === 'cek' ? `${kalan(o, asamaOf(pub))} kaldı` : `${o.kartlar.length} kart`;
}

function Yakinlar({ pub, me, players }: { pub: TombalaPublic; me: string; players: PlayerInfo[] }) {
  const [hepsi, setHepsi] = useState(false);
  const digerleri = pub.oyuncular.filter((o) => o.id !== me).sort((a, b) => yakinlik(pub, a) - yakinlik(pub, b));
  const cok = digerleri.length > YAKIN + 1;
  return (
    <div className="tombala-yakin">
      <ul>
        {(cok && !hepsi ? digerleri.slice(0, YAKIN) : digerleri).map((o) => {
          const oyuncu = players.find((p) => p.id === o.id);
          return (
            <li key={o.id} className={pub.phase === 'cek' && asamaOf(pub) < 3 && yakinlik(pub, o) === 1 ? 'tombala-yakin__sicak' : ''}>
              {oyuncu ? <Avatar name={o.ad} color={oyuncu.color} size={36} /> : null}
              <span className="min-w-0">
                <b>{o.ad}</b>
                <span>{durumu(pub, o)}</span>
              </span>
            </li>
          );
        })}
        {cok ? (
          <li className="tombala-yakin__kalan">
            <button type="button" aria-expanded={hepsi} onClick={() => setHepsi(!hepsi)}>
              <b>{hepsi ? 'Kapat' : `+${digerleri.length - YAKIN}`}</b>
              <span>{hepsi ? 'en yakınlar' : 'kişi daha'}</span>
            </button>
          </li>
        ) : null}
      </ul>
      <Sozler pub={pub} me={me} />
    </div>
  );
}

/** How long a line hangs over the table; `balon-git` in masa.css ends with it. */
const SOZ_MS = 3_800;

/** What was just said, over the names: the cards stay free. */
function Sozler({ pub, me }: { pub: TombalaPublic; me: string }) {
  const son = pub.laflar.at(-1)?.n ?? 0;
  const [bitti, setBitti] = useState(son);
  useEffect(() => {
    if (son <= bitti) return;
    const t = setTimeout(() => setBitti(son), SOZ_MS);
    return () => clearTimeout(t);
  }, [son, bitti]);
  const yeni = pub.laflar.filter((l) => l.n > bitti).slice(-2);
  return (
    <div className="tombala-soz" role="status">
      {yeni.map((l) => (
        <span key={l.n} className={`balon balon--${lafHali(l.id)}`}>
          <span className="balon__soz">
            <b className="balon__kim">{l.kim === me ? 'Sen' : l.ad}</b>
            {lafMetni(l.id, l.sayi)}
          </span>
        </span>
      ))}
    </div>
  );
}

/** Before the first tile there is nothing to ask about yet. */
const BASTA: readonly TombalaLaf[] = ['torba', 'koku'];

/** Ready-made lines at the thumb. The question asks me which number; an answer takes the one last asked. */
function LafCubugu({ pub, me, dispatch }: Pick<Props, 'pub' | 'me' | 'dispatch'>) {
  const [dedi, setDedi] = useState<TombalaLaf | null>(null);
  const [soruyor, setSoruyor] = useState(false);
  // A little longer than the host's own count, so a line is never lost on the way.
  const bekle = LAF_MS + 200;
  useEffect(() => {
    if (dedi === null) return;
    const t = setTimeout(() => setDedi(null), bekle);
    return () => clearTimeout(t);
  }, [dedi, bekle]);

  const ben = oyuncuOf(pub, me);
  const acik =
    pub.phase === 'cek' ? [...new Set((ben?.kartlar ?? []).flatMap((no, i) => kartOf(no)?.sayilar.filter((_, bit) => ((ben?.isaretler[i] ?? 0) & (1 << bit)) === 0) ?? []))].sort((a, b) => a - b) : [];
  const sorulan = pub.laflar.filter((l) => l.id === 'cekildi' && l.kim !== me).at(-1)?.sayi;
  const de = (id: TombalaLaf, sayi?: number) => {
    if (dedi !== null) return;
    dispatch({ t: 'laf', id, ...(sayi === undefined ? {} : { sayi }) });
    setDedi(id);
  };
  const bas = (id: TombalaLaf) => {
    if (id !== 'cekildi') de(id, lafSayili(id) ? sorulan : undefined);
    else if (dedi === null) setSoruyor(true);
  };
  return (
    <div className="tombala-laf" role="group" aria-label="Hazır laflar">
      <div className="laflar laflar--serit">
        {(pub.phase === 'cek' ? LAF_IDLERI : BASTA).filter((id) => id !== 'cekildi' || acik.length > 0).map((id) => (
          <button
            key={id}
            type="button"
            className={`laf laf--${lafHali(id)} ${dedi === id ? 'laf--dedi' : ''}`}
            // Not `disabled`: that would throw the keyboard off the row after every line.
            aria-disabled={dedi !== null}
            style={dedi === id ? ({ '--bekle': `${bekle}ms` } as CSSProperties) : undefined}
            onClick={() => bas(id)}
          >
            {lafMetni(id)}
          </button>
        ))}
      </div>
      {soruyor ? (
        <SayiSor
          sayilar={acik}
          onPick={(n) => {
            setSoruyor(false);
            de('cekildi', n);
          }}
          onClose={() => setSoruyor(false)}
        />
      ) : null}
    </div>
  );
}

/** "Hangisi çekildi mi?": one of the numbers still open on my own cards. */
function SayiSor({ sayilar, onPick, onClose }: { sayilar: readonly number[]; onPick(n: number): void; onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} className="sheet sohbet-kagit" aria-labelledby="sayi-sor" onClose={onClose} onClick={(e) => e.target === ref.current && ref.current?.close()}>
      <div className="flex flex-col gap-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="sayi-sor" className="text-h3">
            Hangisi çekildi mi?
          </h2>
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => ref.current?.close()}>
            Vazgeç
          </button>
        </div>
        <div className="sayi-sor">
          {sayilar.map((n) => (
            <button key={n} type="button" onClick={() => onPick(n)}>
              {n}
            </button>
          ))}
        </div>
      </div>
    </dialog>
  );
}

/* ---- Buying cards ---- */

function KartSec({ pub, me, dispatch }: Pick<Props, 'pub' | 'me' | 'dispatch'>) {
  const para = usePara();
  const pul = useKese((s) => s.kese.pul);
  const [renk, setRenk] = useState<Renk>('sari');
  const ben = oyuncuOf(pub, me);
  const benim = ben?.kartlar ?? [];
  const hazir = ben?.muhur != null;
  // Nobody is left out for an empty kese: the first card is on the house.
  const enCok = Math.min(EN_COK_KART, Math.max(1, Math.floor(pul / KART_PULU)));
  const alanlar = pub.oyuncular.filter((o) => o.muhur !== null);
  const satilan = alanlar.reduce((sum, o) => sum + o.kartlar.length, 0);

  const sec = (no: number) => {
    if (!ben || hazir) return;
    if (benim.includes(no)) dispatch({ t: 'sec', no, al: false });
    else if (benim.length < enCok && !sahibi(pub, no)) dispatch({ t: 'sec', no, al: true });
  };
  const sansima = () => {
    const yeni = rastgele(DESTE.filter((k) => !sahibi(pub, k.no) || benim.includes(k.no)).map((k) => k.no)).slice(0, enCok);
    for (const no of benim) if (!yeni.includes(no)) dispatch({ t: 'sec', no, al: false });
    for (const no of yeni) if (!benim.includes(no)) dispatch({ t: 'sec', no, al: true });
    const ilk = kartOf(yeni[0] ?? 0);
    if (ilk) setRenk(ilk.renk);
  };
  const al = () => {
    const sir = newSecret();
    saveSecret(localStorage, sir);
    dispatch({ t: 'hazir', muhur: nameOf(sir) });
  };

  if (hazir) {
    const kurucu = me === pub.kurucu;
    const secen = pub.oyuncular.filter((o) => o.muhur === null);
    return (
      <div className="tombala__pano">
        <div>
          <h2 className="text-h3">Kartların hazır</h2>
          <p role="status">
            {alanlar.length < 2 ? 'Oyun için en az bir kişi daha kart almalı.' : `${alanlar.length} kişi ${satilan} kart aldı, ortada ${satilan * KART_PULU} ${para.kisa} var.`}
            {secen.length > 0 ? ` Seçenler: ${adlar(secen)}.` : ''}
          </p>
        </div>
        <Kartlar kartlar={benim} isaretler={[]} />
        <div className="btn-row">
          {kurucu ? (
            <button type="button" className="btn btn--primary" disabled={alanlar.length < 2} onClick={() => dispatch({ t: 'basla' })}>
              Satışı kapat, torbayı karıştır
            </button>
          ) : (
            <p className="font-bold">{oyuncuOf(pub, pub.kurucu)?.ad ?? 'Masa sahibi'} torbayı karıştırınca başlıyoruz.</p>
          )}
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => dispatch({ t: 'vazgec' })}>
            Kart değiştir
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="tombala__pano">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-h3">{ben ? 'Kartlarını seç' : 'Kartlar seçiliyor'}</h2>
          <p className="text-small">
            72 kart, tanesi {KART_PULU} {para.kisa}, en çok {EN_COK_KART}.
          </p>
        </div>
        {ben ? (
          <button type="button" className="btn btn--secondary btn--sm shrink-0" onClick={sansima}>
            Şansıma ver
          </button>
        ) : null}
      </div>
      <div className="tombala__renkler" role="group" aria-label="Kart rengi">
        {RENKLER.map((r) => (
          <button key={r} type="button" className={`tombala__renk tkart--${r}`} aria-pressed={r === renk} aria-label={`${RENK_ADI[r]}, ${bosSay(pub, r)} boş`} onClick={() => setRenk(r)}>
            <span>
              <span className="tombala__renk-ad">{RENK_ADI[r]}, </span>
              {bosSay(pub, r)} boş
            </span>
          </button>
        ))}
      </div>
      <ul key={renk} className="tombala__deste" tabIndex={0} aria-label={`${RENK_ADI[renk]} kartlar`}>
        {DESTE.filter((k) => k.renk === renk).map((k) => {
          const kim = sahibi(pub, k.no);
          const bende = kim?.id === me && ben !== undefined;
          const durum = bende ? 'senin' : kim ? `${kim.ad} aldı` : 'boş';
          return (
            <li key={k.no}>
              <button type="button" className={`tombala__secim ${bende ? 'tombala__secim--bende' : kim ? 'tombala__secim--dolu' : ''}`} aria-pressed={bende} aria-disabled={!ben || (!bende && kim !== undefined)} aria-label={`${k.no} numaralı kart: ${k.sayilar.join(', ')}. ${durum}`} onClick={() => sec(k.no)}>
                <TombalaKarti kart={k} />
                {bende ? (
                  <span className="tombala__fiyat">
                    <ParaIcon size={18} />
                    {KART_PULU}
                  </span>
                ) : kim ? (
                  <span className="tombala__aldi">{kim.ad} aldı</span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
      {ben ? (
        <div className="tombala__al">
          {benim.map((no) => (
            <button key={no} type="button" className={`tombala__pul tkart--${kartOf(no)?.renk ?? 'sari'}`} aria-label={`${no} numaralı kartı bırak`} onClick={() => sec(no)}>
              {no}
            </button>
          ))}
          <button type="button" className="btn btn--primary flex-1" disabled={benim.length === 0} onClick={al}>
            {benim.length === 0 ? 'En az bir kart seç' : pul < KART_PULU ? 'İlk kart ocaktan, al' : `${benim.length} kart al, ${benim.length * KART_PULU} ${para.kisa}`}
          </button>
        </div>
      ) : null}
      {ben && enCok < EN_COK_KART && benim.length === enCok ? <p className="text-small">{pul < KART_PULU ? 'Kesen boş, ilk kart ocağın ikramı.' : `Kesendeki ${pul} ${para.kisa} bu kadarına yetiyor.`}</p> : null}
    </div>
  );
}

const rastgele = (list: number[]): number[] => createRng(randomSeed()).shuffle(list);
const bosSay = (pub: TombalaPublic, renk: Renk) => DESTE.filter((k) => k.renk === renk && !sahibi(pub, k.no)).length;

/* ---- Playing ---- */

/** A paper I put down shows at once; if the host never confirms it, it blows away again. */
const BEKLE_MS = 2500;

function Oyun({ pub, priv, me, dispatch, clock }: Pick<Props, 'pub' | 'priv' | 'me' | 'dispatch' | 'clock'>) {
  const para = usePara();
  const ben = oyuncuOf(pub, me);
  const oynuyor = ben !== undefined && ben.kartlar.length > 0;
  const [konan, setKonan] = useState<readonly string[]>([]);
  const elHavada = useCeza(priv, clock);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);

  const damga = pub.oduller.at(-1)?.tur === pub.tur ? pub.oduller.at(-1) : undefined;
  const n = pub.taslar[0];
  useSesler(pub.cekilen, pub.oduller.length, priv?.n ?? 0);

  const koy = (no: number, sayi: number) => {
    if (elHavada !== null || pub.phase !== 'cek') return;
    dispatch({ t: 'koy', no, sayi });
    // Only a number that is lying there for all to see is certain; the others wait for an answer.
    if (!pub.taslar.includes(sayi)) return;
    playTick();
    const key = `${no}.${sayi}`;
    setKonan((k) => [...k, key]);
    const t = setTimeout(() => {
      timers.current.delete(t);
      setKonan((k) => k.filter((x) => x !== key));
    }, BEKLE_MS);
    timers.current.add(t);
  };

  // Someone without cards looks over the shoulder of whoever is closest.
  const bakilan = oynuyor ? ben : enYakin(pub);
  const asama = Math.min(asamaOf(pub), 2);
  const durum =
    elHavada !== null
      ? `${elHavada} daha çıkmadı, elin 3 saniye havada`
      : pub.phase === 'karma'
        ? 'Torba karışıyor…'
        : pub.arama
          ? 'Torba bitti! Kaçırdığın sayı varsa şimdi kapat.'
          : me === ''
            ? `En yakın: ${bakilan?.ad ?? ''}`
          : !oynuyor
            ? `${bakilan ? `${bakilan.ad} oynuyor. ` : ''}Bir sonraki elde sen de kart al.`
            : pub.oduller.length === 3
              ? 'Tombala yapıldı!'
              : `${kalan(ben, asama)} sayı kaldı: ${ADLAR[asama]?.toLocaleLowerCase('tr') ?? ''}`;

  return (
    <>
      <div className="tombala__ust">
        <div className="tombala__torba">
          <Cizim id="kese" box="0 0 120 128" className={`tombala__kese ${pub.phase === 'karma' ? 'tombala__kese--karma' : ''}`} />
          {n !== undefined ? <Tas key={pub.cekilen} n={n} className="tombala__tas" /> : <span className="tombala__tas-yeri" />}
          <span className="tombala__onceki">
            <span className="tombala__onceki-ad">Önceki iki taş</span>
            <span className="tombala__onceki-tas">
              {pub.taslar.slice(1).map((x) => (
                <Tas key={x} n={x} />
              ))}
            </span>
            <span className="tombala__onceki-ad">
              {pub.cekilen > 0 ? `${pub.cekilen}. taş, torbada ${90 - pub.cekilen} kaldı` : ''}
            </span>
          </span>
          <span className="sr-only" role="status">
            {n !== undefined ? `Çekilen taş ${n}` : ''}
          </span>
        </div>
        <Oduller pub={pub} />
      </div>
      <p className={`tombala__durum ${elHavada !== null ? 'tombala__durum--kotu' : ''}`} role="status">
        {durum}
      </p>
      <div className="relative">
        {bakilan ? (
          <Kartlar
            kartlar={bakilan.kartlar}
            isaretler={bakilan.isaretler}
            konan={oynuyor ? konan : []}
            titre={elHavada}
            {...(oynuyor ? { onKoy: koy } : {})}
          />
        ) : null}
        {damga ? (
          <div key={pub.oduller.length} className="tombala__damga" role="status">
            <span className="tombala__damga-ic">
              <b>{DAMGALAR[pub.oduller.length - 1]}</b>
              <span>
                <ParaIcon size={22} />
                {adlar(damga.kim)}, {damga.kim.length > 1 ? 'kişi başı ' : ''}
                {damga.pul} {para.kisa}
              </span>
            </span>
          </div>
        ) : null}
      </div>
    </>
  );
}

function enYakin(pub: TombalaPublic): Oyuncu | undefined {
  const asama = asamaOf(pub);
  return pub.oyuncular.filter((o) => o.kartlar.length > 0).sort((a, b) => kalan(a, asama) - kalan(b, asama))[0];
}

/** The number my hand hangs in the air for, or null. */
function useCeza(priv: TombalaPrivate, clock: Clock): number | null {
  const [bitti, setBitti] = useState(priv !== null && priv.kadar <= clock.now() ? priv.n : 0);
  const n = priv?.n ?? 0;
  const kadar = priv?.kadar ?? 0;
  useEffect(() => {
    if (n === 0 || n <= bitti) return;
    const t = setTimeout(() => setBitti(n), Math.max(0, kadar - clock.now()));
    return () => clearTimeout(t);
  }, [n, kadar, bitti, clock]);
  return priv !== null && n > bitti ? priv.sayi : null;
}

function useSesler(cekilen: number, odul: number, ceza: number) {
  const son = useRef({ cekilen, odul, ceza });
  useEffect(() => {
    const once = son.current;
    son.current = { cekilen, odul, ceza };
    if (ceza > once.ceza) playWrong();
    if (odul > once.odul) (odul === 3 ? playFanfare : playIkram)();
    else if (cekilen > once.cekilen) playTas();
  }, [cekilen, odul, ceza]);
}

function Kartlar({ kartlar, isaretler, konan = [], titre = null, onKoy }: { kartlar: readonly number[]; isaretler: readonly number[]; konan?: readonly string[]; titre?: number | null; onKoy?(no: number, sayi: number): void }) {
  return (
    <div className="tombala__kartlar">
      {kartlar.map((no, i) => {
        const kart = kartOf(no);
        if (!kart) return null;
        const isaret = kart.sayilar.reduce((m, n, bit) => (konan.includes(`${no}.${n}`) ? m | (1 << bit) : m), isaretler[i] ?? 0);
        return (
          <div key={no} role="group" aria-label={`${no} numaralı kart`}>
            <TombalaKarti kart={kart} isaret={isaret} titre={titre} {...(onKoy ? { onKoy: (n: number) => onKoy(no, n) } : {})} />
          </div>
        );
      })}
    </div>
  );
}

function Oduller({ pub }: { pub: TombalaPublic }) {
  const sirada = asamaOf(pub);
  return (
    <ol className="tombala__oduller">
      {ADLAR.map((ad, i) => {
        const odul = pub.oduller[i];
        return (
          <li key={ad} className={i === sirada ? 'tombala__odul tombala__odul--sirada' : odul ? 'tombala__odul tombala__odul--verildi' : 'tombala__odul'}>
            <span className="min-w-0">
              <b>{ad}</b>
              <span className="tombala__odul-kim">{odul ? adlar(odul.kim) : i === sirada ? 'sırada' : 'bekliyor'}</span>
            </span>
            <span className="tombala__odul-pul">
              <ParaIcon size={20} />
              {pub.paylar[i] ?? 0}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* ---- The end ---- */

/** Under the points of the finished game: who won what, what I missed, and whether the bag was fair. */
export function TombalaSummary({ pub, me = '' }: { pub: TombalaPublic; me?: string }) {
  const para = usePara();
  const dogru = useTorbaDenetimi(pub);
  const ben = oyuncuOf(pub, me);
  const verdim = (ben?.kartlar.length ?? 0) * KART_PULU;
  const kacan = [...new Set((ben?.kartlar ?? []).flatMap((no, i) => kartOf(no)?.sayilar.filter((n, bit) => ((ben?.isaretler[i] ?? 0) & (1 << bit)) === 0 && pub.acik?.sira.includes(n)) ?? []))].sort((a, b) => a - b);
  // Stopped while the cards were still on sale: nothing was paid.
  if (pub.pot === 0) return null;
  return (
    <Ortu>
      <div className="tombala__pano">
      <div role="status">
        {pub.son === 'yarim' ? <p>Oyun erken bitti, ortada kalan {para.kisa} geri ödendi.</p> : verdim > 0 ? <p className="font-bold">{`${verdim} ${para.kisa} verdin, ${kazanc(pub, me)} ${para.kisa} kazandın.`}</p> : null}
        {pub.son === 'torba' ? <p>Torba bitti, tamamlayan çıkmadı: ödül en dolu kartın.</p> : null}
      </div>
      {pub.oduller.length > 0 ? (
        <ol className="tombala__liste">
          {pub.oduller.map((o, i) => (
            <li key={i}>
              <span>
                <b>{ADLAR[i]}</b>
                {adlar(o.kim)}
              </span>
              <span className="tombala__odul-pul">
                <ParaIcon size={26} />
                {o.pul}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
      {verdim > 0 && pub.son !== 'yarim' ? (
        <section className="tombala__kacan" aria-labelledby="tombala-kacan">
          <h3 id="tombala-kacan" className="text-lead">
            Gözünden kaçanlar
          </h3>
          {kacan.length === 0 ? (
            <p>Hiç yok, gözün keskin.</p>
          ) : (
            <>
              <p>Bunlar çekildi, kartında vardı, kapatmadın.</p>
              <div className="flex flex-wrap gap-2">
                {kacan.map((n) => (
                  <Tas key={n} n={n} />
                ))}
              </div>
            </>
          )}
        </section>
      ) : null}
      {dogru !== null ? <p className={dogru ? 'text-small' : 'tavla__durum tavla__durum--kotu'}>{dogru ? 'Torba denetlendi: taşlar, herkesin birlikte karıştırdığı sırayla çıktı.' : 'Torba tutmuyor: çekilen taşlar, birlikte karıştırılan sırada değil.'}</p> : null}
      </div>
    </Ortu>
  );
}

export function TombalaStageScreen({ pub, players, clock }: StageScreenProps<TombalaPublic>) {
  return (
    <div className="tombala-masa tombala-masa--tv">
      <Yakinlar pub={pub} me="" players={players} />
      <Ortu>{pub.phase === 'sec' ? <KartSec pub={pub} me="" dispatch={() => undefined} /> : <Oyun pub={pub} priv={null} me="" dispatch={() => undefined} clock={clock} />}</Ortu>
    </div>
  );
}
