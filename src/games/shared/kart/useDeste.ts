import { useEffect, useMemo, useRef, useState } from 'react';
import type { Clock } from '../../types';
import { DesteBellek } from './bellek';
import { owed, shuffler, type Deste, type DesteAction, type Opened } from './deste';

const RETRY_MS = 1800;

export interface MyDeste {
  /** My cards by their place in the deck; a place that cannot be read yet is missing. */
  cards: ReadonlyMap<number, number>;
  /** My own lock for a place, to play the card on it. */
  lockFor(p: number): string | null;
  /** The secret of this game is not in this browser. */
  lost: boolean;
  /** Every card turned over is the one that lay there. */
  honest: boolean;
}

/**
 * A player's half of the locked deck: shuffles and locks when it is this seat's round and gives up
 * the locks others need, all without being asked. Repeats itself until the host has taken it,
 * except during a pause.
 */
export function useDeste(deste: Deste, seat: number | null, opened: readonly Opened[], running: boolean, dispatch: (action: DesteAction) => void, clock: Clock): MyDeste {
  const [bellek] = useState(() => new DesteBellek(window.localStorage));
  const live = useRef({ deste, dispatch, clock });
  useEffect(() => {
    live.current = { deste, dispatch, clock };
  });

  // One word for what this seat owes now; the work starts again only when that changes.
  const places = seat === null || !running ? [] : owed(deste, seat);
  const duty = seat === null || !running ? '' : shuffler(deste) === seat ? `kar ${deste.hand} ${deste.pass}` : places.length > 0 ? `kilit ${deste.hand} ${places.join()}` : '';
  useEffect(() => {
    if (duty === '' || seat === null) return;
    let action: DesteAction | null = null;
    let last = -1;
    const attempt = () => {
      const now = live.current;
      if (!action) {
        if (duty.startsWith('kar ')) action = bellek.round(now.deste, seat);
        else {
          const k = owed(now.deste, seat).flatMap((p): [number, string][] => {
            const lock = bellek.lock(now.deste, seat, p);
            return lock === null ? [] : [[p, lock]];
          });
          if (k.length > 0) action = { t: 'kilit', hand: now.deste.hand, k };
        }
      }
      const at = now.clock.now();
      if (action && (at !== last || last === -1)) now.dispatch(action);
      last = at;
    };
    const first = setTimeout(attempt, 30);
    const again = setInterval(attempt, RETRY_MS);
    return () => {
      clearTimeout(first);
      clearInterval(again);
    };
  }, [duty, seat, bellek]);

  const cards = useMemo(() => (seat === null ? new Map<number, number>() : bellek.hand(deste, seat)), [bellek, deste, seat]);
  const honest = useMemo(() => bellek.honest(deste, opened), [bellek, deste, opened]);
  const name = seat === null ? null : (deste.names[seat] ?? null);
  const lost = useMemo(() => name !== null && bellek.secretFor(name) === null, [bellek, name]);
  return { cards, lockFor: (p) => (seat === null ? null : bellek.lock(deste, seat, p)), lost, honest };
}
