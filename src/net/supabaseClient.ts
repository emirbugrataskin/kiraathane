import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { SupabaseConfig } from './config';

interface Pooled {
  client: SupabaseClient;
  users: number;
}

const pool: Pooled[] = [];

/**
 * A Supabase client to open one channel on. The table's channel and the Salon share a client, and
 * so one WebSocket: the free plan counts connections, not channels. A client that still holds a
 * channel of the same name is passed over, because asking it again would hand back that old
 * channel (for example while a page that just closed is still leaving it).
 *
 * The socket's heartbeat runs in a Web Worker so a host whose tab is in the background
 * (for example while sharing the TV tab on Zoom) is not dropped by timer throttling.
 */
export function borrowClient(config: SupabaseConfig, topic: string): { client: SupabaseClient; giveBack(): void } {
  let entry = pool.find((p) => !p.client.getChannels().some((c) => c.topic === `realtime:${topic}`));
  if (!entry) {
    entry = {
      client: createClient(config.url, config.key, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        realtime: { worker: typeof Worker !== 'undefined', params: { eventsPerSecond: 40 } },
      }),
      users: 0,
    };
    pool.push(entry);
  }
  const mine = entry;
  mine.users++;
  let returned = false;
  return {
    client: mine.client,
    giveBack: () => {
      if (returned) return;
      returned = true;
      mine.users--;
      if (mine.users > 0) return;
      pool.splice(pool.indexOf(mine), 1);
      void mine.client.realtime.disconnect();
    },
  };
}
