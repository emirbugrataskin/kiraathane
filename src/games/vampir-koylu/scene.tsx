import type { CSSProperties, ReactNode } from 'react';
import type { PlayerId, PlayerInfo } from '../types';
import { ROLES, TEAM_LABEL, type Role } from './roles';
import './vampir.css';

export type TimeOfDay = 'night' | 'day';

/** Fixed star positions: a tiny generator run once, so the sky is the same on every screen. */
const STARS = (() => {
  let seed = 41;
  const next = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  return Array.from({ length: 34 }, (_, i) => ({ id: i, x: next() * 100, y: next() * 62, big: next() > 0.8, delay: next() * 3.2 }));
})();

const BATS = [
  { top: '18%', delay: '0s', duration: '11s' },
  { top: '36%', delay: '-4s', duration: '14s' },
  { top: '10%', delay: '-8s', duration: '17s' },
];

function Bat() {
  return (
    <svg viewBox="0 0 32 14" aria-hidden="true">
      <path
        fill="currentColor"
        d="M16 5c-1-3-3-3-4 0C9 1 4 0 0 4c3 0 5 2 6 5 2-2 4-2 5 1 2-2 4-2 5 1 1-3 3-3 5-1 1-3 3-3 5-1 1-3 3-5 6-5-4-4-9-3-12 1-1-3-3-3-4 0Z"
      />
    </svg>
  );
}

/**
 * The sky over the village. It stays mounted for the whole game, so changing `time` lets the
 * moon set and the sun rise instead of cutting from one picture to another.
 */
export function Sky({ time, stage = false, crowd = false, children }: { time: TimeOfDay; stage?: boolean; /** A big table: the houses need the room, so the sky gives some up. */ crowd?: boolean; children?: ReactNode }) {
  return (
    <div className={`vk-sky ${stage ? 'vk-sky--stage' : ''}`} data-time={time} data-crowd={crowd}>
      <div aria-hidden="true">
        <div className="vk-sky__layer vk-sky__layer--night" />
        <div className="vk-sky__layer vk-sky__layer--day" />
        <div className="vk-stars">
          {STARS.map((s) => (
            <span key={s.id} className={`vk-star ${s.big ? 'vk-star--big' : ''}`} style={{ left: `${s.x}%`, top: `${s.y}%`, animationDelay: `${s.delay}s` }} />
          ))}
        </div>
        <div className="vk-moon" />
        <div className="vk-sun" />
        <div className="vk-bats">
          {BATS.map((b) => (
            <span key={b.top} className="vk-bat" style={{ top: b.top, animationDelay: b.delay, animationDuration: b.duration }}>
              <Bat />
            </span>
          ))}
        </div>
        <svg className="vk-ground" viewBox="0 0 400 64" preserveAspectRatio="none">
          <path className="vk-hill vk-hill--far" d="M0 40C50 20 90 22 140 34s90 6 130-6 90-8 130 10v26H0Z" />
          {stage ? null : (
            <g>
              <path className="vk-hut" d="M60 44v-10l9-7 9 7v10ZM232 40V28l8-7 8 7v12ZM258 42V32l7-6 7 6v10ZM322 46V36l10-8 10 8v10Z" />
              <path className="vk-hut" d="M150 44c-4-6-3-14 2-19 5 5 6 13 2 19ZM296 44c-3-5-2-11 2-15 4 4 5 10 2 15Z" />
              <rect className="vk-lamp" x="66" y="35" width="5" height="5" />
              <rect className="vk-lamp" x="238" y="29" width="4" height="5" style={{ animationDelay: '-2s' }} />
              <rect className="vk-lamp" x="329" y="37" width="5" height="5" style={{ animationDelay: '-3.4s' }} />
            </g>
          )}
          <path className="vk-hill" d="M0 52c60-12 120-10 190-2s140 8 210-6v20H0Z" />
        </svg>
      </div>
      {children}
    </div>
  );
}

const ICON_PATHS: Record<Role, ReactNode> = {
  vampir: (
    <>
      <path d="M9 17q15 11 30 0" />
      <path d="M15 20.5 18.5 33l3.5-10.5M26 22.5 29.5 33 33 20.5" />
    </>
  ),
  koylu: (
    <>
      <path d="M7 24 24 10l17 14" />
      <path d="M12 21v18h24V21M21 39v-9h6v9" />
    </>
  ),
  doktor: <path d="M20 9h8v11h11v8H28v11h-8V28H9v-8h11Z" />,
  gozcu: (
    <>
      <path d="M5 24Q24 7 43 24 24 41 5 24Z" />
      <circle cx="24" cy="24" r="6" />
    </>
  ),
  avci: (
    <>
      <circle cx="24" cy="24" r="13" />
      <path d="M24 5v11M24 32v11M5 24h11M32 24h11" />
    </>
  ),
  sarimsakci: (
    <>
      <path d="M24 7c0 7-13 10-13 21 0 8 6 13 13 13s13-5 13-13C37 17 24 14 24 7Z" />
      <path d="M24 16v25M18 22c-2 8-1 14 2 18M30 22c2 8 1 14-2 18" />
    </>
  ),
  soytari: (
    <>
      <path d="M8 36 13 15l9 12 2-17 2 17 9-12 5 21Z" />
      <circle cx="13" cy="12" r="2.5" />
      <circle cx="24" cy="7" r="2.5" />
      <circle cx="35" cy="12" r="2.5" />
    </>
  ),
  usak: (
    <>
      <path d="M6 35h36M11 35c0-10 5-17 13-17s13 7 13 17M24 18v-4" />
      <circle cx="24" cy="11" r="2.5" />
    </>
  ),
  muhtar: (
    <>
      <path d="M18 8h12v9c0 5 5 6 5 13H13c0-7 5-8 5-13Z" />
      <path d="M9 30h30v7H9ZM12 42h24" />
    </>
  ),
};

export function RoleIcon({ role, size = 40 }: { role: Role; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICON_PATHS[role]}
    </svg>
  );
}

/** A role, face up: what the card says once it is turned over. */
export function RoleFace({ role, children }: { role: Role; children?: ReactNode }) {
  const info = ROLES[role];
  return (
    <>
      <div className="flex items-center gap-4">
        <span className="vk-seal">
          <RoleIcon role={role} />
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="text-small opacity-70">{TEAM_LABEL[info.team]}</span>
          <span className="font-display text-h2 tracking-[-0.035em]">{info.name}</span>
        </div>
      </div>
      <p className="font-medium">{info.motto}</p>
      <p>{info.about}</p>
      {children}
    </>
  );
}

/** A small role tag: icon and name, for lists. */
export function RoleTag({ role }: { role: Role }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-small font-medium">
      <RoleIcon role={role} size={18} />
      {ROLES[role].name}
    </span>
  );
}

export interface HouseTag {
  key: string;
  node: ReactNode;
}

/**
 * The village on the TV: one house per player, in table order. The roof is the player's colour,
 * the window is lit while they live, and boarded up once they are gone.
 */
export function Village({
  players,
  alive,
  time,
  fresh = [],
  hot = [],
  tags,
}: {
  players: readonly PlayerInfo[];
  alive: readonly PlayerId[];
  time: TimeOfDay;
  /** Houses that just went dark: they shudder once. */
  fresh?: readonly PlayerId[];
  /** Houses being pointed at right now. */
  hot?: readonly PlayerId[];
  tags?(id: PlayerId): ReactNode;
}) {
  // One row up to twelve houses, two rows beyond: a house nobody can read is not a house.
  const count = players.length;
  const columns = count <= 12 ? count : Math.ceil(count / 2);
  const width = count <= 6 ? 168 : count <= 8 ? 148 : count <= 12 ? 128 : 108;
  return (
    <ul className="vk-village" data-time={time} style={{ '--vk-columns': columns, '--vk-house': `${width}px` } as CSSProperties}>
      {players.map((p) => {
        const dead = !alive.includes(p.id);
        return (
          <li key={p.id} className="vk-house" data-dead={dead} data-fresh={fresh.includes(p.id)} data-hot={hot.includes(p.id)}>
            <svg viewBox="0 0 80 76" aria-hidden="true">
              <rect className="vk-house__roof" x="54" y="8" width="9" height="18" fill={p.color} />
              <rect className="vk-house__wall" x="12" y="33" width="56" height="43" />
              <path className="vk-house__roof" d="M2 36 40 6l38 30Z" fill={p.color} />
              <rect className="vk-house__glass" x="20" y="44" width="18" height="18" rx="1" />
              <rect className="vk-house__door" x="47" y="50" width="13" height="26" />
              {dead ? <path className="vk-house__boards" d="M17 42l24 22M41 42 17 64" /> : null}
            </svg>
            <span className="vk-house__name">
              {p.name}
              {dead ? <span className="sr-only"> (öldü)</span> : null}
            </span>
            <span className="vk-house__tags">{tags?.(p.id)}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** The narrator's sentence, arriving a word at a time. */
export function Say({ text, className = '' }: { text: string; className?: string }) {
  const words = text.split(' ');
  return (
    <p className={`vk-say ${className}`} aria-label={text}>
      {words.map((word, i) => (
        <span key={`${i}-${word}`} aria-hidden="true" style={{ '--i': i } as CSSProperties}>
          {word}
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </p>
  );
}
