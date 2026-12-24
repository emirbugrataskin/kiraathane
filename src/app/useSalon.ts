import { useEffect, useState } from 'react';
import { findGame } from '../games/registry';
import type { RoomView } from '../room/types';
import { Announcer } from '../salon/announcer';
import { openSalon, type SalonChannel } from '../salon/channel';
import { listingOf, parseListing, sortListings, type Listing } from '../salon/listing';

/** A tab nobody looks at lets go of the Salon after this long: every listener costs messages. */
const HIDDEN_MS = 60_000;

export interface Salon {
  tables: Listing[];
  /** False until the first list has arrived. */
  ready: boolean;
}

/** The open tables, live, while this screen is mounted and actually being looked at. */
export function useSalon(): Salon {
  const [salon, setSalon] = useState<Salon>({ tables: [], ready: false });
  useEffect(() => {
    let channel: SalonChannel | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const open = () => {
      channel ??= openSalon({
        onReady: (ready) => setSalon((s) => (s.ready === ready ? s : { ...s, ready })),
        onSigns: (signs) => {
          const byCode = new Map<string, Listing>();
          for (const raw of signs) {
            const listing = parseListing(raw, findGame);
            if (listing) byCode.set(listing.code, listing);
          }
          setSalon({ tables: sortListings([...byCode.values()]), ready: true });
        },
      });
    };
    const onVisibility = () => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
      if (!document.hidden) open();
      else
        timer = setTimeout(() => {
          channel?.close();
          channel = null;
        }, HIDDEN_MS);
    };
    // Not in the way of the page's own first paint.
    const start = setTimeout(open, 50);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearTimeout(start);
      if (timer !== null) clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      channel?.close();
    };
  }, []);
  return salon;
}

/** Hangs this table's sign in the Salon while the host's tab shows it. */
export function useAnnounce(view: RoomView): void {
  const pub = view.pub;
  const announcing = view.role === 'host' && pub?.masa?.listed === true;
  const [since] = useState(() => Date.now());
  const [announcer, setAnnouncer] = useState<Announcer | null>(null);
  useEffect(() => {
    if (!announcing) return;
    const channel = openSalon({});
    const made = new Announcer(channel);
    const t = setTimeout(() => setAnnouncer(made), 0);
    return () => {
      clearTimeout(t);
      made.dispose();
      channel.close();
      setAnnouncer(null);
    };
  }, [announcing]);
  useEffect(() => {
    if (announcer && pub) announcer.update(listingOf(pub, findGame, since));
  }, [announcer, pub, since]);
}
