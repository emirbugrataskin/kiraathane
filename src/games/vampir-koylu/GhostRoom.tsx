import { useEffect, useRef, useState } from 'react';
import { readJson, writeJson } from '../../lib/storage';
import { Avatar } from '../../ui/Avatar';
import { Countdown } from '../../ui/Countdown';
import { IconArrow, IconCheck } from '../../ui/icons';
import type { Clock, PlayerId, PlayerInfo } from '../types';
import { WHISPER_MAX, type Cause, type GhostLine, type VkAction, type VkPrivate, type VkPublic } from './logic';
import { nameOf } from './names';
import { RoleTag } from './scene';
import { WhisperLines } from './Whispers';

/** A tea glass that did not wake up: Demli's shape, see-through, with a sheet for a saucer. */
function GhostGlass({ size }: { size: number }) {
  return (
    <svg className="vk-ghost shrink-0" width={size} height={size * 1.2} viewBox="0 0 150 180" fill="none" aria-hidden="true">
      <path className="vk-ghost__steam" d="M52 24q-12-12 0-22M78 20q-12-12 0-20M102 24q-12-12 0-22" stroke="#c4b2fa" strokeWidth="6" strokeLinecap="round" />
      <path
        d="M28 36H122C122 70 104 82 104 104C104 124 126 134 124 158Q118 174 108 160Q98 148 90 164Q80 180 70 164Q60 148 50 162Q36 178 26 158C24 134 46 124 46 104C46 82 28 70 28 36Z"
        fill="#e9e1ff"
        stroke="#0e0a16"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path d="M36 56H114C110 76 98 86 97 104H53C52 86 40 76 36 56Z" fill="#c4b2fa" />
      <path d="M28 36H122" stroke="#e0b13a" strokeWidth="6" strokeLinecap="round" />
      <g stroke="#0e0a16" strokeWidth="3.5">
        <ellipse cx="60" cy="72" rx="9" ry="11" fill="#fff" />
        <ellipse cx="90" cy="72" rx="9" ry="11" fill="#fff" />
        <path d="M66 90q9 10 18 0Z" fill="#6b1d1d" strokeLinejoin="round" />
      </g>
      <circle cx="62" cy="74" r="4.5" fill="#2b2240" />
      <circle cx="92" cy="74" r="4.5" fill="#2b2240" />
      <path d="M44 108q-24 0-28-22M106 108q24 0 28-22" stroke="#0e0a16" strokeWidth="5" strokeLinecap="round" />
      <g fill="#fff" stroke="#0e0a16" strokeWidth="3.5">
        <circle cx="15" cy="82" r="8" />
        <circle cx="135" cy="82" r="8" />
      </g>
    </svg>
  );
}

const DOOR_TITLE: Record<Cause, string> = { bite: 'Bu gece ısırıldın', vote: 'Köy seni astı', shot: 'Avcı seni vurdu' };
const ARRIVAL: Record<Cause, (round: number) => string> = {
  bite: (round) => `${round}. gece ısırıldı`,
  vote: (round) => `${round}. gün asıldı`,
  shot: () => 'avcıya denk geldi',
};
const QUICK = ['Yanlış kişiyi asıyorlar', 'Ben demiştim', 'Vampir belli', 'Hoş geldin', 'Bir çay daha'];

/** Which death this tab has already walked through the door for, so a refresh does not ask again. */
const DOOR_KEY = 'kiraathane:vk-ruh';

function Chat({ pub, seance, me, players, dispatch }: { pub: VkPublic; seance: readonly GhostLine[]; me: PlayerId; players: readonly PlayerInfo[]; dispatch(action: VkAction): void }) {
  const [text, setText] = useState('');
  const box = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [seance, pub.deaths.length]);
  const send = (value: string) => {
    const clean = value.trim();
    if (clean === '') return;
    dispatch({ type: 'haunt', text: clean });
    setText('');
  };
  /** Arrivals that happened before line `i` (or, past the end, since the last line). */
  const arrivals = (i: number) => {
    const from = i === 0 ? 0 : (seance[i - 1]?.after ?? 0);
    return pub.deaths.slice(from, seance[i]?.after ?? pub.deaths.length).map((d) => (
      <li key={`d-${d.id}`} className="vk-room__event animate-enter">
        {d.id === me ? 'Sen' : nameOf(d.id, players)}: {ARRIVAL[d.cause](d.round)}
      </li>
    ));
  };
  return (
    <>
      <ol ref={box} className="vk-room__lines" aria-live="polite" aria-label="Ruhların sohbeti">
        {seance.map((line, i) => {
          const from = players.find((p) => p.id === line.from);
          return [
            ...arrivals(i),
            <li key={`l-${i}-${line.from}`} className="vk-room__line" data-mine={line.from === me}>
              {from ? <Avatar name={from.name} color={from.color} size={30} /> : null}
              <span className="vk-room__bubble">
                <strong>{line.from === me ? 'Sen' : (from?.name ?? 'Bir ruh')}</strong>
                {line.text}
              </span>
            </li>,
          ];
        })}
        {arrivals(seance.length)}
        {seance.length === 0 ? <li className="vk-room__event">Masa sessiz. İlk çayı sen söyle.</li> : null}
      </ol>
      <div className="vk-room__foot">
        <div className="vk-den__quicks">
          {QUICK.map((q) => (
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
          <input className="input min-w-0 flex-1" value={text} maxLength={WHISPER_MAX} placeholder="Öbür taraftan yaz…" aria-label="Ruhlara yaz" autoComplete="off" enterKeyHint="send" onChange={(e) => setText(e.target.value)} />
          <button type="submit" className="btn btn--primary" disabled={text.trim() === ''}>
            Gönder
          </button>
        </form>
      </div>
    </>
  );
}

/** Every role, and at night every choice as it is made. */
function GhostEye({ pub, ghost, den, players }: { pub: VkPublic; ghost: NonNullable<VkPrivate['ghost']>; den: VkPrivate['den']; players: readonly PlayerInfo[] }) {
  return (
    <div className="flex flex-col gap-4 p-5">
      <p className="text-small text-muted">Herkesin rolünü, gece de seçimini görüyorsun. Yaşayanlara belli etme.</p>
      <ul className="rows">
        {players.map((p) => {
          const role = ghost.roles[p.id];
          const pick = ghost.picks[p.id];
          const dead = !pub.alive.includes(p.id);
          return role ? (
            <li key={p.id}>
              <Avatar name={p.name} color={p.color} size={24} dim={dead} />
              <span className={`min-w-0 flex-1 truncate ${dead ? 'text-muted line-through' : ''}`}>{p.name}</span>
              {pick ? (
                <span className="inline-flex items-center gap-1 text-small">
                  <IconArrow aria-hidden="true" />
                  {nameOf(pick.target, players)}
                  {pick.locked ? <IconCheck className="text-accent" aria-label="kilitledi" /> : null}
                </span>
              ) : null}
              <RoleTag role={role} />
            </li>
          ) : null;
        })}
      </ul>
      {den && den.length > 0 ? (
        <div className="vk-den">
          <h3 className="vk-den__title">Vampirlerin fısıltıları</h3>
          <WhisperLines lines={den} me={null} players={players} empty="" />
        </div>
      ) : null}
    </div>
  );
}

/**
 * Ruhlar kıraathanesi: where the bitten, the hanged and the shot sit out the rest of the game.
 * Only the dead are sent any of this (see `seance` in logic.ts), so there is nothing to hide here.
 */
export function GhostRoom({ pub, priv, seance, me, players, clock, dispatch }: { pub: VkPublic; priv: VkPrivate; seance: readonly GhostLine[]; me: PlayerId; players: readonly PlayerInfo[]; clock: Clock; dispatch(action: VkAction): void }) {
  const death = pub.deaths.find((d) => d.id === me);
  // The night's start names this death well enough: next night the door is open for them anyway.
  const ticket = `${me}@${pub.chore?.at ?? 0}`;
  const [inside, setInside] = useState(() => readJson(sessionStorage, DOOR_KEY) === ticket || death === undefined || death.round < pub.round);
  const [tab, setTab] = useState<'chat' | 'eye'>('chat');

  // It opens above the village, and the player may be far down the page when it does.
  const door = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!inside) door.current?.scrollIntoView({ block: 'start' });
  }, [inside]);

  if (!inside) {
    const others = pub.deaths.filter((d) => d.id !== me).map((d) => nameOf(d.id, players));
    return (
      <section ref={door} className="vk-room vk-room__door" aria-labelledby="vk-door">
        <div className="vk-room__rise">
          <GhostGlass size={128} />
        </div>
        <h2 id="vk-door" className="text-h2">
          {DOOR_TITLE[death?.cause ?? 'bite']}
        </h2>
        <p>
          Çayın öbür tarafta demlendi. {others.length === 0 ? 'Ruhlar kıraathanesinin ilk müşterisi sensin.' : `Ruhlar kıraathanesinde ${others.length === 1 ? `${others[0] ?? 'biri'} seni bekliyor` : `${others.length} kişi seni bekliyor`}.`}
        </p>
        <button
          type="button"
          className="btn btn--primary btn--wide"
          onClick={() => {
            writeJson(sessionStorage, DOOR_KEY, ticket);
            setInside(true);
          }}
        >
          Masaya otur
        </button>
        <p className="text-small text-muted">Yaşayanlara tek kelime etme, mikrofonunu kapat. Kazanan tarafın puanını yine alırsın.</p>
      </section>
    );
  }
  const seated = pub.players.length - pub.alive.length;
  return (
    <section className="vk-room" aria-labelledby="vk-room">
      <header className="vk-room__head">
        <GhostGlass size={52} />
        <div className="flex min-w-0 flex-col">
          <h2 id="vk-room" className="text-h3">
            Ruhlar kıraathanesi
          </h2>
          <span className="text-small text-muted">Yalnızca ölenler okur ve yazar</span>
          <span className="text-small">
            <span className="num">{seated}</span> ruh masada
            {pub.phase === 'night' || pub.phase === 'day' || pub.phase === 'vote' ? (
              <>
                {pub.phase === 'night' ? ' · gece ' : pub.phase === 'day' ? ' · tartışma ' : ' · oylama '}
                <Countdown deadline={pub.deadline} clock={clock} />
              </>
            ) : null}
          </span>
        </div>
      </header>
      <div className="vk-room__tabs">
        <button type="button" aria-pressed={tab === 'chat'} onClick={() => setTab('chat')}>
          Sohbet
        </button>
        <button type="button" aria-pressed={tab === 'eye'} onClick={() => setTab('eye')}>
          Hayalet gözü
        </button>
      </div>
      {tab === 'chat' || !priv.ghost ? <Chat pub={pub} seance={seance} me={me} players={players} dispatch={dispatch} /> : <GhostEye pub={pub} ghost={priv.ghost} den={priv.den} players={players} />}
    </section>
  );
}
