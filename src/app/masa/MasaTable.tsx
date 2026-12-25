import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { findGame } from '../../games/registry';
import type { Clock } from '../../games/types';
import { IkramArt } from '../../rewards/art';
import type { IkramId } from '../../rewards/catalog';
import { lafGroups, lafText, takesNumber, type LafGrubu } from '../../room/laflar';
import { hasFreeSeat, isSeated, isSoz, type MasaState } from '../../room/masa';
import type { PublicPlayer, PublicRoomState, RoomApi, RoomView } from '../../room/types';
import { Avatar } from '../../ui/Avatar';
import { Countdown, StillClock } from '../../ui/Countdown';
import { DrinkCup } from '../../ui/cups';
import { IconEye, IconX } from '../../ui/icons';
import { Mascot } from '../../ui/Mascot';
import { Waiting } from '../../ui/Waiting';
import { useGameClock } from '../clock';
import { CopyLinkButton } from '../room/CopyLinkButton';
import { LaunchCountdown } from '../room/LaunchCountdown';
import { QrJoinToggle } from '../room/QrJoin';
import { toPlayerInfos } from '../room/shared';
import { playLaf } from '../sound';
import { useAnnounce } from '../useSalon';
import { Balon } from './Balon';
import { ChatLog, IkramRow, LafKutusu, Laflar } from './Chat';
import { cameToWatch } from './links';
import { MasaOver } from './MasaOver';
import { Rules } from './Rules';
import { useSay, type Say } from './useSay';

/** The last move is seen on the board for this long before the result takes its place. */
const LAST_LOOK_MS = 1900;

/** A sit-down table: the two players facing each other over the board, lines to say and treats beside it. */
export function MasaTable({ view, api }: { view: RoomView; api: RoomApi }) {
  useAnnounce(view);
  const clock = useGameClock(view);
  const navigate = useNavigate();
  const pub = view.pub;
  const masa = pub?.masa;
  const me = view.me;
  const known = pub?.players.some((p) => p.id === me) === true;
  const seated = masa ? isSeated(masa, me) : false;
  const free = masa ? hasFreeSeat(masa) : false;
  const finished = pub?.game?.finished === true;
  const [leaving, setLeaving] = useState(false);
  const [resultFor, setResultFor] = useState(finished);

  // Whoever opens a table's link takes the free chair, once; standing up later stays standing.
  const tried = useRef(false);
  useEffect(() => {
    if (tried.current || !known || !masa || masa.closed) return;
    tried.current = true;
    if (!seated && free && !cameToWatch(window.location.hash)) api.masa({ k: 'otur' });
  }, [known, masa, seated, free, api]);

  useEffect(() => {
    const t = setTimeout(() => setResultFor(finished), finished ? LAST_LOOK_MS : 0);
    return () => clearTimeout(t);
  }, [finished]);

  // Leave only once the host has heard it, so a tea that was lost still gets paid.
  const gone = leaving && (view.role === 'host' ? masa?.closed === true : !seated);
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => void navigate('/salon'), gone ? 250 : 2500);
    return () => clearTimeout(t);
  }, [leaving, gone, navigate]);

  if (!pub || !masa) return null;
  if (masa.closed && !leaving) {
    return (
      <Waiting title="Masa kapandı">
        <p>Masa sahibi kalktı, bu masa toplandı.</p>
        <p className="mt-4">
          <Link to="/salon" className="btn btn--primary">
            Salona dön
          </Link>
        </p>
      </Waiting>
    );
  }
  if (!known) {
    return (
      <Waiting title="Masanın etrafı dolu">
        <p>Bu masada oturacak ya da izleyecek yer kalmadı. Biri ayrılınca kendiliğinden içeri girersin.</p>
        <p className="mt-4">
          <Link to="/salon" className="link">
            Başka masalara bak
          </Link>
        </p>
      </Waiting>
    );
  }

  const module = findGame(pub.selectedGameId);
  const spec = module?.masa;
  if (!module || !spec) return <Waiting title="Bu oyun açılamadı">Sayfayı yenile. Sorun sürerse salondan yeni bir masa kur.</Waiting>;

  const game = pub.game;
  const launching = game?.launchAt !== undefined;
  const playing = game !== null && !game.finished;
  const Screen = module.PlayerScreen;
  const Mini = spec.Mini;
  const person = (id: string | null) => pub.players.find((p) => p.id === id) ?? null;
  const mySeat = Math.max(0, masa.seats.indexOf(me));
  // Round the table starting from my own chair, so I always sit at the near side.
  const around = masa.seats.map((_, i) => masa.seats[(mySeat + i) % masa.seats.length] ?? null);
  const rivals = around.slice(1);
  const acik = masa.acik !== undefined;
  // Play goes counter-clockwise: the next player sits on my right.
  if (rivals.length > 1 && !acik) rivals.reverse();
  const turn = playing && game.pub !== null && !launching ? spec.turn(game.pub) : null;
  const deadline = playing && game.pub !== null && game.pausedAt === null ? (module.status?.(game.pub).deadline ?? null) : null;
  const awayPlayer = playing && !acik ? masa.seats.map(person).find((p) => p && !p.online) : undefined;
  const empty = masa.seats.filter((id) => id === null).length;
  const watchers = pub.players.filter((p) => p.online && !masa.seats.includes(p.id));

  const said = (test: (by: string) => boolean) => masa.chat.filter(isSoz).filter((l) => test(l.by)).at(-1);
  const drinkOf = (id: string | null | undefined) => (id ? pub.drinks?.[id] : undefined) ?? 'cay';
  const nextTable = said((by) => !masa.seats.includes(by));
  // At an open table not everybody has a strip in sight, and on a phone the strips are too small.
  const anyone = acik ? said((by) => by !== me) : nextTable;
  const fromNextTable = <Balon line={nextTable} drink={drinkOf(nextTable?.by)} withName />;
  const forPhone = acik ? <Balon line={anyone} drink={drinkOf(anyone?.by)} withName /> : fromNextTable;
  const groups = lafGroups(seated, game === null ? 'bekle' : finished ? 'bitti' : 'oyun', module);

  const strip = (id: string | null, near: boolean, i = 0) => (
    <Strip
      key={id ?? `bos${i}`}
      player={person(id)}
      near={near}
      line={id !== null && game?.pub ? spec.line(game.pub, id, me) : ''}
      turn={(turn !== null && turn === id) || (playing && id !== null && spec.sicak?.(game.pub, id) === true)}
      deadline={turn === id ? deadline : null}
      left={id !== null && game?.pub ? (spec.left?.(game.pub, id) ?? null) : null}
      clock={clock}
      drink={<DrinkCup drink={drinkOf(id)} />}
      balon={id === null ? null : <Balon line={said((by) => by === id)} drink={drinkOf(id)} showOld={game === null} />}
      treats={treatsOf(masa, person(id)?.name)}
      score={id !== null && pub.session.gamesPlayed > 0 ? (pub.session.totals[id] ?? 0) : null}
    />
  );

  const showResult = game !== null && finished && resultFor;
  const leave = () => {
    setLeaving(true);
    if (api.host) api.host.closeTable();
    else api.masa({ k: 'kalk' });
  };

  return (
    <div className="masa">
      <section className={`masa__oyun ${acik ? 'masa__oyun--acik' : rivals.length > 1 ? 'masa__oyun--dort' : ''}`} aria-label={module.title}>
        {acik ? (
          <Kalabalik ids={(game?.pub ? (spec.yakin?.(game.pub) ?? []) : []).filter((id) => id !== me && masa.seats.includes(id))} strip={(id) => strip(id, false)} />
        ) : (
          <div className="masa__karsi">{rivals.map((id, i) => strip(id, false, i))}</div>
        )}
        <div className="masa__ben">{acik && !seated ? null : strip(around[0] ?? null, true)}</div>

        <div className="masa__orta">
          {showResult && game.pub !== null && !acik ? (
            <MasaOver pub={pub} masa={masa} me={me} spec={spec} title={module.title} api={api} />
          ) : (
            <div className="ortu masa__ortu">
              {awayPlayer ? (
                <p className="masa__bekle" role="status">
                  <b>{awayPlayer.name}</b> bağlantısını kaybetti. Oyun durdu, sandalyesi iki dakika tutuluyor.
                </p>
              ) : null}
              <div className="masa__tahta" inert={game?.pausedAt != null || !view.hostOnline}>
                {game && game.pub !== null ? (
                  <Screen pub={game.pub} priv={view.priv ?? null} me={me} players={toPlayerInfos(pub)} dispatch={api.dispatchGame} clock={clock} />
                ) : (
                  <Mini />
                )}
              </div>
              {acik ? <AcikAlt pub={pub} masa={masa} me={me} finished={finished} open={game?.pub != null && spec.kapida?.(game.pub) === true} api={api} /> : null}
              {game === null && !acik ? (
                <div className="masa__davet">
                  <Mascot size={84} mood="dusunuyor" />
                  <div className="flex flex-col gap-2">
                    <p className="font-display text-lead font-bold">{!free ? 'Masa hazırlanıyor' : empty > 1 ? `${empty} kişi bekleniyor` : 'Rakip bekleniyor'}</p>
                    {free ? (
                      <>
                        <p className="text-small">{masa.listed ? 'Masan Salon’da görünüyor. İstersen birini de sen çağır.' : 'Masa gizli: bağlantıyı rakibine yolla.'}</p>
                        <div className="btn-row">
                          <CopyLinkButton code={pub.code} signKey={pub.hostSignKey} small />
                          <QrJoinToggle code={pub.code} signKey={pub.hostSignKey} />
                        </div>
                      </>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>

        <div className="masa__alt">
          <div className="masa__yan">
            {fromNextTable}
            <Watchers watchers={watchers} me={me} queue={masa.queue} />
          </div>
          <div className="btn-row">
            {!seated && free && masa.queue.length === 0 ? (
              <button type="button" className="btn btn--primary" onClick={() => api.masa({ k: 'otur' })}>
                Boş sandalyeye otur
              </button>
            ) : null}
            {!seated && !free ? (
              <button type="button" className="btn masa-btn masa-btn--quiet" aria-pressed={masa.queue.includes(me)} onClick={() => api.masa({ k: 'sira', on: !masa.queue.includes(me) })}>
                {masa.queue.includes(me) ? 'Sıradan çık' : 'Sıradaki benim'}
              </button>
            ) : null}
            <LeaveButton refund={acik && playing} stakes={acik ? playing && spec.oynuyor?.(game.pub, me) === true : playing} seated={seated} host={api.host !== null} busy={leaving} onLeave={seated || api.host ? leave : () => void navigate('/salon')} />
          </div>
          <Rules game={module} />
        </div>
      </section>

      <ChatPanel masa={masa} players={pub.players} me={me} groups={groups} seated={seated} api={api} aside={forPhone} sorulacak={playing && game.pub !== null ? (spec.sorulacak?.(game.pub, me) ?? []) : []} />

      {launching && game?.launchAt !== undefined ? <LaunchCountdown launchAt={game.launchAt} clockOffset={view.clockOffset} title={module.title} /> : null}
    </div>
  );
}

function treatsOf(masa: MasaState, name: string | undefined): { n: number; item: IkramId }[] {
  return masa.chat.flatMap((l) => (l.t === 'ikram' && l.to === name ? [{ n: l.n, item: l.item }] : [])).slice(-3);
}

/** How many strips an open table shows before "+N kişi". */
const GORUNEN = 4;

/** Everybody else at an open table: the closest to winning first, the rest behind a button. */
function Kalabalik({ ids, strip }: { ids: string[]; strip(id: string): ReactNode }) {
  const [all, setAll] = useState(false);
  const many = ids.length > GORUNEN + 1;
  const shown = many && !all ? ids.slice(0, GORUNEN) : ids;
  if (ids.length === 0) return null;
  return (
    <div className="masa__karsi">
      {shown.map(strip)}
      {many ? (
        <button type="button" className="serit serit--kalan" aria-expanded={all} onClick={() => setAll(!all)}>
          <span className="min-w-0">
            <span className="serit__ad">{all ? 'Kapat' : `+${ids.length - GORUNEN}`}</span>
            <span className="serit__alt">{all ? 'en yakınlar' : 'kişi daha'}</span>
          </span>
        </button>
      ) : null}
    </div>
  );
}

/** Under an open table: the invitation while cards are on sale, the next game when one is over. */
function AcikAlt({ pub, masa, me, finished, open, api }: { pub: PublicRoomState; masa: MasaState; me: string; finished: boolean; open: boolean; api: RoomApi }) {
  const nameOf = (id: string) => pub.players.find((p) => p.id === id)?.name ?? 'Biri';
  if (finished && isSeated(masa, me)) {
    const host = pub.hostId === me;
    const isteyen = masa.again.filter((id) => id !== me).map(nameOf);
    const asked = masa.again.includes(me);
    return (
      <div className="masa__davet flex-wrap justify-center">
        {isteyen.length > 0 ? <p className="font-bold">{isteyen.join(', ')} bir el daha istiyor.</p> : null}
        <button type="button" className="btn btn--primary" disabled={asked} onClick={() => api.masa({ k: 'rovans' })}>
          {host ? 'Yeni el kur' : asked ? `${nameOf(pub.hostId)} yeni eli kuracak…` : 'Bir el daha'}
        </button>
      </div>
    );
  }
  if (!open || !hasFreeSeat(masa)) return null;
  return (
    <div className="masa__davet">
      <div className="flex w-full flex-wrap items-center justify-between gap-2">
        <p className="text-small">{masa.listed ? 'Masan Salon’da görünüyor. Kart satışı kapanana kadar gelen herkes oynar.' : 'Masa gizli: bağlantıyı yolladığın herkes oynar.'}</p>
        <div className="btn-row">
          <CopyLinkButton code={pub.code} signKey={pub.hostSignKey} small />
          <QrJoinToggle code={pub.code} signKey={pub.hostSignKey} />
        </div>
      </div>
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

/** One side of the table: who sits there, what they drink, how it stands, and whose turn it is. */
function Strip({
  player,
  near,
  line,
  turn,
  deadline,
  left,
  clock,
  drink,
  treats,
  balon,
  score,
}: {
  player: PublicPlayer | null;
  near: boolean;
  line: string;
  turn: boolean;
  deadline: number | null;
  /** Set when each player has a clock of their own; it shows on both strips. */
  left: number | null;
  clock: Clock;
  drink: ReactNode;
  treats: { n: number; item: IkramId }[];
  /** What they just said, over their name for a moment. */
  balon: ReactNode;
  score: number | null;
}) {
  if (!player) {
    return (
      <div className="serit serit--bos">
        <span className="koltuk__bos" aria-hidden="true">
          +
        </span>
        <span className="font-medium">Boş sandalye</span>
      </div>
    );
  }
  return (
    <div className={`serit ${turn ? 'serit--sira' : ''}`} aria-current={turn ? 'true' : undefined}>
      <span className="koltuk__yuz">
        <Avatar name={player.name} color={player.color} size={40} dim={!player.online} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="serit__ad">{player.name}</span>
        <span className="serit__alt" role={near ? 'status' : undefined}>
          {player.online ? line : 'Bağlantısı koptu'}
        </span>
      </span>
      {deadline !== null ? <Countdown deadline={deadline} clock={clock} long={left !== null} className="serit__sure" /> : left !== null ? <StillClock ms={left} className="serit__sure" /> : null}
      <span className="serit__ikram" aria-hidden="true">
        <span className="block h-9 w-7">{drink}</span>
        {treats.map((t) => (
          <span key={t.n} className="serit__gelen">
            <IkramArt id={t.item} size={30} />
          </span>
        ))}
      </span>
      {score !== null ? (
        <span className="serit__skor">
          <span className="sr-only">Kazandığı el: </span>
          {score}
        </span>
      ) : null}
      {balon}
    </div>
  );
}

function Watchers({ watchers, me, queue }: { watchers: PublicPlayer[]; me: string; queue: string[] }) {
  if (watchers.length === 0) return <span />;
  const names = watchers.map((w) => (w.id === me ? 'sen' : w.name) + (queue.includes(w.id) ? ' (sırada)' : ''));
  return (
    <p className="flex min-w-0 items-center gap-2 text-small text-muted">
      <IconEye className="shrink-0" />
      <span>Yan masadan izleyen: {names.join(', ')}</span>
    </p>
  );
}

/** Standing up during a game loses it, so that asks once more. */
function LeaveButton({ seated, host, stakes, refund, busy, onLeave }: { seated: boolean; host: boolean; stakes: boolean; refund: boolean; busy: boolean; onLeave(): void }) {
  const [asking, setAsking] = useState(false);
  const warn = refund && host ? 'Kalkarsan masa toplanır, ortada kalan geri ödenir.' : refund && stakes ? 'Kalkarsan kartların yanar.' : seated && stakes ? 'Kalkarsan bu eli kaybedersin.' : host ? 'Kalkarsan masa toplanır.' : null;
  if (asking && warn) {
    return (
      <span className="btn-row">
        <span className="text-small">{warn}</span>
        <button type="button" className="btn btn--secondary btn--sm" disabled={busy} onClick={onLeave}>
          Yine de kalk
        </button>
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => setAsking(false)}>
          Vazgeç
        </button>
      </span>
    );
  }
  return (
    <button type="button" className="btn btn--secondary btn--sm" disabled={busy} onClick={() => (warn ? setAsking(true) : onLeave())}>
      {busy ? 'Kalkıyorsun…' : seated || host ? 'Masadan kalk' : 'Salona dön'}
    </button>
  );
}

/** Beside the board on a wide screen; on a phone a row of lines at the thumb, the rest in a sheet. */
function ChatPanel({ masa, players, me, groups, seated, api, aside, sorulacak }: { masa: MasaState; players: PublicPlayer[]; me: string; groups: readonly LafGrubu[]; seated: boolean; api: RoomApi; aside: ReactNode; sorulacak: readonly number[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const plain = useSay(seated, api);
  const [asking, setAsking] = useState(false);
  const asked = masa.chat.filter(isSoz).filter((l) => l.laf === 'tombala-cekildi' && l.by !== me).at(-1)?.sayi;
  // Some lines are about a number: the question asks me which, an answer takes the one last asked.
  const say: Say = {
    ...plain,
    say: (id) => {
      if (id === 'tombala-cekildi') {
        if (plain.said === null && sorulacak.length > 0) setAsking(true);
      } else plain.say(id, takesNumber(id) ? asked : undefined);
    },
  };
  const last = masa.chat.at(-1);
  const lastN = last?.n ?? 0;
  const heard = useRef(lastN);
  useEffect(() => {
    if (lastN > heard.current && last?.t === 'soz' && last.by !== me) playLaf();
    heard.current = lastN;
  }, [lastN, last, me]);
  const words = masa.chat.filter((l) => isSoz(l) && l.by !== me).at(-1);

  return (
    <>
      <p className="sr-only" aria-live="polite">
        {words && isSoz(words) ? `${words.name}: ${lafText(words.laf, words.sayi)}` : ''}
      </p>
      <aside className="masa__sohbet sohbet" aria-label="Laf ve ikram">
        <h2 className="text-h3">Laf at, ikram et</h2>
        <LafVeIkram masa={masa} players={players} me={me} groups={groups} say={say} api={api} />
      </aside>

      <div className="masa__cubuk">
        {aside}
        <Laflar key={groups[0]?.id} className="laflar--serit" laflar={[...new Set(groups.flatMap((g) => g.laflar))]} say={say} />
        <button
          type="button"
          className="btn btn--primary masa__ikram"
          aria-label="İkram ve bütün laflar"
          onClick={() => {
            setOpen(true);
            ref.current?.showModal();
          }}
        >
          <IkramArt id="cay" size={30} />
          İkram
        </button>
      </div>
      {asking ? (
        <SayiSor
          sayilar={sorulacak}
          onPick={(n) => {
            setAsking(false);
            plain.say('tombala-cekildi', n);
          }}
          onClose={() => setAsking(false)}
        />
      ) : null}
      <dialog ref={ref} className="sheet sohbet-kagit" aria-labelledby="sohbet-baslik" onClose={() => setOpen(false)} onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <div className="sohbet p-4">
          <div className="flex items-center justify-between">
            <h2 id="sohbet-baslik" className="text-h3">
              Laf at, ikram et
            </h2>
            <button type="button" className="btn btn--secondary btn--sm" aria-label="Kapat" onClick={() => ref.current?.close()}>
              <IconX />
            </button>
          </div>
          {open ? <LafVeIkram masa={masa} players={players} me={me} groups={groups} say={say} api={api} onSaid={() => ref.current?.close()} /> : null}
        </div>
      </dialog>
    </>
  );
}

function LafVeIkram({ masa, players, me, groups, say, api, onSaid }: { masa: MasaState; players: PublicPlayer[]; me: string; groups: readonly LafGrubu[]; say: Say; api: RoomApi; onSaid?(): void }) {
  // In the sheet, saying something closes it: the bubble comes up on the table behind.
  const use: Say = {
    ...say,
    say: (id) => {
      say.say(id);
      onSaid?.();
    },
  };
  return (
    <>
      <ChatLog chat={masa.chat} me={me} />
      <LafKutusu key={groups[0]?.id} groups={groups} say={use} />
      <IkramRow masa={masa} players={players} me={me} api={api} />
    </>
  );
}
