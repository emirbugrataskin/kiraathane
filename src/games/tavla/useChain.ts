import { useCallback, useEffect, useRef } from 'react';
import type { Clock, PlayerId } from '../types';
import { seat, sideOfPlayer, type TavlaAction, type TavlaPublic } from './logic';
import { findChain, linkOf, newChain, saveChain, type Chain } from './zar';

const RETRY_MS = 1500;

/**
 * This player's half of the dice: promises a chain when the game starts, and opens the link for the
 * rival's roll without being asked. Repeats itself while the host has not taken it, except during
 * a pause, when the host would not listen anyway.
 */
export function useChain(pub: TavlaPublic, me: PlayerId, dispatch: (action: TavlaAction) => void, clock: Clock): (n: number) => string | null {
  const side = sideOfPlayer(pub, me);
  const promise = side ? pub.promise[seat(side)] : null;
  const fresh = useRef<Chain | null>(null);

  const link = useCallback(
    (n: number) => {
      if (promise === null) return null;
      const chain = fresh.current?.promise === promise ? fresh.current : findChain(window.localStorage, promise);
      return chain ? linkOf(chain, n) : null;
    },
    [promise],
  );

  const over = pub.result !== null;
  const owesPromise = side !== null && !over && promise === null;
  const owesLink = side !== null && !over && pub.phase === 'zar' && !pub.opening && pub.turn !== side && pub.open[seat(side)] === null;
  const send = useRef({ dispatch, clock });
  useEffect(() => {
    send.current = { dispatch, clock };
  });

  useEffect(() => {
    if (!owesPromise && !owesLink) return;
    let action: TavlaAction;
    if (owesPromise) {
      const chain = newChain();
      fresh.current = chain;
      saveChain(window.localStorage, chain);
      action = { t: 'soz', c: chain.promise };
    } else {
      const v = link(pub.n);
      if (v === null) return;
      action = { t: 'ac', n: pub.n, v };
    }
    let last = -1;
    const attempt = () => {
      const now = send.current.clock.now();
      if (now !== last || last === -1) send.current.dispatch(action);
      last = now;
    };
    // The first try waits a moment: the move just made usually carries the link already.
    const first = setTimeout(attempt, 60);
    const again = setInterval(attempt, RETRY_MS);
    return () => {
      clearTimeout(first);
      clearInterval(again);
    };
  }, [owesPromise, owesLink, pub.n, link]);

  return link;
}
