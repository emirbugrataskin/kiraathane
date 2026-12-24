import { useEffect, useRef } from 'react';
import { Avatar } from '../../ui/Avatar';
import type { PlayerId, PlayerInfo } from '../types';
import type { Whisper } from './logic';

/** What the vampires have said, night by night. */
export function WhisperLines({ lines, me, players, empty }: { lines: readonly Whisper[]; me: PlayerId | null; players: readonly PlayerInfo[]; empty: string }) {
  const box = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length]);
  return (
    <ol ref={box} className="vk-den__lines" aria-live="polite" aria-label="Vampir fısıltıları">
      {lines.length === 0 ? <li className="text-small text-muted">{empty}</li> : null}
      {lines.map((w, i) => {
        const from = players.find((p) => p.id === w.from);
        const first = lines[i - 1]?.round !== w.round;
        return (
          <li key={`${w.round}-${i}`} className="flex flex-col gap-2">
            {first ? <span className="text-label text-muted">{w.round}. gece</span> : null}
            <span className="vk-den__line animate-enter" data-mine={w.from === me}>
              {from ? <Avatar name={from.name} color={from.color} size={20} /> : null}
              <span className="min-w-0 break-words">
                <span className="font-medium">{w.from === me ? 'Sen' : (from?.name ?? 'Vampir')}:</span> {w.text}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
