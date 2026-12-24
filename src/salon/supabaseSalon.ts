import type { SupabaseConfig } from '../net/config';
import { borrowClient } from '../net/supabaseClient';
import type { SalonChannel, SalonOptions } from './channel';

/**
 * The notice board on Supabase Realtime: one public Presence channel. Only tables track
 * something; people who look just listen, so a visitor costs no message. When a host's tab goes
 * away its presence goes with it, so there are no abandoned tables to clean up.
 */
export function supabaseSalon(config: SupabaseConfig, { onSigns, onReady }: SalonOptions): SalonChannel {
  const topic = 'salon';
  const { client, giveBack } = borrowClient(config, topic);
  const channel = client.channel(topic, { config: { presence: { key: crypto.randomUUID() } } });
  let joined = false;
  let closed = false;
  let sign: unknown = null;

  channel.on('presence', { event: 'sync' }, () => {
    const signs = Object.values(channel.presenceState<{ sign?: unknown }>()).map((metas) => metas.at(-1)?.sign);
    onSigns?.(signs.filter((s) => s !== undefined && s !== null));
  });
  channel.subscribe((status) => {
    if (closed) return;
    joined = status === 'SUBSCRIBED';
    onReady?.(joined);
    if (joined && sign !== null) void channel.track({ sign });
  });

  return {
    announce: (next) => {
      sign = next;
      if (!joined) return;
      void (next === null ? channel.untrack() : channel.track({ sign: next }));
    },
    close: () => {
      closed = true;
      void client.removeChannel(channel).finally(giveBack);
    },
  };
}
