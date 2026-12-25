import { useEffect, useState } from 'react';
import type { LafId } from '../../room/laflar';
import { CHAT_COOLDOWN_MS, WATCHER_COOLDOWN_MS } from '../../room/masa';
import type { RoomApi } from '../../room/types';

/** Saying a line, and the short breath after it that the host enforces too. */
export interface Say {
  /** The line that was just said, while the next one has to wait. */
  said: LafId | null;
  waitMs: number;
  say(id: LafId, sayi?: number): void;
}

export function useSay(seated: boolean, api: RoomApi): Say {
  const [said, setSaid] = useState<LafId | null>(null);
  // A little longer than the host's own count, so a line is never lost on the way.
  const waitMs = (seated ? CHAT_COOLDOWN_MS : WATCHER_COOLDOWN_MS) + 200;
  useEffect(() => {
    if (said === null) return;
    const t = setTimeout(() => setSaid(null), waitMs);
    return () => clearTimeout(t);
  }, [said, waitMs]);
  return {
    said,
    waitMs,
    say: (id, sayi) => {
      if (said !== null) return;
      api.masa({ k: 'laf', id, ...(sayi === undefined ? {} : { sayi }) });
      setSaid(id);
    },
  };
}
