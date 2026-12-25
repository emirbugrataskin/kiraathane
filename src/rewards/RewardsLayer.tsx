import { useEffect, useRef, useState } from 'react';
import { playFanfare, playIkram, playPul } from '../app/sound';
import type { PlayerId } from '../games/types';
import type { PublicPlayer, PublicRoomState } from '../room/types';
import { Avatar } from '../ui/Avatar';
import { IkramArt, KupaArt, SimitArt } from './art';
import { usePara } from './para';
import { ParaIcon } from './paraUi';
import { findIkram, KUPALAR, type KupaId } from './catalog';
import { parseLedger, type LedgerEvent } from './rules';
import { KESE_BUTTON_ID } from './ui';
import { useKese } from './useKese';

type Show =
  | { key: string; kind: 'ikram'; from: PublicPlayer | undefined; to: PublicPlayer | undefined; event: Extract<LedgerEvent, { t: 'ikram' }> }
  | { key: string; kind: 'pul'; pul: number; place?: number }
  | { key: string; kind: 'turnuva'; event: Extract<LedgerEvent, { t: 'turnuva' }> };

const SHOW_MS: Record<Show['kind'], number> = { ikram: 3600, pul: 2200, turnuva: 11000 };
/** At most this many treat cards at once; an older one makes room for a newer one. */
const MAX_TOASTS = 3;

type IkramShow = Extract<Show, { kind: 'ikram' }>;

/**
 * Everything the table's ledger sets off on this screen: a player's kese picks up its pul and
 * treats, and everyone (the TV too) sees treats fly in and the tournament ceremony. Treats are
 * small cards in the corner that never cover the game or wait for each other; pul and the
 * ceremony still take their turn in the middle. Entries that
 * were already in the ledger when this screen opened update the kese but are not replayed.
 */
export function RewardsLayer({ pub, me, stage = false }: { pub: PublicRoomState; me: PlayerId; stage?: boolean }) {
  const open = useKese((s) => s.open);
  const apply = useKese((s) => s.apply);
  const baseline = useRef<number | null>(null);
  const [queue, setQueue] = useState<Show[]>([]);
  const [toasts, setToasts] = useState<IkramShow[]>([]);
  const ledger = parseLedger(pub.ledger);
  const lastN = ledger.at(-1)?.n ?? 0;
  const tableId = pub.tableId ?? pub.code;

  useEffect(() => {
    if (!stage) open(me);
  }, [open, me, stage]);

  useEffect(() => {
    const events = parseLedger(pub.ledger);
    const nameOf = (id: PlayerId) => pub.players.find((p) => p.id === id)?.name ?? 'Biri';
    const fresh = stage ? [] : apply(tableId, events, nameOf);
    if (baseline.current === null) {
      baseline.current = lastN;
      return;
    }
    const since = baseline.current;
    baseline.current = Math.max(since, lastN);
    const shows: Show[] = [];
    const treats: IkramShow[] = [];
    for (const event of events) {
      if (event.n <= since) continue;
      const key = `${tableId}#${event.n}`;
      if (event.t === 'ikram') {
        treats.push({ key, kind: 'ikram', event, from: pub.players.find((p) => p.id === event.from), to: pub.players.find((p) => p.id === event.to) });
      } else if (event.t === 'turnuva') {
        shows.push({ key, kind: 'turnuva', event });
      } else {
        const mine = fresh.find((f) => f.event.n === event.n);
        // While tiles are being drawn nothing may cover the cards: a çinko only sounds.
        if (mine && mine.change.pul > 0 && event.t === 'pot' && (event.ne === 'cinko' || event.ne === 'ikinci')) playPul();
        else if (mine && mine.change.pul > 0) shows.push({ key, kind: 'pul', pul: mine.change.pul, place: mine.change.place });
      }
    }
    if (shows.length === 0 && treats.length === 0) return;
    const t = setTimeout(() => {
      if (shows.length > 0) setQueue((q) => [...q, ...shows].slice(-8));
      if (treats.length > 0) {
        playIkram();
        setToasts((list) => [...list, ...treats].slice(-MAX_TOASTS));
      }
    }, 0);
    return () => clearTimeout(t);
    // The ledger only grows: its last number is enough to know when to look again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastN, tableId]);

  const current = queue[0];
  useEffect(() => {
    if (!current) return;
    if (current.kind === 'pul') playPul();
    if (current.kind === 'turnuva') playFanfare();
    if (current.kind === 'turnuva') return; // stays until closed or its time is up, see below
    const t = setTimeout(() => setQueue((q) => q.slice(1)), SHOW_MS[current.kind]);
    return () => clearTimeout(t);
  }, [current]);

  useEffect(() => {
    if (current?.kind !== 'turnuva') return;
    const t = setTimeout(() => setQueue((q) => q.slice(1)), SHOW_MS.turnuva);
    return () => clearTimeout(t);
  }, [current]);

  const next = () => setQueue((q) => q.slice(1));
  const drop = (key: string) => setToasts((list) => list.filter((x) => x.key !== key));
  return (
    <>
      {toasts.length > 0 ? (
        <ol className={`ikram-toasts ${stage ? 'ikram-toasts--stage' : ''}`} aria-live="polite">
          {toasts.map((t) => (
            <IkramToast key={t.key} show={t} me={me} stage={stage} onDone={() => drop(t.key)} />
          ))}
        </ol>
      ) : null}
      {current?.kind === 'ikram' ? null : current?.kind === 'pul' ? (
        <PulBurst key={current.key} pul={current.pul} place={current.place} />
      ) : current?.kind === 'turnuva' ? (
        <Ceremony key={current.key} event={current.event} players={pub.players} me={me} stage={stage} onClose={next} />
      ) : null}
    </>
  );
}

/**
 * One treat on its way: the glass (or simit…) drops onto a little card in the corner with a
 * bounce, steams for a moment and leaves. Nothing behind it is covered or blocked; a treat for
 * you gets a gold card and a bigger drop.
 */
function IkramToast({ show, me, stage, onDone }: { show: IkramShow; me: PlayerId; stage: boolean; onDone(): void }) {
  const item = findIkram(show.event.item);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const t = setTimeout(() => done.current(), SHOW_MS.ikram);
    return () => clearTimeout(t);
  }, []);
  if (!item) return null;
  const mine = show.event.to === me;
  const from = show.from?.name ?? 'Biri';
  const to = show.to?.name ?? 'birine';
  const art = stage ? 72 : mine ? 64 : 48;
  return (
    <li className={`ikram-toast ${mine ? 'ikram-toast--mine' : ''}`} style={{ ['--ikram-ms' as string]: `${SHOW_MS.ikram}ms` }}>
      <span className="ikram-toast__art" aria-hidden="true">
        <IkramArt id={item.id} size={art} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="flex items-center gap-2">
          {show.from ? <Avatar name={show.from.name} color={show.from.color} size={stage ? 32 : 22} /> : null}
          <span className="truncate font-display font-bold">{from}</span>
        </span>
        <span className={stage ? 'text-lead' : 'text-small'}>
          {mine ? (
            <>
              <strong>sana</strong> {item.accusative} ısmarladı!
            </>
          ) : (
            <>
              {to} için {item.accusative} ısmarladı
            </>
          )}
        </span>
      </span>
    </li>
  );
}

/** "+10 çay pulu" (or telve, çekirdek): tokens burst from the middle and fly into the kese in the header. */
function PulBurst({ pul, place }: { pul: number; place?: number }) {
  const [target] = useState(() => {
    const el = typeof document !== 'undefined' ? document.getElementById(KESE_BUTTON_ID) : null;
    const r = el?.getBoundingClientRect();
    const cx = typeof window !== 'undefined' ? window.innerWidth / 2 : 0;
    const cy = typeof window !== 'undefined' ? window.innerHeight / 2 : 0;
    return r ? { dx: r.left + r.width / 2 - cx, dy: r.top + r.height / 2 - cy } : { dx: cx * 0.8, dy: -cy * 0.9 };
  });
  const para = usePara();
  const stamps = Math.min(10, Math.max(3, pul));
  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center" role="status" aria-live="polite">
      {Array.from({ length: stamps }, (_, i) => (
        <span
          key={i}
          className="absolute animate-pul-fly"
          style={{
            ['--dx' as string]: `${target.dx + (i % 3) * 6}px`,
            ['--dy' as string]: `${target.dy}px`,
            ['--spin' as string]: `${(i % 2 ? 1 : -1) * (30 + i * 12)}deg`,
            animationDelay: `${0.25 + i * 0.07}s`,
          }}
        >
          <ParaIcon size={44} />
        </span>
      ))}
      <p className="ground-inverse flex animate-pop items-center gap-3 rounded-full px-6 py-3 font-display text-h3">
        <span className="num">+{pul}</span> {para.ad}
        {place && place <= 3 ? <span className="text-small text-[var(--muted)]">{place}. oldun</span> : null}
      </p>
    </div>
  );
}

const PODIUM: { place: 1 | 2 | 3; height: string; order: string; delay: number }[] = [
  { place: 2, height: '58%', order: 'order-1', delay: 0.5 },
  { place: 1, height: '82%', order: 'order-2', delay: 0.9 },
  { place: 3, height: '40%', order: 'order-3', delay: 0.2 },
];

/** Deterministic confetti of pul, simit and tea for the ceremony. */
const CONFETTI = Array.from({ length: 26 }, (_, i) => {
  const a = Math.sin(i * 12.9898) * 43758.5453;
  const f = a - Math.floor(a);
  return { left: (i * 37 + f * 23) % 100, delay: 0.6 + f * 2.4, size: 26 + Math.round(f * 22), spin: Math.round(f * 300 - 150), kind: i % 3 };
});

function Ceremony({ event, players, me, stage, onClose }: { event: Extract<LedgerEvent, { t: 'turnuva' }>; players: PublicPlayer[]; me: PlayerId; stage: boolean; onClose(): void }) {
  const byPlace = (place: number) =>
    Object.entries(event.place)
      .filter(([, p]) => p === place)
      .map(([id]) => ({ id, player: players.find((pl) => pl.id === id), kupa: event.kupa[id] as KupaId | undefined }));
  const champions = byPlace(1);
  const champ = champions.map((c) => c.player?.name ?? '?').join(' ve ');
  const myKupa = event.kupa[me];
  const myPul = event.pul[me];
  const size = stage ? 140 : 104;
  const para = usePara();

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-bg px-6" role="dialog" aria-modal="true" aria-labelledby="ceremony-title">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {CONFETTI.map((c, i) => (
          <span key={i} className="absolute top-0 animate-fall" style={{ left: `${c.left}%`, animationDelay: `${c.delay}s`, ['--spin' as string]: `${c.spin}deg` }}>
            {c.kind === 0 ? <ParaIcon size={c.size} /> : c.kind === 1 ? <SimitArt size={c.size} /> : <IkramArt id="cay" size={c.size} />}
          </span>
        ))}
      </div>

      <div className="relative flex w-full max-w-[880px] animate-enter flex-col items-center gap-8 text-center">
        <p className="label">
          <span className="num">{event.games}</span> oyunluk turnuva bitti
        </p>
        <h1 id="ceremony-title" className={stage ? 'text-tv' : 'text-h1'}>
          Şampiyon: {champ}
        </h1>

        <div className={`flex w-full items-end justify-center gap-3 sm:gap-6 ${stage ? 'h-[46vh]' : 'h-[40vh] min-h-[280px]'}`}>
          {PODIUM.map(({ place, height, order, delay }) => {
            const who = byPlace(place);
            const kupa = KUPALAR.find((k) => k.place === place);
            if (who.length === 0 || !kupa) return <div key={place} className={`flex-1 ${order}`} />;
            return (
              <div key={place} className={`flex h-full max-w-[260px] flex-1 flex-col items-center justify-end ${order}`}>
                <div className="flex animate-drop flex-col items-center gap-2" style={{ animationDelay: `${delay + 0.6}s` }}>
                  <KupaArt id={kupa.id} size={size} shine={place === 1} />
                  <div className="flex flex-wrap justify-center gap-1">
                    {who.map((w) => (w.player ? <Avatar key={w.id} name={w.player.name} color={w.player.color} size={stage ? 48 : 36} /> : null))}
                  </div>
                  <span className={`max-w-full truncate font-medium ${stage ? 'text-h3' : ''}`}>{who.map((w) => w.player?.name ?? '?').join(', ')}</span>
                </div>
                <div
                  className={`mt-3 flex w-full origin-bottom animate-rise flex-col items-center justify-start gap-1 rounded-t-md pt-4 ${place === 1 ? 'ground-inverse' : 'bg-surface'}`}
                  style={{ height, animationDelay: `${delay}s` }}
                >
                  <span className={`num ${stage ? 'text-tv' : 'text-h2'}`}>{place}</span>
                  <span className="px-2 text-small text-[var(--muted)]">{kupa.name}</span>
                  <span className="text-small text-[var(--muted)]">
                    +<span className="num">{kupa.pul}</span> {para.kisa}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {!stage ? (
          <div className="flex flex-col items-center gap-4">
            <p className="text-lead">
              {myKupa
                ? `${KUPALAR.find((k) => k.id === myKupa)?.name ?? 'Kupa'} kupa rafına kondu, kesene ${myPul ?? 0} ${para.kisa} girdi.`
                : 'Bu sefer kupa yok; bir sonraki turnuvada kara tahta sıfırdan başlıyor.'}
            </p>
            <button type="button" className="btn btn--primary" onClick={onClose} autoFocus>
              Masaya dön
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
