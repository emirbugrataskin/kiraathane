import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { playDawn, playKnell, playNightfall, playTick } from '../../app/sound';
import { Avatar } from '../../ui/Avatar';
import { Countdown } from '../../ui/Countdown';
import { IconCheck } from '../../ui/icons';
import { SelectField } from '../../ui/SelectField';
import { signed } from '../shared/format';
import { DoneList, Faces, Locked } from '../shared/phases';
import type { Clock, PlayerId, PlayerInfo, PlayerScreenProps, StageScreenProps } from '../types';
import { ChoreGame } from './ChoreGames';
import { recallChore, rememberChore } from './choreMemory';
import { CHORE_TEXT, choreLine, type ChoreResult } from './chores';
import { GhostRoom } from './GhostRoom';
import { WHISPER_MAX, type AwardReason, type Cause, type VkAction, type VkPhase, type VkPrivate, type VkPublic, type NightChore, type VkSettings, type Whisper } from './logic';
import { dawnLine, hunterAimsLine, hunterShotLine, nightfallLine, verdictLine, winLine } from './narrator';
import { MAX_PLAYERS, MIN_PLAYERS, ROLES, TEAM_LABEL, castFor, castLine, maxVampires, playersForVampires, type Role } from './roles';
import { RoleFace, RoleIcon, RoleTag, Say, Sky, Village, type TimeOfDay } from './scene';
import { nameOf } from './names';
import { WhisperLines } from './Whispers';

type SeatProps = PlayerScreenProps<VkAction, VkPublic, VkPrivate>;

const timeOf = (phase: VkPhase): TimeOfDay => (phase === 'roles' || phase === 'night' ? 'night' : 'day');
const hasClock = (pub: VkPublic): boolean => pub.phase === 'roles' || pub.phase === 'night' || pub.phase === 'day' || pub.phase === 'vote' || (pub.phase === 'hunter' && !pub.hunter?.fired);

function phaseLabel(pub: VkPublic): string {
  switch (pub.phase) {
    case 'roles':
      return 'Roller dağıtılıyor';
    case 'night':
      return `${pub.round}. gece`;
    case 'dawn':
      return `${pub.round}. sabah`;
    case 'day':
      return `${pub.round}. gün · tartışma`;
    case 'vote':
      return `${pub.round}. gün · oylama`;
    case 'verdict':
      return `${pub.round}. gün · karar`;
    case 'hunter':
      return 'Avcının son kurşunu';
    case 'done':
      return 'Oyun bitti';
  }
}

const CAUSE_TEXT: Record<Cause, (round: number) => string> = {
  bite: (round) => `${round}. gece ısırıldı`,
  vote: (round) => `${round}. gün asıldı`,
  shot: () => 'avcı vurdu',
};

/** Night falls, the village wakes, someone dies: one cue each, only when the phase changes. */
function useCues(pub: VkPublic) {
  const { phase, round } = pub;
  const victim = pub.dawn?.victim ?? null;
  const hanged = pub.verdict?.result?.hanged ?? null;
  const shown = pub.verdict?.shown.length ?? 0;
  useEffect(() => {
    if (phase === 'night') playNightfall();
    else if (phase === 'dawn') (victim === null ? playDawn : playKnell)();
  }, [phase, round, victim]);
  useEffect(() => {
    if (hanged !== null) playKnell();
  }, [hanged]);
  useEffect(() => {
    if (phase === 'verdict' && shown > 0) playTick();
  }, [phase, shown]);
}

/* ---------- Shared pieces ---------- */

/**
 * The people of the village as a list to pick one from: the same control for the night's choice,
 * pointing during the day, the vote and the hunter's shot. Without `onChange` it is a plain roster.
 */
function People({
  legend,
  people,
  me,
  value,
  onChange,
  blocked,
  marks,
  extra,
  aim = false,
}: {
  legend: string;
  people: readonly PlayerInfo[];
  me: PlayerId;
  /** '' is the `extra` option. */
  value: PlayerId | null;
  onChange?(id: PlayerId): void;
  /** Why this one cannot be picked, or null. */
  blocked?(id: PlayerId): string | null;
  marks?(id: PlayerId): ReactNode;
  /** A last option that is nobody ("hang no one"). */
  extra?: string;
  aim?: boolean;
}) {
  const group = useId();
  return (
    <fieldset>
      <legend className="mb-4 text-small font-medium">{legend}</legend>
      <div className="vk-people">
        {people.map((p) => {
          const reason = blocked?.(p.id) ?? null;
          const on = value === p.id;
          const body = (
            <>
              <Avatar name={p.name} color={p.color} size={32} dim={reason !== null} />
              <span className="flex min-w-0 flex-col">
                <span className="vk-person__name truncate font-medium">
                  {p.name}
                  {p.id === me ? ' (sen)' : ''}
                </span>
                {reason ? <span className="text-label">{reason}</span> : null}
              </span>
              {marks ? <span className="vk-person__marks">{marks(p.id)}</span> : null}
            </>
          );
          if (!onChange) {
            return (
              <div key={p.id} className="vk-person" data-on={on}>
                {body}
              </div>
            );
          }
          return (
            <label key={p.id} className="vk-person" data-on={on} data-off={reason !== null} data-aim={aim}>
              <input type="radio" name={group} className="sr-only" checked={on} disabled={reason !== null} onChange={() => onChange(p.id)} />
              {body}
            </label>
          );
        })}
        {extra && onChange ? (
          <label className="vk-person" data-on={value === ''}>
            <input type="radio" name={group} className="sr-only" checked={value === ''} onChange={() => onChange('')} />
            <span className="font-medium">{extra}</span>
          </label>
        ) : null}
      </div>
    </fieldset>
  );
}

/** Who is pointing at (or voted for) this person: small faces on the corner of their tile. */
function Pointers({ ids, players }: { ids: readonly PlayerId[]; players: readonly PlayerInfo[] }) {
  if (ids.length === 0) return null;
  return (
    <span className="vk-mark" key={ids.join()}>
      <Faces ids={ids} players={players} size={16} />
      <span className="num">{ids.length}</span>
    </span>
  );
}

const pointersAt = (points: Record<PlayerId, PlayerId>, target: PlayerId): PlayerId[] => Object.keys(points).filter((id) => points[id] === target);

function Zzz() {
  return (
    <span className="vk-zzz" aria-hidden="true">
      <span>z</span>
      <span>z</span>
      <span>z</span>
    </span>
  );
}

function Mates({ priv, players }: { priv: VkPrivate; players: readonly PlayerInfo[] }) {
  if (priv.role !== 'vampir' && priv.role !== 'usak') return null;
  const names = priv.mates.map((id) => nameOf(id, players)).join(', ');
  if (priv.role === 'usak') return <p className="font-medium">Efendilerin: {names || 'kimse kalmadı'}.</p>;
  return <p className="font-medium">{priv.mates.length === 0 ? 'Bu köyün tek vampiri sensin.' : `Diğer vampirler: ${names}.`}</p>;
}

/** What only this player knows so far: the seer's findings, the doctor's limits, the garlic. */
function Notebook({ priv, players }: { priv: VkPrivate; players: readonly PlayerInfo[] }) {
  if (priv.role === 'gozcu') {
    if (priv.visions.length === 0) return <p className="text-small">Defterin boş: henüz kimseyi gözetlemedin.</p>;
    return (
      <ul className="flex flex-col gap-1 text-small">
        {priv.visions.map((v) => (
          <li key={`${v.round}-${v.target}`}>
            {v.round}. gece · {nameOf(v.target, players)}: <strong>{v.vampire ? 'vampir' : 'vampir değil'}</strong>
          </li>
        ))}
      </ul>
    );
  }
  if (priv.role === 'doktor') {
    return (
      <p className="text-small">
        {priv.barred ? `Dün gece ${nameOf(priv.barred, players)} başındaydın; bu gece başka birini seç.` : 'Bu gece istediğin kişiyi koruyabilirsin.'}
        {priv.saves > 0 ? ` Şimdiye kadar ${priv.saves} hayat kurtardın.` : ''}
      </p>
    );
  }
  if (priv.garlic !== null) return <p className="text-small">{priv.garlic === 'fresh' ? 'Sarımsağın taze: ilk ısırık sana işlemez.' : 'Sarımsağın işini gördü. Artık korumasızsın.'}</p>;
  return null;
}

/** The role card, flipped by a tap: the first thing every player does. */
function RoleCard({ priv, players, open, onToggle }: { priv: VkPrivate; players: readonly PlayerInfo[]; open: boolean; onToggle(): void }) {
  return (
    <div className="vk-card" data-open={open}>
      <div className="vk-card__inner">
        <div className="vk-card__face vk-card__face--back" aria-hidden={open}>
          <span className="font-display text-h1">?</span>
          <span className="text-lead font-medium">Kartını çevir</span>
          <span className="text-small">Ekranına bakan yokken.</span>
        </div>
        <div className="vk-card__face vk-card__face--front" data-team={ROLES[priv.role].team} aria-hidden={!open}>
          <RoleFace role={priv.role}>
            <Mates priv={priv} players={players} />
          </RoleFace>
        </div>
      </div>
      <button type="button" className="absolute inset-0 rounded-lg" style={{ zIndex: 2 }} aria-pressed={open} aria-label={open ? 'Rol kartını kapat' : 'Rol kartını çevir'} onClick={onToggle} />
    </div>
  );
}

/** Hold to look at your role again: it is gone the moment you let go. */
function Peek({ priv, players }: { priv: VkPrivate; players: readonly PlayerInfo[] }) {
  const [shown, setShown] = useState(false);
  const hide = () => setShown(false);
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        className="vk-peek touch-none select-none"
        aria-pressed={shown}
        onPointerDown={() => setShown(true)}
        onPointerUp={hide}
        onPointerLeave={hide}
        onPointerCancel={hide}
        onBlur={hide}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') setShown(true);
        }}
        onKeyUp={hide}
        onContextMenu={(e) => e.preventDefault()}
      >
        <RoleIcon role="gozcu" size={22} />
        Rolünü görmek için basılı tut
      </button>
      {shown ? (
        <div className="vk-card vk-card--small animate-pop">
          <div className="vk-card__face vk-card__face--front" style={{ transform: 'none' }} data-team={ROLES[priv.role].team}>
            <RoleFace role={priv.role}>
              <Mates priv={priv} players={players} />
              <Notebook priv={priv} players={players} />
              {priv.pick?.locked ? <p className="text-small">Bu geceki seçimin: {nameOf(priv.pick.target, players)}.</p> : null}
            </RoleFace>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const QUICK_WHISPERS = ['Buna gidelim', 'Başkasını seçelim', 'Sen seç, ben uyarım', 'Bence bu doktor', 'Bence bu gözcü', 'Kilitliyorum'];

/** The vampires' own channel: only they can read it, and only at night can they write. */
function Den({ lines, me, players, dispatch }: { lines: readonly Whisper[]; me: PlayerId; players: readonly PlayerInfo[]; dispatch(action: VkAction): void }) {
  const [text, setText] = useState('');
  const send = (value: string) => {
    const clean = value.trim();
    if (clean === '') return;
    dispatch({ type: 'whisper', text: clean });
    setText('');
  };
  return (
    <section className="vk-den" aria-labelledby="vk-den">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="vk-den" className="vk-den__title">
          Vampir fısıltısı
        </h2>
        <span className="text-label text-muted">Yalnızca vampirler görür</span>
      </div>
      <WhisperLines lines={lines} me={me} players={players} empty="Henüz ses yok. Kimi ısıracağınızı burada kararlaştırın." />
      <div className="vk-den__quicks">
        {QUICK_WHISPERS.map((q) => (
          <button key={q} type="button" className="vk-den__quick" onClick={() => send(q)}>
            {q}
          </button>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <input className="input min-w-0 flex-1" value={text} maxLength={WHISPER_MAX} placeholder="Fısılda…" aria-label="Vampirlere fısılda" autoComplete="off" enterKeyHint="send" onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="btn btn--secondary btn--sm" disabled={text.trim() === ''}>
          Gönder
        </button>
      </form>
    </section>
  );
}

/** The roles in play and who has left the game so far. */
function Ledger({ pub, players }: { pub: VkPublic; players: readonly PlayerInfo[] }) {
  return (
    <div className="flex flex-col gap-2 text-small text-muted">
      <p>Bu oyunda: {castLine(pub.cast)}.</p>
      {pub.deaths.length > 0 ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {pub.deaths.map((d) => (
            <li key={d.id}>
              {nameOf(d.id, players)}: {CAUSE_TEXT[d.cause](d.round)}
              {d.role ? ` (${ROLES[d.role].name})` : ''}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** A dead player's name with their role, when the table plays with open deaths. */
function Fallen({ id, role, players, note, large = false }: { id: PlayerId; role: Role | null; players: readonly PlayerInfo[]; note: string; large?: boolean }) {
  const p = players.find((x) => x.id === id);
  return (
    <div className="flex animate-pop items-center gap-4">
      {p ? <Avatar name={p.name} color={p.color} size={large ? 72 : 48} dim /> : null}
      <div className="flex min-w-0 flex-col">
        <span className={`font-display tracking-[-0.035em] ${large ? 'text-h1' : 'text-h2'}`}>{p?.name ?? 'Biri'}</span>
        <span className={`flex flex-wrap items-center gap-x-2 ${large ? 'text-h3' : ''}`}>
          {note}
          {role ? (
            <>
              <span aria-hidden="true">·</span>
              <RoleTag role={role} />
            </>
          ) : null}
        </span>
      </div>
    </div>
  );
}

/** The vote as it is turned over: each person with the faces of those who chose them. */
function Tally({ pub, players, large = false }: { pub: VkPublic; players: readonly PlayerInfo[]; large?: boolean }) {
  const verdict = pub.verdict;
  if (!verdict) return null;
  const order: string[] = [];
  for (const v of verdict.shown) {
    const key = v.target ?? '';
    if (!order.includes(key)) order.push(key);
  }
  const result = verdict.result;
  const weight = (key: string): number => result?.counts[key] ?? verdict.shown.filter((v) => (v.target ?? '') === key).length;
  const most = Math.max(1, ...order.map(weight));
  if (result) order.sort((a, b) => weight(b) - weight(a));
  if (order.length === 0) return <p className={large ? 'text-h3 text-muted' : 'text-[var(--muted)]'}>{verdict.total === 0 ? 'Kimse oy kullanmadı.' : 'Oylar sandıktan çıkıyor…'}</p>;
  // On the TV the houses already carry the voters' faces: the tally is one line of names and numbers.
  if (large) {
    return (
      <ol className="flex flex-wrap items-center gap-x-10 gap-y-3 text-h3" aria-label="Oylar">
        {order.map((key) => {
          const p = players.find((x) => x.id === key);
          return (
            <li key={key} className="flex animate-enter items-center gap-3">
              {p ? <Avatar name={p.name} color={p.color} size={36} /> : null}
              <span className="font-medium">{key === '' ? 'Kimse asılmasın' : (p?.name ?? 'Biri')}</span>
              <span className={`num ${result?.hanged === key ? 'text-danger' : 'text-muted'}`}>{weight(key)}</span>
            </li>
          );
        })}
      </ol>
    );
  }
  return (
    <ol className="flex flex-col gap-3" aria-label="Oylar">
      {order.map((key) => {
        const p = players.find((x) => x.id === key);
        const voters = verdict.shown.filter((v) => (v.target ?? '') === key).map((v) => v.voter);
        return (
          <li key={key} className="flex animate-enter flex-col gap-1">
            <div className="flex items-center gap-3">
              {p ? <Avatar name={p.name} color={p.color} size={28} /> : null}
              <span className="min-w-0 flex-1 truncate font-medium">{key === '' ? 'Kimse asılmasın' : (p?.name ?? 'Biri')}</span>
              <Faces ids={voters} players={players} size={20} />
              <span className="num w-12 shrink-0 text-right">{weight(key)}</span>
            </div>
            <div className="vk-bar" data-lead={result?.hanged === key} style={{ width: `${Math.round((weight(key) / most) * 100)}%` }} />
          </li>
        );
      })}
    </ol>
  );
}

/* ---------- The seat ---------- */

function RolesSeat({ pub, priv, me, players, inGame, dispatch }: Pick<SeatProps, 'pub' | 'priv' | 'me' | 'players' | 'dispatch'> & { inGame: PlayerInfo[] }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  if (!priv) {
    return <p>Roller dağıtılıyor. Herkes kartına bakınca gece başlayacak.</p>;
  }
  const ready = pub.ready.includes(me);
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-h3">Kartın önünde</h1>
        <p className="text-small text-muted">Dokun, rolünü oku, kimseye gösterme. Sonra yine kapat.</p>
      </div>
      <RoleCard
        priv={priv}
        players={players}
        open={open}
        onToggle={() => {
          setOpen(!open);
          setSeen(true);
        }}
      />
      {ready ? (
        <Locked>Hazırsın. Rolüne oyun boyunca alttaki düğmeyi basılı tutarak bakabilirsin.</Locked>
      ) : (
        <button
          type="button"
          className="btn btn--primary"
          disabled={!seen}
          onClick={() => {
            setOpen(false);
            dispatch({ type: 'ready' });
          }}
        >
          Gördüm, hazırım
        </button>
      )}
      <DoneList players={inGame} done={pub.ready} label="Kartına bakanlar" />
    </>
  );
}

/**
 * The night's chore, the same screen for everyone: behind it a vampire may still be choosing.
 * It says nothing about the role or the pick. The way back is on every phone too: the moon does the
 * same for a vampire, but it scrolls out of sight on a small screen.
 */
function ChoreSeat({ night, progress, hidden, onBack }: { night: NightChore; progress: ReactNode; hidden: boolean; onBack(): void }) {
  const { id, at } = night;
  // Every snapshot brings a new `night` object; the game must not notice.
  const report = useCallback((result: ChoreResult) => rememberChore({ id, at }, result), [id, at]);
  // The lock button sits at the foot of a long list: bring the chore up to the thumb.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!hidden) box.current?.scrollIntoView({ block: 'nearest' });
  }, [hidden]);
  return (
    <div ref={box} className="vk-night-in" hidden={hidden}>
      <div className="flex flex-col gap-4">
        <button type="button" className="vk-curtain self-end" onClick={onBack}>
          Seçimime dön
        </button>
        <ChoreGame id={id} report={report} />
        <div className="flex flex-col gap-1">
          <Locked>Seçimin kilitlendi. Köy uyanana kadar oyalan.</Locked>
          {progress}
        </div>
      </div>
    </div>
  );
}

/** By day: what this phone was doing last night. Looks the same whether it was played or made up. */
function ChoreCard({ night }: { night: NightChore }) {
  const [result] = useState(() => recallChore(night));
  return (
    <section className="vk-alibi animate-pop" aria-labelledby="vk-alibi">
      <span id="vk-alibi" className="text-small text-[var(--muted)]">
        Dün gece ne yapıyordun?
      </span>
      <strong className="font-display text-lead">{CHORE_TEXT[result.id].done}</strong>
      <span>{choreLine(result)}</span>
    </section>
  );
}

function NightSeat({
  pub,
  priv,
  me,
  players,
  alive,
  dispatch,
  curtain,
  onCurtain,
}: Pick<SeatProps, 'pub' | 'priv' | 'me' | 'players' | 'dispatch'> & { alive: PlayerInfo[]; /** The chore is on screen instead of the choice. */ curtain: boolean; onCurtain(drawn: boolean): void }) {
  const [local, setLocal] = useState<PlayerId | null>(null);
  const progress = pub.night ? (
    <p className="text-small text-muted">
      <span className="num">
        {pub.night.done}/{pub.night.expected}
      </span>{' '}
      kişi seçimini kilitledi. Herkes kilitleyince sabah olur.
    </p>
  ) : null;

  if (!priv?.alive) {
    return (
      <>
        <Say text={nightfallLine(pub.round + pub.players.length)} className="text-h3" />
        <p className="flex items-center gap-3 text-muted">
          <Zzz /> Köy uyuyor. Sabahı bekle.
        </p>
        {progress}
      </>
    );
  }

  const info = ROLES[priv.role];
  const locked = priv.pick?.locked === true;
  const choice = locked ? (priv.pick?.target ?? null) : (local ?? priv.pick?.target ?? null);
  const blocked = (id: PlayerId): string | null => {
    if (priv.role === 'vampir') return id === me ? 'sensin' : priv.mates.includes(id) ? 'vampir' : null;
    if (priv.role === 'doktor') return id === priv.barred ? 'dün gece korudun' : null;
    return id === me ? 'sensin' : null;
  };
  const mateMarks = (id: PlayerId): ReactNode => {
    const mates = Object.keys(priv.matePicks).filter((m) => priv.matePicks[m]?.target === id);
    if (mates.length === 0) return null;
    return mates.map((m) => {
      const mate = players.find((p) => p.id === m);
      return (
        <span key={m} className="vk-mark" title={`${mate?.name ?? 'Vampir'} bunu seçti`}>
          {mate ? <Avatar name={mate.name} color={mate.color} size={16} /> : null}
          {priv.matePicks[m]?.locked ? <IconCheck aria-label="kilitledi" /> : <span aria-hidden="true">…</span>}
          <span className="sr-only">{mate?.name} bunu seçti</span>
        </span>
      );
    });
  };

  // Everyone else is done with choosing once the pick is locked. A vampire can go back and forth,
  // so their chore stays mounted behind the choice and keeps its score.
  const canChore = pub.chore !== null && (locked || priv.role === 'vampir');

  const choosing = (
    <>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-2 text-small font-medium text-accent">
            <RoleIcon role={priv.role} size={20} />
            {info.name}
          </span>
          {canChore ? (
            <button type="button" className="vk-curtain" onClick={() => onCurtain(true)}>
              {priv.role === 'vampir' ? 'Perdeyi çek' : 'Uğraşa dön'}
            </button>
          ) : null}
        </div>
        <h1 className="text-h3">{priv.sleepy ? 'İlk gece gözlerin kapanıyor. Kimden şüpheleniyorsun?' : info.nightTitle}</h1>
        <p className="text-small text-muted">
          {priv.sleepy ? 'Tek vampirli köyde Gözcü ilk gece uyur; gözetlemeye yarın gece başlarsın. Şüphen tutarsa sezgi puanı alırsın.' : info.nightHint}
        </p>
        {priv.role === 'vampir' && pub.chore ? <p className="text-small text-muted">Yanına biri mi geldi? Perdeyi çek: ekranın köylülerinkiyle aynı olur. Geri gelmek için “Seçimime dön”e ya da aya dokun.</p> : null}
      </div>
      {priv.role === 'vampir' && priv.mates.some((m) => pub.alive.includes(m)) ? <Den lines={priv.den ?? []} me={me} players={players} dispatch={dispatch} /> : null}
      <People
        legend={locked ? 'Seçimin kilitlendi' : 'Birini seç; kilitleyene kadar değiştirebilirsin'}
        people={alive}
        me={me}
        value={choice}
        blocked={blocked}
        marks={priv.role === 'vampir' ? mateMarks : undefined}
        onChange={
          locked
            ? undefined
            : (id) => {
                setLocal(id);
                dispatch({ type: 'pick', target: id, lock: false });
              }
        }
      />
      {locked ? (
        <Locked>
          {nameOf(choice, players)} seçildi. <Zzz /> Köy uyanana kadar bekle.
        </Locked>
      ) : (
        <button type="button" className="btn btn--primary" disabled={choice === null || blocked(choice) !== null} onClick={() => choice !== null && dispatch({ type: 'pick', target: choice, lock: true })}>
          {priv.sleepy ? 'Şüphemi kilitle' : info.nightVerb}
        </button>
      )}
      {progress}
    </>
  );
  if (!pub.chore) return choosing;
  return (
    <>
      {canChore ? <ChoreSeat night={pub.chore} progress={progress} hidden={!curtain} onBack={() => onCurtain(false)} /> : null}
      {curtain && canChore ? null : choosing}
    </>
  );
}

function PrivateNews({ pub, priv, players }: { pub: VkPublic; priv: VkPrivate | null; players: readonly PlayerInfo[] }) {
  if (!priv) return null;
  const vision = priv.visions.find((v) => v.round === pub.round);
  const line =
    priv.role === 'gozcu' && vision
      ? `Gece ${nameOf(vision.target, players)} evini gözetledin: ${vision.vampire ? 'VAMPİR. Şimdi köyü inandırman gerek.' : 'vampir değil.'}`
      : priv.news === 'saved'
        ? 'Vampirler tam senin beklediğin kapıya geldi. Bir hayat kurtardın.'
        : priv.news === 'garlic'
          ? 'Gece vampirler sana geldi, sarımsağın işe yaradı. Bir dahaki sefere korumasızsın.'
          : priv.news === 'watched'
            ? 'Gece ensende bir bakış hissettin: Gözcü seni gözetledi. Kim olduğunu bilmiyorsun; bugün sözlerini iyi seç.'
            : null;
  if (line === null) return null;
  return (
    <div className="vk-note flex animate-enter flex-col gap-1" role="status">
      <span className="label">Sadece sen görüyorsun</span>
      <p className="font-medium">{line}</p>
    </div>
  );
}

function DawnSeat({ pub, priv, me, players }: Pick<SeatProps, 'pub' | 'priv' | 'me' | 'players'>) {
  const victim = pub.dawn?.victim ?? null;
  const death = pub.deaths.find((d) => d.id === victim);
  return (
    <>
      <Say text={dawnLine(victim === null ? null : nameOf(victim, players), pub.dawn?.variant ?? 0)} className="font-display text-h2 tracking-[-0.035em]" />
      {victim !== null ? <Fallen id={victim} role={death?.role ?? null} players={players} note={victim === me ? 'Bu sensin: bu sabah uyanamadın' : 'Vampirlerin kurbanı'} /> : null}
      <PrivateNews pub={pub} priv={priv} players={players} />
      {priv?.alive && pub.chore ? <ChoreCard night={pub.chore} /> : null}
    </>
  );
}

function DaySeat({ pub, priv, me, players, alive, dispatch }: Pick<SeatProps, 'pub' | 'priv' | 'me' | 'players' | 'dispatch'> & { alive: PlayerInfo[] }) {
  const mine = pub.points[me] ?? null;
  const canAct = priv?.alive === true;
  const ready = pub.ready.includes(me);
  const victim = pub.dawn?.victim ?? null;
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-h3">Kim vampir? Konuşun.</h1>
        <p className="text-small text-[var(--muted)]">
          {victim === null ? 'Bu gece kimse ölmedi.' : `Bu sabah ${nameOf(victim, players)} ölü bulundu.`} Tartışma sesli yapılır; şüphelendiğini burada işaretle, herkes görür.
        </p>
      </div>
      <PrivateNews pub={pub} priv={priv} players={players} />
      {canAct && pub.chore ? <ChoreCard night={pub.chore} /> : null}
      <People
        legend={canAct ? 'Kimi gösteriyorsun? (İstediğin zaman değiştir)' : 'Köy kimi gösteriyor'}
        people={alive}
        me={me}
        value={canAct ? mine : null}
        blocked={canAct ? (id) => (id === me ? 'sensin' : null) : undefined}
        marks={(id) => <Pointers ids={pointersAt(pub.points, id)} players={players} />}
        onChange={canAct ? (id) => dispatch({ type: 'point', target: id }) : undefined}
      />
      {canAct ? (
        <div className="btn-row">
          {ready ? (
            <Locked>Oylamaya hazırsın.</Locked>
          ) : (
            <button type="button" className="btn btn--primary" onClick={() => dispatch({ type: 'ready' })}>
              Oylamaya hazırım
            </button>
          )}
          {mine !== null ? (
            <button type="button" className="btn btn--secondary" onClick={() => dispatch({ type: 'point', target: null })}>
              İşareti kaldır
            </button>
          ) : null}
        </div>
      ) : null}
      <p className="text-small text-[var(--muted)]">
        <span className="num">
          {pub.ready.length}/{pub.alive.length}
        </span>{' '}
        kişi oylamaya hazır. Herkes hazır olunca ya da süre bitince oylama başlar.
      </p>
    </>
  );
}

function VoteSeat({ pub, priv, me, players, alive, dispatch }: Pick<SeatProps, 'pub' | 'priv' | 'me' | 'players' | 'dispatch'> & { alive: PlayerInfo[] }) {
  const [choice, setChoice] = useState<PlayerId | null>(null);
  const canAct = priv?.alive === true && !priv.voted;
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-h3">Kim asılsın?</h1>
        <p className="text-small text-[var(--muted)]">En çok oyu alan asılır; eşitlik olursa kimse asılmaz. Oylar herkes verdikten sonra açılır.</p>
      </div>
      {canAct ? (
        <>
          <People
            legend="Oyunu seç"
            people={alive}
            me={me}
            value={choice}
            blocked={(id) => (id === me ? 'sensin' : null)}
            marks={(id) => <Pointers ids={pointersAt(pub.points, id)} players={players} />}
            extra="Kimse asılmasın"
            onChange={setChoice}
          />
          <button type="button" className="btn btn--primary" disabled={choice === null} onClick={() => choice !== null && dispatch({ type: 'vote', target: choice === '' ? null : choice })}>
            Oyu kilitle
          </button>
        </>
      ) : priv?.alive ? (
        <Locked>Oyun kilitlendi: {priv.vote === null ? 'kimse asılmasın' : nameOf(priv.vote, players)}. Diğerleri bekleniyor.</Locked>
      ) : (
        <p className="text-[var(--muted)]">Oy yalnızca yaşayanların. Sen izliyorsun.</p>
      )}
      <DoneList players={alive} done={pub.voted} label="Oy verenler" />
    </>
  );
}

function VerdictSeat({ pub, me, players }: Pick<SeatProps, 'pub' | 'me' | 'players'>) {
  const result = pub.verdict?.result ?? null;
  return (
    <>
      {result ? (
        <>
          <Say
            text={verdictLine({ hanged: result.hanged === null ? null : nameOf(result.hanged, players), tie: result.tie, jester: result.jester }, result.variant)}
            className="font-display text-h2 tracking-[-0.035em]"
          />
          {result.hanged !== null ? (
            <Fallen id={result.hanged} role={result.role} players={players} note={result.hanged === me ? 'Bu sensin: köy seni astı' : pub.revealRoles ? 'Köy meydanında asıldı' : 'Asıldı; rolü mezara gitti'} />
          ) : null}
          {result.muhtar ? <p className="font-medium">Muhtarın oyu iki sayıldı ve sonucu değiştirdi.</p> : null}
        </>
      ) : (
        <h1 className="text-h3">Oylar açılıyor…</h1>
      )}
      <Tally pub={pub} players={players} />
    </>
  );
}

function HunterSeat({ pub, me, players, alive, dispatch }: Pick<SeatProps, 'pub' | 'me' | 'players' | 'dispatch'> & { alive: PlayerInfo[] }) {
  const [aim, setAim] = useState<PlayerId | null>(null);
  const hunter = pub.hunter;
  if (!hunter) return null;
  const name = nameOf(hunter.id, players);
  if (hunter.fired) {
    return (
      <>
        {hunter.target !== null ? <div className="vk-flash" aria-hidden="true" /> : null}
        <Say text={hunterShotLine(name, hunter.target === null ? null : nameOf(hunter.target, players), hunter.variant)} className="font-display text-h2 tracking-[-0.035em]" />
        {hunter.target !== null ? <Fallen id={hunter.target} role={hunter.targetRole} players={players} note={hunter.target === me ? 'Bu sensin: avcı seni vurdu' : 'Avcının kurşunuyla öldü'} /> : null}
      </>
    );
  }
  if (hunter.id !== me) {
    return (
      <>
        <Say text={hunterAimsLine(name, hunter.variant)} className="font-display text-h2 tracking-[-0.035em]" />
        <p className="text-[var(--muted)]">{name} nişan alıyor. Kimi götürecek?</p>
      </>
    );
  }
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-h3">Son kurşunun: kimi yanında götürüyorsun?</h1>
        <p className="text-small text-[var(--muted)]">Vampiri vurursan köye büyük iyilik edersin. Süre biterse kurşun namluda kalır.</p>
      </div>
      <People legend="Nişan al" people={alive} me={me} value={aim} onChange={setAim} aim />
      <button type="button" className="btn btn--primary" disabled={aim === null} onClick={() => aim !== null && dispatch({ type: 'shoot', target: aim })}>
        Ateş et
      </button>
    </>
  );
}

function SkyCaption({ pub, clock }: { pub: VkPublic; clock: Clock }) {
  return (
    <div className="vk-sky__caption">
      <span className="font-display text-h3 tracking-[-0.035em]">{phaseLabel(pub)}</span>
      <span className="text-small opacity-80">
        <span className="num">{pub.alive.length}</span> kişi hayatta
        {hasClock(pub) ? (
          <>
            {' · '}
            <Countdown deadline={pub.deadline} clock={clock} />
          </>
        ) : null}
      </span>
    </div>
  );
}

export function VkPlayerScreen({ pub, priv, me, players, dispatch, clock }: SeatProps) {
  useCues(pub);
  const inGame = pub.players.flatMap((id) => players.filter((p) => p.id === id));
  const alive = inGame.filter((p) => pub.alive.includes(p.id));
  const time = timeOf(pub.phase);
  const key = `${pub.phase}-${pub.round}`;
  const dead = priv !== null && !priv.alive;

  // The curtain falls by itself when the pick is locked and can then be opened and drawn at will;
  // a vampire may do so before locking too.
  const [drawn, setDrawn] = useState<{ round: number; locked: boolean; drawn: boolean } | null>(null);
  const [heard, setHeard] = useState(0);
  const locked = priv?.pick?.locked === true;
  const whispers = priv?.den?.length ?? 0;
  const curtain = drawn?.round === pub.round && drawn.locked === locked ? drawn.drawn : locked;
  const draw = (next: boolean) => {
    setDrawn({ round: pub.round, locked, drawn: next });
    setHeard(whispers);
  };
  const behind = pub.phase === 'night' && pub.chore !== null && priv?.alive === true && priv.role === 'vampir' && curtain;

  return (
    <div className="flex flex-col gap-6">
      {priv?.seance ? <GhostRoom pub={pub} priv={priv} seance={priv.seance} me={me} players={inGame} clock={clock} dispatch={dispatch} /> : null}
      <div className={`vk-frame ${time === 'day' ? 'ground-inverse' : ''}`} data-time={time}>
        <Sky time={time}>
          <SkyCaption pub={pub} clock={clock} />
          {behind ? (
            <button type="button" className="vk-moon-door" data-news={whispers > heard} onClick={() => draw(false)}>
              <span className="sr-only">Seçime dön{whispers > heard ? '. Yeni fısıltı var' : ''}</span>
            </button>
          ) : null}
        </Sky>
        <div key={key} className="vk-frame__body animate-enter">
          {pub.phase === 'roles' ? <RolesSeat pub={pub} priv={priv} me={me} players={players} inGame={inGame} dispatch={dispatch} /> : null}
          {pub.phase === 'night' ? <NightSeat pub={pub} priv={priv} me={me} players={players} alive={alive} dispatch={dispatch} curtain={curtain} onCurtain={draw} /> : null}
          {pub.phase === 'dawn' ? <DawnSeat pub={pub} priv={priv} me={me} players={players} /> : null}
          {pub.phase === 'day' ? <DaySeat pub={pub} priv={priv} me={me} players={players} alive={alive} dispatch={dispatch} /> : null}
          {pub.phase === 'vote' ? <VoteSeat pub={pub} priv={priv} me={me} players={players} alive={alive} dispatch={dispatch} /> : null}
          {pub.phase === 'verdict' ? <VerdictSeat pub={pub} me={me} players={players} /> : null}
          {pub.phase === 'hunter' ? <HunterSeat pub={pub} me={me} players={players} alive={alive} dispatch={dispatch} /> : null}
          {pub.phase === 'done' ? <p>Oyun bitti. Kartlar açılıyor…</p> : null}
        </div>
      </div>

      {dead && !priv.seance ? (
        <p className="rounded-md border border-line px-4 py-3 font-medium" role="status">
          Öldün ama son bir kurşunun var. Ateş edince ya da süre bitince ruhlar kıraathanesine geçersin.
        </p>
      ) : null}
      {priv && !priv.ghost && pub.phase !== 'roles' ? <Peek priv={priv} players={players} /> : null}
      <Ledger pub={pub} players={players} />
    </div>
  );
}

/* ---------- Kıraathane TV ---------- */

export function VkStageScreen({ pub, players }: StageScreenProps<VkPublic>) {
  useCues(pub);
  const inGame = pub.players.flatMap((id) => players.filter((p) => p.id === id));
  const alive = inGame.filter((p) => pub.alive.includes(p.id));
  const time = timeOf(pub.phase);
  const victim = pub.dawn?.victim ?? null;
  const result = pub.verdict?.result ?? null;
  const hunter = pub.hunter;

  const fresh: PlayerId[] =
    pub.phase === 'dawn' && victim !== null ? [victim] : pub.phase === 'verdict' && result?.hanged ? [result.hanged] : pub.phase === 'hunter' && hunter?.target ? [hunter.target] : [];
  const voteOf = (id: PlayerId): PlayerId[] => (pub.verdict?.shown ?? []).filter((v) => v.target === id).map((v) => v.voter);
  const tags = (id: PlayerId): ReactNode => {
    const ids = pub.phase === 'verdict' ? voteOf(id) : pub.phase === 'day' || pub.phase === 'vote' ? pointersAt(pub.points, id) : [];
    if (ids.length === 0) return null;
    // A landslide would bury the row below: eight faces, then a number.
    const shown = ids.length > 8 ? ids.slice(0, 7) : ids;
    return (
      <>
        <Faces ids={shown} players={players} size={22} />
        {ids.length > shown.length ? <span className="num text-small text-muted">+{ids.length - shown.length}</span> : null}
      </>
    );
  };
  const hot = pub.phase === 'day' ? pub.alive.filter((id) => pointersAt(pub.points, id).length > 0) : [];

  let story: ReactNode = null;
  if (pub.phase === 'roles') {
    story = (
      <>
        <h1 className="text-h2">Kartına bak, kimseye gösterme</h1>
        <p className="text-h3 text-muted">Bu oyunda: {castLine(pub.cast)}.</p>
        <DoneList players={inGame} done={pub.ready} label="Kartına bakanlar" size="stage" />
      </>
    );
  } else if (pub.phase === 'night') {
    story = (
      <>
        <Say text={nightfallLine(pub.round + pub.players.length)} className="font-display text-h1 tracking-[-0.035em]" />
        <p className="text-h3 text-muted">
          <span className="num">
            {pub.night?.done ?? 0}/{pub.night?.expected ?? 0}
          </span>{' '}
          kişi seçimini kilitledi. Herkesin bu gece bir işi var.
        </p>
      </>
    );
  } else if (pub.phase === 'dawn') {
    const death = pub.deaths.find((d) => d.id === victim);
    story = (
      <>
        <Say text={dawnLine(victim === null ? null : nameOf(victim, players), pub.dawn?.variant ?? 0)} className="font-display text-h1 tracking-[-0.035em]" />
        {victim !== null && death?.role ? (
          <p className="flex items-center gap-3 text-h3 text-muted">
            Rolü: <RoleTag role={death.role} />
          </p>
        ) : null}
      </>
    );
  } else if (pub.phase === 'day') {
    story = (
      <>
        <h1 className="text-h2">Kim vampir? Konuşun.</h1>
        <p className="text-h3 text-muted">
          {victim === null ? 'Bu gece kimse ölmedi.' : `Bu sabah ${nameOf(victim, players)} ölü bulundu.`} Evlerin altındaki yüzler, o evi kimlerin gösterdiğini söyler.
        </p>
        <DoneList players={alive} done={pub.ready} label="Oylamaya hazır olanlar" size="stage" />
      </>
    );
  } else if (pub.phase === 'vote') {
    story = (
      <>
        <h1 className="text-h2">Oylama: kim asılsın?</h1>
        <p className="text-h3 text-muted">Herkes kendi ekranından oy veriyor. Oylar herkes verince açılır.</p>
        <DoneList players={alive} done={pub.voted} label="Oy verenler" size="stage" />
      </>
    );
  } else if (pub.phase === 'verdict') {
    story = result ? (
      <>
        <Say
          text={verdictLine({ hanged: result.hanged === null ? null : nameOf(result.hanged, players), tie: result.tie, jester: result.jester }, result.variant)}
          className="font-display text-h1 tracking-[-0.035em]"
        />
        {result.hanged !== null && result.role ? (
          <p className="flex items-center gap-3 text-h3 text-muted">
            Rolü: <RoleTag role={result.role} />
          </p>
        ) : null}
        {result.muhtar ? <p className="text-h3">Muhtarın oyu iki sayıldı ve sonucu değiştirdi.</p> : null}
        <Tally pub={pub} players={players} large />
      </>
    ) : (
      <>
        <h1 className="text-h2">Oylar açılıyor…</h1>
        <Tally pub={pub} players={players} large />
      </>
    );
  } else if (pub.phase === 'hunter' && hunter) {
    const name = nameOf(hunter.id, players);
    story = hunter.fired ? (
      <>
        {hunter.target !== null ? <div className="vk-flash" aria-hidden="true" /> : null}
        <Say text={hunterShotLine(name, hunter.target === null ? null : nameOf(hunter.target, players), hunter.variant)} className="font-display text-h1 tracking-[-0.035em]" />
        {hunter.targetRole ? (
          <p className="flex items-center gap-3 text-h3 text-muted">
            Rolü: <RoleTag role={hunter.targetRole} />
          </p>
        ) : null}
      </>
    ) : (
      <Say text={hunterAimsLine(name, hunter.variant)} className="font-display text-h1 tracking-[-0.035em]" />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Sky time={time} stage crowd={inGame.length > 12} />
        <Village players={inGame} alive={pub.alive} time={time} fresh={fresh} hot={hot} tags={tags} />
      </div>
      <div key={`${pub.phase}-${pub.round}-${result ? 'r' : ''}${hunter?.fired ? 'f' : ''}`} className="flex animate-enter flex-col gap-4">
        {story}
      </div>
    </div>
  );
}

/* ---------- After the game: every card face up, and what really happened ---------- */

const AWARD_TEXT: Record<AwardReason, string> = {
  win: 'kazanan taraf',
  alive: 'hayatta kaldı',
  jester: 'asılmayı başardı',
  vision: 'vampiri gördü',
  save: 'hayat kurtardı',
  shot: 'vampiri vurdu',
  hunch: 'doğru sezgi',
};

export function VkSummary({ pub, players, stage }: { pub: VkPublic; players: PlayerInfo[]; stage: boolean }) {
  const over = pub.over;
  if (!over) return null;
  const inGame = pub.players.flatMap((id) => players.filter((p) => p.id === id));
  const name = (id: PlayerId | null) => nameOf(id, players);
  const roleName = (id: PlayerId | null) => (id !== null && over.roles[id] ? ROLES[over.roles[id]].name : '');
  const who = (id: PlayerId | null) => (id === null ? 'kimse' : `${name(id)} (${roleName(id)})`);
  const pointsOf = (id: PlayerId): string => {
    const sums = new Map<AwardReason, number>();
    for (const a of over.awards) if (a.id === id) sums.set(a.why, (sums.get(a.why) ?? 0) + a.points);
    return [...sums].map(([why, points]) => `${AWARD_TEXT[why]} ${signed(points)}`).join(' · ');
  };
  const headline = over.winner === 'koy' ? 'Köy kazandı' : over.winner === 'vampir' ? 'Vampirler kazandı' : 'Oyun yarıda kesildi';
  const rounds = Math.max(over.nights.length, over.days.length);

  return (
    <section className={`card flex flex-col gap-6 ${stage ? 'text-lead' : ''}`} aria-labelledby="vk-over">
      <div className="flex flex-col gap-2">
        <h2 id="vk-over" className="text-h3">
          {headline}
        </h2>
        <p className="text-muted">
          {over.winner ? winLine(over.winner, pub.players.length + over.nights.length) : 'Kimse kazanmadı; kartlar yine de açık.'}
          {over.jesterWon ? ' Soytarı da asılarak kendi oyununu kazandı.' : ''}
        </p>
      </div>

      <ul className={stage ? 'grid gap-x-8 sm:grid-cols-2' : 'rows'}>
        {inGame.map((p, i) => {
          const role = over.roles[p.id];
          const death = pub.deaths.find((d) => d.id === p.id);
          return role ? (
            <li key={p.id} className={`flex animate-enter items-center gap-3 ${stage ? 'border-b border-line py-3' : ''}`} style={{ animationDelay: `${i * 70}ms` }}>
              <Avatar name={p.name} color={p.color} size={stage ? 36 : 28} dim={death !== undefined} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{p.name}</span>
                <span className="text-small text-muted">
                  {death ? CAUSE_TEXT[death.cause](death.round) : 'hayatta'}
                  {pointsOf(p.id) ? ` · ${pointsOf(p.id)}` : ''}
                </span>
              </span>
              <span className="flex flex-col items-end">
                <RoleTag role={role} />
                <span className="text-label text-muted">{TEAM_LABEL[ROLES[role].team]}</span>
              </span>
            </li>
          ) : null;
        })}
      </ul>

      {rounds > 0 ? (
        <div className="flex flex-col gap-3">
          <h3 className="font-medium">Perde arkası</h3>
          <ol className="flex flex-col gap-3 text-small">
            {Array.from({ length: rounds }, (_, i) => {
              const night = over.nights[i];
              const day = over.days[i];
              const shot = over.shot && over.shot.round === i + 1 ? over.shot : null;
              const hunches = night ? Object.entries(night.hunches) : [];
              return (
                <li key={i} className="flex flex-col gap-1">
                  {night ? (
                    <p>
                      <strong>{night.round}. gece.</strong> Vampirlerin hedefi: {who(night.bitten)}
                      {night.savedBy === 'doktor' ? '; doktor tam oradaydı, kurtardı' : night.savedBy === 'sarimsak' ? '; sarımsak kurtardı' : ''}. Doktorun nöbeti: {who(night.guarded)}.
                      {night.watched ? ` Gözcünün baktığı: ${name(night.watched.target)} (${night.watched.vampire ? 'vampir' : 'vampir değil'}).` : ''}
                      {hunches.length > 0 ? ` Şüpheler: ${hunches.map(([from, to]) => `${name(from)} → ${name(to)}`).join(', ')}.` : ''}
                    </p>
                  ) : null}
                  {day ? (
                    <p>
                      <strong>{day.round}. gün.</strong> {day.hanged === null ? 'Kimse asılmadı.' : `Asılan: ${who(day.hanged)}.`}
                      {Object.keys(day.votes).length > 0
                        ? ` Oylar: ${Object.entries(day.votes)
                            .map(([from, to]) => `${name(from)} → ${to === null ? 'kimse' : name(to)}`)
                            .join(', ')}.`
                        : ''}
                    </p>
                  ) : null}
                  {shot ? <p>Avcının kurşunu: {shot.target === null ? 'namluda kaldı' : who(shot.target)}.</p> : null}
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}
    </section>
  );
}

/* ---------- Settings ---------- */

const CAST_OPTIONS = [
  { value: 'auto' as const, label: 'Kişi sayısına göre' },
  { value: 'classic' as const, label: 'Sade: vampir, doktor, gözcü' },
];
const VAMPIRE_OPTIONS = [
  { value: 0, label: 'Kişi sayısına göre' },
  { value: 1, label: '1 vampir' },
  { value: 2, label: '2 vampir' },
  { value: 3, label: '3 vampir' },
  { value: 4, label: '4 vampir' },
];
const NIGHT_OPTIONS = [45, 60, 90, 120].map((value) => ({ value, label: `${value} sn` }));
const TALK_OPTIONS = [
  { value: 60, label: '1 dk' },
  { value: 120, label: '2 dk' },
  { value: 180, label: '3 dk' },
  { value: 300, label: '5 dk' },
  { value: 480, label: '8 dk' },
];
const VOTE_OPTIONS = [30, 45, 60, 90].map((value) => ({ value, label: `${value} sn` }));
const REVEAL_OPTIONS = [
  { value: 'on' as const, label: 'Açıklansın' },
  { value: 'off' as const, label: 'Gizli kalsın' },
];

export function VkSettingsForm({ value, onChange }: { value: VkSettings; onChange(v: VkSettings): void }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Roller" value={value.cast} options={CAST_OPTIONS} onChange={(cast) => onChange({ ...value, cast })} />
        <SelectField label="Vampir sayısı" value={value.vampires} options={VAMPIRE_OPTIONS} onChange={(vampires) => onChange({ ...value, vampires })} />
        <SelectField label="Gece süresi" value={value.secondsNight} options={NIGHT_OPTIONS} onChange={(secondsNight) => onChange({ ...value, secondsNight })} />
        <SelectField label="Tartışma süresi" value={value.secondsToTalk} options={TALK_OPTIONS} onChange={(secondsToTalk) => onChange({ ...value, secondsToTalk })} />
        <SelectField label="Oylama süresi" value={value.secondsToVote} options={VOTE_OPTIONS} onChange={(secondsToVote) => onChange({ ...value, secondsToVote })} />
        <SelectField
          label="Ölenin rolü"
          value={value.revealRoles ? 'on' : 'off'}
          options={REVEAL_OPTIONS}
          onChange={(v) => onChange({ ...value, revealRoles: v === 'on' })}
        />
      </div>
      {value.vampires > maxVampires(MIN_PLAYERS) ? (
        <p className="text-small text-muted">
          {value.vampires} vampir için masada en az {playersForVampires(value.vampires)} kişi olmalı; daha azsa vampir sayısı masaya göre düşer.
        </p>
      ) : null}
      <CastPreview settings={value} />
    </div>
  );
}

/** What the chosen settings deal at a few table sizes, so the host knows what they are starting. */
function CastPreview({ settings }: { settings: VkSettings }) {
  const sizes = [MIN_PLAYERS, 6, 8, 11, 14, MAX_PLAYERS];
  return (
    <details className="text-small text-muted">
      <summary className="cursor-pointer font-medium text-ink">Kaç kişiyle hangi roller çıkar?</summary>
      <ul className="mt-3 flex flex-col gap-1">
        {sizes.map((n) => (
          <li key={n}>
            <span className="num">{n}</span> kişi: {castLine(castFor(n, settings.cast, settings.vampires))}
          </li>
        ))}
      </ul>
    </details>
  );
}
