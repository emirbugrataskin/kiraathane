import { useState, type CSSProperties, type ReactNode } from 'react';
import { upperTr } from '../../lib/text';
import type { PlayerId } from '../../games/types';
import type { Drink, PublicPlayer } from '../../room/types';
import { MAX_PLAYERS_AT_TABLE } from '../../room/types';

/** How many chairs to draw: everyone seated, plus a couple of empty ones that invite the rest. */
function seatCount(players: number): number {
  const free = Math.min(2, MAX_PLAYERS_AT_TABLE - players);
  return Math.max(6, players + free);
}

/** Where chair `i` of `slots` sits, as a fraction of the square: 12 o'clock first, then clockwise. */
function around(i: number, slots: number, radius: number): { x: number; y: number; cos: number; sin: number } {
  const a = ((-90 + (i * 360) / slots) * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return { x: 50 + cos * radius, y: 50 + sin * radius, cos, sin };
}

/** A tea glass on its saucer, drawn to fill its box (the box is sized in container units). */
function Glass() {
  return (
    <svg viewBox="0 0 32 40" fill="none" aria-hidden="true" focusable="false" className="block h-auto w-full">
      <ellipse cx="16" cy="36.600" rx="14" ry="3.400" fill="var(--color-saucer)" stroke="var(--color-edge)" strokeWidth="1.400" />
      <ellipse cx="16" cy="36.600" rx="10.500" ry="2.400" stroke="var(--color-saucer-red)" strokeWidth="1.600" strokeDasharray="2.400 1.200" />
      <path
        d="M10.200 17.500h11.600c-.500 2.300-2 3.700-2 6.300 0 3.400 3 4.800 3 8.700a2 2 0 0 1-2 2h-9.600a2 2 0 0 1-2-2c0-3.900 3-5.300 3-8.700 0-2.600-1.500-4-2-6.300z"
        fill="var(--color-tea)"
      />
      <path
        d="M9 13h14c0 5-3 6.500-3 10.800 0 3.700 3.200 5 3.200 9a2.700 2.700 0 0 1-2.700 2.700h-9A2.700 2.700 0 0 1 8.800 32.800c0-4 3.200-5.300 3.200-9C12 19.500 9 18 9 13z"
        stroke="var(--color-edge)"
        strokeWidth="1.600"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A Türk kahvesi fincan on its saucer, seen a little from above, with foam on top. */
function Fincan() {
  return (
    <svg viewBox="0 0 32 40" fill="none" aria-hidden="true" focusable="false" className="block h-auto w-full">
      <ellipse cx="16" cy="35" rx="14.5" ry="3.6" fill="#fff" stroke="var(--color-edge)" strokeWidth="1.400" />
      <ellipse cx="16" cy="35" rx="10" ry="2.200" stroke="#2fb5a8" strokeWidth="1.400" />
      <path d="M24.500 24q5 0 4.400 3.400t-5 2.600" stroke="var(--color-edge)" strokeWidth="1.600" fill="none" />
      <path d="M6.500 20h19l-2.200 11.500a2 2 0 0 1-2 1.600h-10.600a2 2 0 0 1-2-1.600z" fill="#fff" stroke="var(--color-edge)" strokeWidth="1.600" strokeLinejoin="round" />
      <path d="M7.400 25h17.200" stroke="#2fb5a8" strokeWidth="1.600" />
      <ellipse cx="16" cy="20" rx="9.500" ry="2.400" fill="#c8995f" stroke="var(--color-edge)" strokeWidth="1.400" />
    </svg>
  );
}

/** A filtre kahve in a karton bardak: kraft sleeve, white lid. */
function Karton() {
  return (
    <svg viewBox="0 0 32 40" fill="none" aria-hidden="true" focusable="false" className="block h-auto w-full">
      <path d="M8.500 12h15l-2 25h-11z" fill="#fff" stroke="var(--color-edge)" strokeWidth="1.600" strokeLinejoin="round" />
      <path d="M9.600 22h12.800l-.800 9h-11.200z" fill="#d6b58a" stroke="var(--color-edge)" strokeWidth="1.400" strokeLinejoin="round" />
      <path d="M6.500 12.500q9.500-4 19 0v-3q-9.500-4-19 0z" fill="#fbf6ee" stroke="var(--color-edge)" strokeWidth="1.400" strokeLinejoin="round" />
      <rect x="13" y="4.500" width="6" height="2.800" rx="1" fill="#fbf6ee" stroke="var(--color-edge)" strokeWidth="1.200" />
    </svg>
  );
}

function Cup({ drink }: { drink: Drink }) {
  return drink === 'kahve' ? <Fincan /> : drink === 'filtre' ? <Karton /> : <Glass />;
}

/**
 * The lobby as a round table seen from above (design: "Lobi: yuvarlak masa"). Whoever sits down
 * pops into a chair and a tea glass slides in front of them; empty chairs breathe to invite the
 * rest. The centre holds the table code. With `onKick`, the host can tap a chair to clear it.
 */
export function RoundTable({
  players,
  drinks,
  me,
  hostId,
  centre,
  onKick,
  large = false,
  label,
}: {
  players: PublicPlayer[];
  /** What each player drinks: their own cup sits in front of them (missing = çay). */
  drinks?: Readonly<Record<PlayerId, Drink>>;
  me?: PlayerId;
  hostId: PlayerId;
  centre: ReactNode;
  onKick?: (id: PlayerId) => void;
  large?: boolean;
  label: string;
}) {
  const [picked, setPicked] = useState<PlayerId | null>(null);
  const slots = seatCount(players.length);
  // Chair size in container units: as big as fits on the ring, never bigger than a coaster.
  const seat = Math.min(large ? 12 : 13, ((Math.PI * 84) / slots) * 0.62);
  const showNames = slots <= 16;

  return (
    <div className={`rt ${large ? 'rt--large' : ''}`} role="group" aria-label={label}>
      <div className="rt__table" aria-hidden="true" />
      <div className="rt__felt">
        <svg className="rt__ring" viewBox="0 0 300 300" fill="none" aria-hidden="true" focusable="false">
          <circle cx="150" cy="150" r="140" stroke="currentColor" strokeDasharray="2 10" strokeWidth="2" />
          <circle cx="150" cy="150" r="112" stroke="currentColor" strokeDasharray="14 8" />
        </svg>
        <div className="rt__centre">{centre}</div>
      </div>

      {Array.from({ length: slots }, (_, i) => {
        const p = players[i];
        const at = around(i, slots, 41);
        const delay = `${Math.min(i, 8) * 90}ms`;
        if (!p) {
          return (
            <span
              key={`empty-${i}`}
              className="rt__seat rt__seat--empty"
              style={{ left: `${at.x}%`, top: `${at.y}%`, '--seat': `${seat}cqw` } as CSSProperties}
              aria-hidden="true"
            >
              <span className="rt__chair">+</span>
            </span>
          );
        }

        const glass = around(i, slots, 25);
        // Seats on the top of the ring carry their name above the chair, away from the table.
        const up = at.sin < -0.5 ? 'rt__seat--up' : '';
        const isHost = p.id === hostId;
        const kickable = onKick !== undefined && !isHost;
        const name = `${p.name}${p.id === me ? ' (sen)' : ''}`;
        const letter = upperTr([...p.name.trim()][0] ?? '?');
        const chair = (
          <>
            <span className="rt__chair" style={{ background: p.color }} aria-hidden="true">
              {letter}
            </span>
            {showNames ? (
              <span className="rt__name">
                {name}
                {isHost ? <span className="rt__tag">masa sahibi</span> : null}
                {!p.online ? <span className="rt__tag">çay almaya gitti</span> : null}
              </span>
            ) : null}
          </>
        );
        const style = { left: `${at.x}%`, top: `${at.y}%`, '--seat': `${seat}cqw`, animationDelay: delay } as CSSProperties;
        const title = `${name}${isHost ? ', masa sahibi' : ''}${p.online ? '' : ', çay almaya gitti'}`;

        return (
          <div key={p.id} className="contents">
            <span
              className="rt__glass"
              aria-hidden="true"
              style={
                {
                  left: `${glass.x}%`,
                  top: `${glass.y}%`,
                  '--glass': `${seat * 0.42}cqw`,
                  '--dx': `${glass.cos * 12}cqw`,
                  '--dy': `${glass.sin * 12}cqw`,
                  animationDelay: `${Math.min(i, 8) * 90 + 380}ms`,
                } as CSSProperties
              }
            >
              <Cup drink={drinks?.[p.id] ?? 'cay'} />
            </span>
            {kickable ? (
              <span className={`rt__seat ${up} ${p.online ? '' : 'rt__seat--away'}`} style={style}>
                <button
                  type="button"
                  className="rt__pick"
                  aria-expanded={picked === p.id}
                  aria-label={`${title}: masadan kaldır`}
                  title={title}
                  onClick={() => setPicked(picked === p.id ? null : p.id)}
                >
                  {chair}
                </button>
                {picked === p.id ? (
                  <span className="rt__menu">
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => {
                        onKick(p.id);
                        setPicked(null);
                      }}
                    >
                      Masadan kaldır
                    </button>
                  </span>
                ) : null}
              </span>
            ) : (
              <span className={`rt__seat ${up} ${p.online ? '' : 'rt__seat--away'}`} style={style} title={title}>
                {chair}
                {showNames ? null : <span className="sr-only">{title}</span>}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
